import { and, desc, eq } from "drizzle-orm"
import { getDb, hasDatabase } from "@/db"
import { runs, type Run, type Settings } from "@/db/schema"
import { fallbackSettings, getSettings } from "./settings"
import { describeRun, type StatusPill } from "./run-status"

export type ShellState = {
  settings: Settings
  latestRun: Run | null
  pendingRun: Run | null
  status: StatusPill
  dbReady: boolean
}

export async function getShellState(): Promise<ShellState> {
  const dbReady = hasDatabase()
  let settings = fallbackSettings()
  let latestRun: Run | null = null
  let pendingRun: Run | null = null
  if (dbReady) {
    try {
      settings = await getSettings()
      const db = getDb()
      const latest = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1)
      latestRun = latest[0] ?? null
      const pending = await db
        .select()
        .from(runs)
        .where(and(eq(runs.status, "READY"), eq(runs.sendRequested, true)))
        .orderBy(desc(runs.startedAt))
        .limit(1)
      pendingRun = pending[0] ?? null
    } catch {
      latestRun = null
      pendingRun = null
    }
  }
  return {
    settings,
    latestRun,
    pendingRun,
    status: describeRun(latestRun, settings),
    dbReady,
  }
}
