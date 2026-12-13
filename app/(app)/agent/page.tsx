import { desc, eq, inArray } from "drizzle-orm"

import { getDb } from "@/db"
import { runEvents, runs, type Run } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { PageHeader } from "@/components/page-header"
import { AgentConsole } from "@/components/agent/agent-console"
import {
  consoleSettings,
  serializeEvents,
  serializeRun,
  type SerializedEvents,
} from "@/components/agent/serialize"

export const dynamic = "force-dynamic"

export default async function AgentPage() {
  const settings = await getSettings()
  let run: Run | null = null
  let initialEvents: SerializedEvents = []

  try {
    const db = getDb()
    const active = await db
      .select()
      .from(runs)
      .where(inArray(runs.status, ["QUEUED", "RUNNING", "SENDING"]))
      .orderBy(desc(runs.startedAt))
      .limit(1)
    const latest =
      active[0] ??
      (await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1))[0] ??
      null
    run = latest
    if (latest) {
      const rows = await db
        .select()
        .from(runEvents)
        .where(eq(runEvents.runId, latest.id))
        .orderBy(runEvents.seq)
        .limit(500)
      initialEvents = serializeEvents(rows)
    }
  } catch {
    initialEvents = []
  }

  return (
    <div>
      <PageHeader
        title="Agent console"
        description="One run at a time. Every search, fetch and model call is written down as it happens."
      />
      <AgentConsole
        initialRun={run ? serializeRun(run) : null}
        initialEvents={initialEvents}
        settings={consoleSettings(settings)}
      />
    </div>
  )
}
