import { and, eq, inArray, lt, sql } from "drizzle-orm"
import { getDb } from "@/db"
import { reports, runs, runEvents, type Run, type Settings } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { localDateString, zonedInstant } from "@/lib/time"
import { resolveSendTime } from "@/lib/dispatch/resolveSendTime"
import { maybeSendRun } from "@/lib/email/send"
import { advance } from "./run"
import { emit } from "./events"

export type SlotPlan = {
  slotKey: string
  localDate: string
  time: string
  deliverAt: Date
  startAt: Date
}

/** Pure: the slots whose research window is open now. */
export function computeSlotPlans(settings: Settings, now: Date): SlotPlan[] {
  const localDate = localDateString(now, settings.timezone)
  return [...new Set(settings.deliveryTimes)]
    .sort()
    .map((time) => {
      const deliverAt = zonedInstant(localDate, time, settings.timezone)
      const startAt = new Date(deliverAt.getTime() - settings.leadMinutes * 60_000)
      return { slotKey: `${localDate}@${time}`, localDate, time, deliverAt, startAt }
    })
    .filter((slot) => now >= slot.startAt && now <= new Date(slot.deliverAt.getTime() + 3 * 3_600_000))
}

export function pickDueSlot(
  settings: Settings,
  now: Date,
  takenSlotKeys: Set<string>,
): SlotPlan | null {
  if (!settings.active) return null
  return computeSlotPlans(settings, now).find((slot) => !takenSlotKeys.has(slot.slotKey)) ?? null
}

export function scheduleSendAt(settings: Settings, slot: SlotPlan): Date | null {
  return settings.holdUntilDeliveryTime ? slot.deliverAt : null
}

export const MISSED_WINDOW_MS = 3 * 3_600_000

/** A READY report whose send time passed more than three hours ago is late. */
export function isMissedSendWindow(
  run: Pick<Run, "status" | "sendRequested" | "sendAt">,
  now: Date,
): boolean {
  return (
    run.status === "READY" &&
    run.sendRequested &&
    run.sendAt != null &&
    run.sendAt.getTime() < now.getTime() - MISSED_WINDOW_MS
  )
}

export type TickResult = { ok: boolean; actions: string[] }

export async function runTick(budgetMs = 240_000): Promise<TickResult> {
  const actions: string[] = []
  const db = getDb()
  const settings = await getSettings()
  const now = new Date()

  const activeRuns = await db
    .select()
    .from(runs)
    .where(inArray(runs.status, ["QUEUED", "RUNNING"]))

  if (settings.active) {
    const taken = new Set(
      (await db.select({ slotKey: runs.slotKey }).from(runs)).map((row) => row.slotKey).filter(Boolean) as string[],
    )
    const slot = pickDueSlot(settings, now, taken)
    if (slot && activeRuns.length === 0) {
      const sendAt = scheduleSendAt(settings, slot)
      await db
        .insert(runs)
        .values({
          trigger: "SCHEDULE",
          status: "QUEUED",
          slotKey: slot.slotKey,
          sendRequested: true,
          sendAt,
          holdUntilSendAt: settings.holdUntilDeliveryTime,
          cursor: { stage: "AGENT", stagesDone: [] },
          stats: { queries: 0, sitesFound: 0, failures: 0, empties: 0, llmCalls: 0, tokens: 0 },
        })
        .onConflictDoNothing({ target: runs.slotKey })
      actions.push(`scheduled ${slot.slotKey}`)
    }
  }

  const running = await db.select().from(runs).where(inArray(runs.status, ["QUEUED", "RUNNING"]))
  for (const run of running) {
    const outcome = await advance(run.id, budgetMs)
    actions.push(`advance ${run.id.slice(0, 8)} → ${outcome.status}`)
  }

  const ready = await db
    .select()
    .from(runs)
    .where(and(eq(runs.status, "READY"), eq(runs.sendRequested, true)))
  for (const run of ready) {
    if (resolveSendTime(run, now) === "send now") {
      const outcome = await maybeSendRun(run.id, now)
      actions.push(`send ${run.id.slice(0, 8)} → ${outcome.result}`)
    }
  }

  const missed = await db
    .select()
    .from(runs)
    .where(
      and(
        eq(runs.status, "READY"),
        eq(runs.sendRequested, true),
        lt(runs.sendAt, new Date(now.getTime() - MISSED_WINDOW_MS)),
      ),
    )
  for (const run of missed) {
    if (!isMissedSendWindow(run, now)) continue
    await db
      .update(runs)
      .set({ status: "FAILED", error: "missed window", finishedAt: now })
      .where(eq(runs.id, run.id))
    await emit(run.id, {
      stage: "SEND",
      kind: "RUN_FAIL",
      level: "FAIL",
      message: "missed send window (3h) · report kept in the archive",
    })
    actions.push(`missed ${run.id.slice(0, 8)}`)
  }

  return { ok: true, actions }
}

/** Vercel safety net: runs the normal tick, then falls back only after a configured send time has passed. */
export async function runCatchup(): Promise<TickResult> {
  const db = getDb()
  const settings = await getSettings()
  const now = new Date()
  const today = localDateString(now, settings.timezone)
  const tick = await runTick(240_000)
  const actions = [...tick.actions]

  const sentToday = await db
    .select({ id: reports.id })
    .from(reports)
    .where(and(eq(reports.localDate, today), eq(reports.emailStatus, "SENT")))
    .limit(1)

  const deliveryDue = [...new Set(settings.deliveryTimes)].some(
    (time) => zonedInstant(today, time, settings.timezone).getTime() <= now.getTime(),
  )

  if (settings.active && sentToday.length === 0 && deliveryDue) {
    const active = await db
      .select({ id: runs.id })
      .from(runs)
      .where(inArray(runs.status, ["QUEUED", "RUNNING", "READY", "SENDING"]))
      .limit(1)
    if (active.length === 0) {
      await db.insert(runs).values({
        trigger: "CATCHUP",
        status: "QUEUED",
        sendRequested: true,
        sendAt: null,
        holdUntilSendAt: false,
        cursor: { stage: "AGENT", stagesDone: [] },
        stats: { queries: 0, sitesFound: 0, failures: 0, empties: 0, llmCalls: 0, tokens: 0 },
      })
      actions.push("catch-up run created")
      const advanced = await runTick(240_000)
      actions.push(...advanced.actions)
    }
  }

  try {
    await db.delete(runEvents).where(lt(runEvents.at, new Date(Date.now() - 30 * 86_400_000)))
    await db.execute(sql`
      DELETE FROM articles a
      WHERE a.first_seen_at < now() - interval '90 days'
        AND NOT EXISTS (SELECT 1 FROM findings f WHERE f.article_id = a.id)
    `)
    actions.push("pruned old events/articles")
  } catch {
    // Pruning is best-effort.
  }

  return { ok: true, actions }
}


