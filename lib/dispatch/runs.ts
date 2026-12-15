import { and, desc, eq, gt, inArray } from "drizzle-orm"
import { getDb } from "@/db"
import { runEvents, runs, type Run } from "@/db/schema"
import { localDateString } from "@/lib/time"

export const ACTIVE_STATUSES = ["QUEUED", "RUNNING"] as const

export type CreateRunOptions = {
  trigger: Run["trigger"]
  sendRequested: boolean
  sendAt?: Date | null
  holdUntilSendAt?: boolean
  slotKey?: string | null
  mode?: string
  seedQuery?: string | null
}

export async function getActiveRun(): Promise<Run | null> {
  const db = getDb()
  const rows = await db
    .select()
    .from(runs)
    .where(inArray(runs.status, [...ACTIVE_STATUSES]))
    .orderBy(desc(runs.startedAt))
    .limit(1)
  return rows[0] ?? null
}

export async function getLatestRun(): Promise<Run | null> {
  const db = getDb()
  const rows = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1)
  return rows[0] ?? null
}

export async function getRun(runId: string): Promise<Run | null> {
  const db = getDb()
  const rows = await db.select().from(runs).where(eq(runs.id, runId)).limit(1)
  return rows[0] ?? null
}

/**
 * Create a run, or attach the new intent to an existing active run (blueprint
 * 1.1: a run can only be started once at a time).
 */
export async function createOrAttachRun(
  options: CreateRunOptions,
): Promise<{ run: Run; attached: boolean }> {
  const db = getDb()
  const active = await getActiveRun()
  if (active) {
    if (options.sendRequested) {
      const [updated] = await db
        .update(runs)
        .set({
          sendRequested: true,
          sendAt: options.sendAt ?? active.sendAt,
          holdUntilSendAt: options.holdUntilSendAt ?? active.holdUntilSendAt,
        })
        .where(eq(runs.id, active.id))
        .returning()
      return { run: updated ?? active, attached: true }
    }
    return { run: active, attached: true }
  }

  const cursor = { stage: "AGENT", stagesDone: [] as string[] }
  const values = {
    trigger: options.trigger,
    mode: options.mode ?? "DAILY",
    seedQuery: options.seedQuery ?? null,
    sendRequested: options.sendRequested,
    sendAt: options.sendAt ?? null,
    holdUntilSendAt: options.holdUntilSendAt ?? false,
    slotKey: options.slotKey ?? null,
    status: "QUEUED" as const,
    cursor,
    stats: { queries: 0, sitesFound: 0, failures: 0, empties: 0, llmCalls: 0, tokens: 0 },
  }
  const [created] = await db.insert(runs).values(values).returning()
  return { run: created, attached: false }
}

/**
 * Create a one-off run from the Send-time dialog or a command. Works with the
 * master switch OFF — this is the testing path.
 */
export async function createTimedRun(options: {
  sendAt: Date | null
  holdUntilSendAt?: boolean
  trigger?: "TIMED" | "MANUAL"
}): Promise<{ run: Run; attached: boolean }> {
  return createOrAttachRun({
    trigger: options.trigger ?? "TIMED",
    sendRequested: true,
    sendAt: options.sendAt,
    holdUntilSendAt: options.holdUntilSendAt ?? true,
  })
}

export async function countTestRunsToday(): Promise<number> {
  const db = getDb()
  const today = localDateString(new Date())
  const all = await db.select().from(runs)
  return all.filter(
    (run) =>
      (run.trigger === "MANUAL" || run.trigger === "TIMED") &&
      localDateString(run.startedAt) === today,
  ).length
}

export async function cancelRun(runId: string): Promise<void> {
  const db = getDb()
  await db
    .update(runs)
    .set({ status: "CANCELLED", sendRequested: false, finishedAt: new Date() })
    .where(and(eq(runs.id, runId), inArray(runs.status, ["QUEUED", "RUNNING", "READY"])))
}

export async function changePendingSendTime(
  runId: string,
  sendAt: Date | null,
): Promise<Run | null> {
  const db = getDb()
  const [updated] = await db
    .update(runs)
    .set({ sendAt, sendRequested: true, holdUntilSendAt: sendAt !== null })
    .where(and(eq(runs.id, runId), inArray(runs.status, ["QUEUED", "RUNNING", "READY"])))
    .returning()
  return updated ?? null
}

export async function setSendRequested(runId: string, requested: boolean): Promise<Run | null> {
  const db = getDb()
  const [updated] = await db
    .update(runs)
    .set({ sendRequested: requested })
    .where(eq(runs.id, runId))
    .returning()
  return updated ?? null
}

export async function findBySlotKey(slotKey: string): Promise<Run | null> {
  const db = getDb()
  const rows = await db.select().from(runs).where(eq(runs.slotKey, slotKey)).limit(1)
  return rows[0] ?? null
}

export async function recentEvents(runId: string, afterSeq = 0, limit = 500) {
  const db = getDb()
  return db
    .select()
    .from(runEvents)
    .where(and(eq(runEvents.runId, runId), gt(runEvents.seq, afterSeq)))
    .orderBy(runEvents.seq)
    .limit(limit)
}
