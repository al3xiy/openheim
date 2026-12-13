import { eq } from "drizzle-orm"
import { getDb } from "@/db"
import { runs } from "@/db/schema"

/** Cheap status check used inside long stage loops. */
export async function isRunCancelled(runId: string): Promise<boolean> {
  try {
    const rows = await getDb()
      .select({ status: runs.status })
      .from(runs)
      .where(eq(runs.id, runId))
      .limit(1)
    return rows[0]?.status === "CANCELLED"
  } catch {
    return false
  }
}
