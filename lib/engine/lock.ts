import { and, eq, isNull, lt, or, sql } from "drizzle-orm"
import { getDb } from "@/db"
import { runs } from "@/db/schema"

/**
 * Single-statement lease acquisition. Only one caller can win, so concurrent
 * `advance` calls never double-process a run.
 */
export async function acquireLease(runId: string): Promise<boolean> {
  const db = getDb()
  const rows = await db
    .update(runs)
    .set({ lockedUntil: sql`now() + interval '5 minutes'` })
    .where(
      and(
        eq(runs.id, runId),
        or(isNull(runs.lockedUntil), lt(runs.lockedUntil, sql`now()`)),
      ),
    )
    .returning({ id: runs.id })
  return rows.length > 0
}

export async function releaseLease(runId: string): Promise<void> {
  try {
    const db = getDb()
    await db.update(runs).set({ lockedUntil: null }).where(eq(runs.id, runId))
  } catch {
    // Lease expiry will recover.
  }
}
