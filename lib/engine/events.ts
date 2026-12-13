import { eq, sql } from "drizzle-orm"
import { getDb } from "@/db"
import { runEvents, runs } from "@/db/schema"
import type { StageName } from "./constants"

export type EngineEventInput = {
  stage: StageName | string
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}

/**
 * Append an event with an atomically-allocated sequence number so concurrent
 * advancers can never collide on (run_id, seq).
 */
export async function emit(runId: string, event: EngineEventInput): Promise<number | null> {
  try {
    const db = getDb()
    const [updated] = await db
      .update(runs)
      .set({ nextSeq: sql`${runs.nextSeq} + 1` })
      .where(eq(runs.id, runId))
      .returning({ nextSeq: runs.nextSeq })
    if (!updated) return null
    const seq = updated.nextSeq - 1
    await db.insert(runEvents).values({
      runId,
      seq,
      stage: event.stage,
      kind: event.kind,
      level: event.level,
      message: event.message.slice(0, 500),
      meta: event.meta ?? null,
    })
    return seq
  } catch {
    // Event logging must never crash a run.
    return null
  }
}
