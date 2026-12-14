import Link from "next/link"
import { desc, eq, inArray } from "drizzle-orm"

import { getDb, hasDatabase } from "@/db"
import { actionItems, plans, products, reports } from "@/db/schema"
import { getShellState } from "@/lib/shell-data"
import { getGrowthData } from "@/lib/growth-data"
import { weeklyImpact } from "@/lib/metrics/impact"
import { ActivateSwitch } from "@/components/shell/activate-switch"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { ImpactChart } from "@/components/charts/impact-chart"
import { PendingSendCard } from "@/components/shell/pending-send-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HairlineCard } from "@/components/ui/card"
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
    }
  } catch {
    return null
  }
}

function statusVariant(status: string): "default" | "success" | "warning" | "danger" | "info" | "muted" {
  if (status === "FAILED") return "danger"
  if (status === "SENT") return "success"
  if (status === "READY") return "info"
  if (status === "SENDING") return "warning"
  if (status === "RUNNING" || status === "QUEUED") return "default"
  return "muted"
}

export default async function OverviewPage() {
  const [shell, overview] = await Promise.all([getShellState(), getOverview()])
  const settings = shell.settings
  const run = shell.latestRun
  const stats = run?.stats
  const date = localParts(new Date(), settings.timezone)

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl space-y-2">
          <p className="label-caps">Private daily research desk</p>
          <h1 className="display-title text-4xl lg:text-5xl">
            {run?.status === "RUNNING" ? (
              <>
                The desk is <span className="text-primary">working.</span>
              </>
            ) : (
              <>
                The desk is <span className="text-primary">listening.</span>
              </>
            )}
          </h1>
          <p className="max-w-xl text-sm text-ink-3">
            Research, edit, file and send — one chain, every day. {settings.active ? "The agent is active." : "The agent is idle."}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant={settings.active ? "success" : "muted"}>
              {settings.active ? "Agent active" : "Agent idle"}
            </Badge>
            <Badge variant={statusVariant(run?.status ?? "IDLE")}>{shell.status.label}</Badge>
            <Badge variant="outline">{date.humanShort}</Badge>
          </div>
        </div>
        <div className="hidden flex-wrap items-center gap-2 sm:flex">
          <SendTimeDialog settings={settings} />
          <ActivateSwitch active={settings.active} />
        </div>
      </section>

      {!shell.dbReady ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          Setup needed: add <code className="font-mono">DATABASE_URL</code>, run{" "}
          <code className="font-mono">pnpm db:migrate</code> and <code className="font-mono">pnpm db:seed</code>.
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

      <section className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <HairlineCard className="flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="label-caps">Agent</p>
              <p className="display-title mt-2 text-3xl">{shell.status.label}</p>
              <p className="mt-2 text-sm text-ink-3">
                {run
                  ? `${run.trigger.toLowerCase()} run · stage ${String(run.cursor?.stage ?? "plan").toLowerCase()} · started ${localParts(run.startedAt, settings.timezone).timeLabel}`
                  : "No run has started yet. Turn the agent on or send a test edition."}
              </p>
            </div>
            <Badge variant={statusVariant(run?.status ?? "IDLE")}>
              {run ? run.status.toLowerCase() : "idle"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-hairline py-4 sm:grid-cols-4">
            <MiniStat label="Sites" value={stats?.sitesFound ?? 0} />
            <MiniStat label="Queries" value={stats?.queries ?? 0} />
            <MiniStat label="LLM calls" value={stats?.llmCalls ?? 0} />
            <MiniStat label="Failures" value={stats?.failures ?? 0} tone={stats?.failures ? "danger" : "muted"} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] tracking-[0.12em] text-ink-3 uppercase">
              Next delivery {settings.deliveryTimes.join(" · ")} EAT
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/agent">Open console</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/schedule">Schedule</Link>
              </Button>
            </div>
          </div>
        </HairlineCard>

        <HairlineCard className="flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="label-caps">Latest edition</p>
              {overview?.latestReport ? (
                <h2 className="display-title mt-2 max-w-xl text-2xl lg:text-3xl">
                  {overview.latestReport.headline}
                </h2>
              ) : (
                <p className="display-title mt-2 text-2xl text-ink-2">No edition yet.</p>
              )}
            </div>
            {overview?.latestReport ? (
              <Badge variant="outline">Issue {overview.latestReport.number}</Badge>
            ) : null}
          </div>

          {overview?.latestReport ? (
            <>
              <p className="max-w-xl text-sm text-ink-2">{overview.latestReport.json.deck}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                <p className="text-[10px] tracking-[0.12em] text-ink-3 uppercase">
                  {localParts(new Date(`${overview.latestReport.localDate}T12:00:00Z`), settings.timezone).human}
                </p>
                <Button asChild size="sm">
                  <Link href={`/reports/${overview.latestReport.id}`}>Read report →</Link>
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-ink-3">
                Turn Activate on, or use Send time to run a test edition. The first report will land here.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/agent">Start research</Link>
              </Button>
            </div>
          )}
        </HairlineCard>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <PulseCard href="/actions" label="Open actions" value={overview?.counts.actions ?? 0} variant="info" />
        <PulseCard href="/projects" label="Projects" value={overview?.counts.projects ?? 0} variant="warning" />
        <PulseCard href="/research-queue" label="Research queue" value={overview?.counts.research ?? 0} variant="violet" />
        <PulseCard href="/growth" label="Impact score" value={overview?.impact.at(-1)?.impact ?? 0} variant="success" />
      </section>

      <HairlineCard className="space-y-5 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-caps">Growth trend</p>
            <p className="mt-1 text-sm text-ink-2">
              Research impact over the last eight weeks — completion, skill movement and shipped work.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/growth">All charts →</Link>
          </Button>
        </div>
        <ImpactChart data={overview?.impact ?? []} />
      </HairlineCard>
    </div>
  )
}

function MiniStat({ label, value, tone = "muted" }: { label: string; value: number; tone?: "muted" | "danger" }) {
  return (
    <div>
      <p className={`font-mono text-xl leading-none ${tone === "danger" ? "text-rose-600" : "text-ink"}`}>{value}</p>
      <p className="mt-1 text-[9px] tracking-[0.12em] text-ink-3 uppercase">{label}</p>
    </div>
  )
}

function PulseCard({
  href,
  label,
  value,
  variant,
}: {
  href: string
  label: string
  value: number
  variant: "info" | "warning" | "violet" | "success"
}) {
  return (
    <Link href={href} className="group">
      <HairlineCard className="flex h-full flex-col justify-between gap-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={variant}>{label}</Badge>
          <span className="text-[10px] text-ink-3 group-hover:text-primary">→</span>
        </div>
        <p className="display-title text-5xl leading-none text-primary">{value}</p>
      </HairlineCard>
    </Link>
  )
}
