import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"

import { getDb } from "@/db"
import { runEvents } from "@/db/schema"
import { getRun } from "@/lib/dispatch/runs"
import { getSettings } from "@/lib/settings"
import { PageHeader } from "@/components/page-header"
import { AgentConsole } from "@/components/agent/agent-console"
import { consoleSettings, serializeEvents, serializeRun } from "@/components/agent/serialize"

export const dynamic = "force-dynamic"

export default async function RunReplayPage({
  params,
}: {
  params: Promise<{ runId: string }>
}) {
  const { runId } = await params
  const [settings, run] = await Promise.all([getSettings(), getRun(runId)])
  if (!run) notFound()
  const rows = await getDb()
    .select()
    .from(runEvents)
    .where(eq(runEvents.runId, runId))
    .orderBy(runEvents.seq)
    .limit(1000)

  return (
    <div>
      <PageHeader
        title="Run replay"
        description={`${run.trigger.toLowerCase()} · started ${run.startedAt.toISOString()}`}
      />
      <AgentConsole
        initialRun={serializeRun(run)}
        initialEvents={serializeEvents(rows)}
        settings={consoleSettings(settings)}
        replay
      />
    </div>
  )
}
