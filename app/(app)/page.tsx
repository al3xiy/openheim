import Link from "next/link"
import { desc, eq, inArray } from "drizzle-orm"

import { getDb, hasDatabase } from "@/db"
import { actionItems, plans, products, reports } from "@/db/schema"
import { getShellState } from "@/lib/shell-data"
import { getGrowthData } from "@/lib/growth-data"
import { weeklyImpact } from "@/lib/metrics/impact"
import { ActivateSwitch } from "@/components/shell/activate-switch"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { PendingSendCard } from "@/components/shell/pending-send-card"
import { ImpactChart } from "@/components/charts/impact-chart"
import { HairlineCard, StatNumeral } from "@/components/ui/card"
import { localParts } from "@/lib/time"

export const dynamic = "force-dynamic"

async function getOverview() {
  if (!hasDatabase()) return null
  try {
    const db = getDb()
    const [latestReport, openActions, activePlans, research, radar, pipeline] = await Promise.all([
      db.select().from(reports).orderBy(desc(reports.createdAt)).limit(1),
      db
        .select({ id: actionItems.id })
        .from(actionItems)
        .where(inArray(actionItems.status, ["SUGGESTED", "ACCEPTED", "IN_PROGRESS"])),
      db.select({ id: plans.id }).from(plans).where(eq(plans.status, "ACTIVE")),
      db
        .select({ id: actionItems.id })
        .from(actionItems)
        .where(eq(actionItems.type, "RESEARCH")),
      db.select({ id: actionItems.id }).from(actionItems).where(eq(actionItems.type, "TECH")),
      db.select({ id: products.id }).from(products),
    ])
    const growth = await getGrowthData()
    const impact = weeklyImpact({
      weeks: 8,
      actions: growth.actions.map((item) => ({
        status: item.status,
        completedAt: item.completedAt,
        createdAt: item.createdAt,
      })),
      skillRatings: growth.skillRatings.map((rating) => ({
        level: rating.level,
        at: rating.at,
        skillId: rating.skillId,
      })),
      achievements: growth.achievements.map((achievement) => ({
        category: achievement.category,
        at: achievement.at,
      })),
    })
    return {
      latestReport: latestReport[0] ?? null,
      counts: {
        actions: openActions.length,
        plans: activePlans.length,
        research: research.length,
        radar: radar.length,
        projects: pipeline.length,
      },
      impact,
      goalPreview: growth.goals.filter((goal) => goal.metricLabel && goal.target).slice(0, 1),
    }
  } catch {
    return null
  }
}

export default async function OverviewPage() {
  const [shell, overview] = await Promise.all([getShellState(), getOverview()])
  const settings = shell.settings

  return (
    <div className="space-y-20">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className="label-caps">Private daily research desk</p>
          <h1 className="display-title text-4xl lg:text-6xl">
            {shell.latestRun?.status === "RUNNING" ? "The desk is working." : "A quiet room for loud ideas."}
          </h1>
          <p className="text-sm text-ink-3">
            Research, edit, file and send — one chain, every day.{" "}
            {settings.active
              ? `Active. Next delivery ${settings.deliveryTimes.join(" · ")} EAT.`
              : "The agent is idle."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SendTimeDialog settings={settings} />
          <ActivateSwitch active={settings.active} />
        </div>
      </div>

      {!shell.dbReady ? (
        <div className="border border-ink p-6">
          <p className="label-caps">Setup needed</p>
          <p className="mt-2 text-sm text-ink-2">
            Add <code className="font-mono">DATABASE_URL</code> to <code className="font-mono">.env</code>,
            run <code className="font-mono">pnpm db:migrate</code> and <code className="font-mono">pnpm db:seed</code>,
            then restart. Placeholder data is shown meanwhile.
          </p>
        </div>
      ) : null}

      {shell.pendingRun ? (
        <PendingSendCard
          runId={shell.pendingRun.id}
          sendAt={shell.pendingRun.sendAt}
          timezone={settings.timezone}
          settings={settings}
          email={settings.recipientEmail}
        />
      ) : null}

      <section className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <p className="label-caps">Latest edition</p>
          {overview?.latestReport ? (
            <>
              <h2 className="display-title max-w-2xl text-3xl lg:text-4xl">
                {overview.latestReport.headline}
              </h2>
              <p className="max-w-xl text-sm text-ink-2">{overview.latestReport.json.deck}</p>
              <p className="text-xs text-ink-3">
                Issue {overview.latestReport.number} ·{" "}
                {localParts(new Date(`${overview.latestReport.localDate}T12:00:00Z`), settings.timezone).human}
              </p>
              <Link
                href={`/reports/${overview.latestReport.id}`}
                className="inline-block border-b border-ink pb-1 text-sm"
              >
                Read report →
              </Link>
            </>
          ) : (
            <div className="space-y-4 py-8">
              <p className="display-title text-2xl text-ink-2">No edition yet.</p>
              <p className="max-w-md text-sm text-ink-3">
                Turn Activate on, or use Send time to run a test edition. The first report will land here.
              </p>
            </div>
          )}
        </div>

        <HairlineCard className="flex flex-col justify-between gap-8">
          <div>
            <p className="label-caps">Last run</p>
            <p className="mt-3 text-sm text-ink-2">{shell.status.label}</p>
            {shell.latestRun?.error ? (
              <p className="mt-2 text-xs text-ink-3">{shell.latestRun.error}</p>
            ) : null}
            <p className="mt-1 text-xs text-ink-3">
              {shell.latestRun
                ? `Started ${localParts(shell.latestRun.startedAt, settings.timezone).humanShort} at ${localParts(shell.latestRun.startedAt, settings.timezone).timeLabel}`
                : "Nothing has run yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/agent" className="border border-hairline px-4 py-2 text-xs hover:border-ink">
              Open agent console
            </Link>
            <Link href="/schedule" className="border border-hairline px-4 py-2 text-xs hover:border-ink">
              Schedule
            </Link>
          </div>
        </HairlineCard>
      </section>

      <section className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-hairline pt-10 md:grid-cols-3 lg:grid-cols-6">
        <Link href="/actions"><StatNumeral value={overview?.counts.actions ?? 0} label="Open actions" /></Link>
        <Link href="/plans"><StatNumeral value={overview?.counts.plans ?? 0} label="Active plans" /></Link>
        <Link href="/research-queue"><StatNumeral value={overview?.counts.research ?? 0} label="Research queue" /></Link>
        <Link href="/radar"><StatNumeral value={overview?.counts.radar ?? 0} label="Radar entries" /></Link>
        <Link href="/projects"><StatNumeral value={overview?.counts.projects ?? 0} label="Projects" /></Link>
        <Link href="/growth">
          <StatNumeral value={overview?.impact.at(-1)?.impact ?? 0} label="Impact score" />
        </Link>
      </section>

      <section className="border-t border-hairline pt-10">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="label-caps">Research impact · weekly</p>
            <p className="mt-2 text-sm text-ink-3">
              A heuristic, not a verdict: completion rate, skill movement and shipped work.
            </p>
          </div>
          <Link href="/growth" className="text-xs text-ink-3 hover:text-ink">
            All charts →
          </Link>
        </div>
        <ImpactChart data={overview?.impact ?? []} />
      </section>

      {overview?.goalPreview?.length ? (
        <section className="border-t border-hairline pt-10">
          <p className="label-caps mb-5">Goal in focus</p>
          {overview.goalPreview.map((goal) => (
            <div key={goal.id} className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="display-title text-2xl">{goal.title}</p>
                <p className="mt-1 text-xs text-ink-3">{goal.metricLabel}</p>
              </div>
              <p className="font-mono text-sm">
                {goal.current} / {goal.target}
              </p>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  )
}
