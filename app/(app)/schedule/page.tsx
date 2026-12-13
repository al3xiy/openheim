import Link from "next/link"
import { desc, inArray } from "drizzle-orm"

import { getDb } from "@/db"
import { runs } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { countTestRunsToday } from "@/lib/dispatch/runs"
import { localDateString, localParts, zonedInstant } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { HairlineCard } from "@/components/ui/card"
import { ActivateSwitch } from "@/components/shell/activate-switch"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { Badge } from "@/components/ui/badge"
import { PendingSendCard } from "@/components/shell/pending-send-card"
import { TestHelpers } from "@/components/schedule/test-helpers"

export const dynamic = "force-dynamic"

function upcomingSends(
  settings: { deliveryTimes: string[]; timezone: string },
  now: Date,
): { label: string; at: Date }[] {
  const out: { label: string; at: Date }[] = []
  for (let dayOffset = 0; dayOffset < 8 && out.length < 5; dayOffset++) {
    const day = new Date(now.getTime() + dayOffset * 86_400_000)
    const localDate = localDateString(day, settings.timezone)
    for (const time of [...settings.deliveryTimes].sort()) {
      const at = zonedInstant(localDate, time, settings.timezone)
      if (at.getTime() > now.getTime()) out.push({ label: `${localDate} ${time}`, at })
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 5)
}

export default async function SchedulePage() {
  const settings = await getSettings()
  const now = new Date()
  let pending: typeof runs.$inferSelect | null = null
  let history: (typeof runs.$inferSelect)[] = []
  let testRuns = 0
  try {
    const db = getDb()
    const pendingRows = await db
      .select()
      .from(runs)
      .where(inArray(runs.status, ["READY", "SENDING"]))
      .orderBy(desc(runs.startedAt))
      .limit(1)
    pending = pendingRows[0] ?? null
    history = await db
      .select()
      .from(runs)
      .where(inArray(runs.status, ["SENT", "FAILED", "CANCELLED"]))
      .orderBy(desc(runs.startedAt))
      .limit(10)
    testRuns = await countTestRunsToday()
  } catch {
    pending = null
    history = []
  }

  const upcoming = upcomingSends(settings, now)

  return (
    <div className="space-y-14">
      <PageHeader
        title="Schedule"
        description="The home of timing: activation, one-off sends, recurring delivery and the test tools."
      >
        <SendTimeDialog settings={settings} />
        <ActivateSwitch active={settings.active} />
      </PageHeader>

      <section className="grid gap-8 lg:grid-cols-2">
        <HairlineCard className="space-y-4">
          <p className="label-caps">Activation</p>
          <p className="text-sm text-ink-2">
            {settings.active
              ? "Active. Daily runs are created automatically at delivery time minus the lead."
              : "Off. No scheduled runs will be created; one-off Send time still works."}
          </p>
          <p className="font-serif text-sm italic text-ink-3">
            Turning Activate on starts the first search immediately, then sends the report.
          </p>
        </HairlineCard>
        <HairlineCard className="space-y-4">
          <p className="label-caps">Daily schedule</p>
          <div className="flex flex-wrap gap-2">
            {settings.deliveryTimes.map((time) => (
              <span key={time} className="border border-hairline px-3 py-1.5 font-mono text-xs">
                {time}
              </span>
            ))}
          </div>
          <p className="text-sm text-ink-2">
            Research starts {settings.leadMinutes} minutes before delivery.{" "}
            {settings.holdUntilDeliveryTime
              ? "Emails are held until the delivery time."
              : "Emails go as soon as the report is prepared."}
          </p>
          <p className="text-xs text-ink-3">Times are in {settings.timezone}.</p>
        </HairlineCard>
      </section>

      {pending && pending.sendRequested ? (
        <PendingSendCard
          runId={pending.id}
          sendAt={pending.sendAt}
          timezone={settings.timezone}
          settings={settings}
          email={settings.recipientEmail}
        />
      ) : null}

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-4">Next five planned sends</p>
        {upcoming.length === 0 ? (
          <p className="text-sm text-ink-3">No delivery times set.</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((entry) => (
              <div key={entry.label} className="flex items-baseline justify-between border-b border-hairline py-2 text-sm">
                <span className="font-mono text-xs">{localParts(entry.at, settings.timezone).humanShort}</span>
                <span className="font-mono text-xs text-ink-3">{entry.label.slice(11)}</span>
                <Badge variant={settings.active ? "success" : "muted"}>
                  {settings.active ? "scheduled" : "inactive"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-4">Send history</p>
        {history.length === 0 ? (
          <p className="text-sm text-ink-3">Nothing sent yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((run) => (
              <div key={run.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline py-2 text-sm">
                <span className="font-mono text-xs text-ink-3">
                  {localParts(run.startedAt, settings.timezone).humanShort}{" "}
                  {localParts(run.startedAt, settings.timezone).timeLabel}
                </span>
                <span className="text-xs uppercase tracking-[0.1em] text-ink-3">{run.trigger}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={run.status === "SENT" ? "success" : run.status === "FAILED" ? "danger" : run.status === "CANCELLED" ? "muted" : "info"}>
                    {run.status}
                  </Badge>
                  {run.error ? <span className="text-ink-3">{run.error}</span> : null}
                </span>
                {run.reportId ? (
                  <Link href={`/reports/${run.reportId}`} className="text-xs border-b border-primary text-primary">
                    report →
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-4">Test helpers</p>
        <TestHelpers testRunsToday={testRuns} maxTestRuns={settings.maxTestRunsPerDay} />
        <p className="mt-3 text-xs text-ink-3">
          Test sends render the sample fixture and do not start research. The test-run meter protects free quotas.
        </p>
      </section>
    </div>
  )
}
