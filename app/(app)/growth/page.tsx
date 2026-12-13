import Link from "next/link"

import { getGrowthData } from "@/lib/growth-data"
import { getSettings } from "@/lib/settings"
import { weeklyImpact } from "@/lib/metrics/impact"
import { localDateString } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { HairlineCard } from "@/components/ui/card"
import { ImpactChart } from "@/components/charts/impact-chart"
import {
  ConsistencyGrid,
  Funnel,
  GoalBars,
  HoursChart,
  SentimentSparks,
  SkillGrowthChart,
  UsefulnessChart,
} from "@/components/charts/growth-charts"

export const dynamic = "force-dynamic"

function weekLabel(at: Date): string {
  const date = new Date(at.getTime())
  const day = date.getUTCDay()
  date.setUTCDate(date.getUTCDate() - ((day + 6) % 7))
  return date.toISOString().slice(0, 10)
}

export default async function GrowthPage() {
  const settings = await getSettings()
  let data: Awaited<ReturnType<typeof getGrowthData>> | null = null
  try {
    data = await getGrowthData()
  } catch {
    data = null
  }

  const empty = {
    actions: [],
    skills: [],
    skillRatings: [],
    achievements: [],
    dailyLogs: [],
    goals: [],
    products: [],
    reportFeedback: [],
    reports: [],
    findings: [],
  }
  const growth = data ?? empty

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

  // Dynamic page: the eight-week window is computed per request.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  const usefulness = Array.from({ length: 8 }, (_, index) => {
    const end = new Date(now - (7 - index) * 7 * 86_400_000)
    const start = new Date(end.getTime() - 7 * 86_400_000)
    const ratings = growth.reportFeedback.filter((feedback) => feedback.at >= start && feedback.at < end)
    const avg = ratings.length
      ? ratings.reduce((sum, feedback) => sum + feedback.usefulness, 0) / ratings.length
      : 0
    const actedOn = ratings.length
      ? ratings.filter((feedback) => feedback.actedOn).length / ratings.length
      : 0
    return { week: weekLabel(start), usefulness: Number(avg.toFixed(2)), actedOn: Number(actedOn.toFixed(2)) }
  })

  const skillsSeries = growth.skills.map((skill) => ({
    name: skill.name,
    points: growth.skillRatings
      .filter((rating) => rating.skillId === skill.id)
      .map((rating) => ({ at: rating.at.toISOString(), level: rating.level })),
  }))

  const funnel = ["IDEA", "VALIDATING", "BUILDING", "LAUNCHED", "PAYING"].map((stage) => {
    const items = growth.products.filter((product) => product.stage === stage)
    return {
      stage,
      count: items.length,
      mrr: items.reduce((sum, product) => sum + product.mrrUsd, 0),
    }
  })

  const byTopic = new Map<string, { at: number; total: number; count: number }[]>()
  for (const finding of growth.findings) {
    const day = localDateString(finding.createdAt, settings.timezone)
    const key = `${day}`
    const entry = byTopic.get(finding.topic) ?? []
    const existing = entry.find((item) => item.at === new Date(key).getTime())
    if (existing) {
      existing.total += finding.sentiment
      existing.count += 1
    } else {
      entry.push({ at: new Date(key).getTime(), total: finding.sentiment, count: 1 })
    }
    byTopic.set(finding.topic, entry)
  }
  const sentimentTopics = [...byTopic.entries()]
    .map(([topic, entries]) => ({
      topic,
      points: entries.sort((a, b) => a.at - b.at).slice(-8).map((entry) => entry.total / entry.count),
    }))
    .slice(0, 8)

  const consistency = [
    ...growth.dailyLogs.map((log) => log.localDate),
    ...growth.reportFeedback.map((feedback) => localDateString(feedback.at, settings.timezone)),
    ...growth.achievements.map((achievement) => localDateString(achievement.at, settings.timezone)),
  ]

  const hours = growth.dailyLogs.slice(-21).map((log) => ({
    date: log.localDate.slice(5),
    learned: log.hoursLearned,
    built: log.hoursBuilt,
  }))

  const lastImpact = impact.at(-1)
  const totalRated = growth.reportFeedback.length
  const actionsDone = growth.actions.filter((item) => item.status === "DONE").length
  const actionsAccepted = growth.actions.filter((item) => ["ACCEPTED", "DONE"].includes(item.status)).length

  return (
    <div className="space-y-16">
      <PageHeader
        title="Growth"
        description="A heuristic dashboard: is the research changing what you know, ship and earn? Honest indicators, not a scoreboard."
      >
        <div className="flex gap-2 text-xs">
          <Link href="/growth/goals" className="border border-hairline px-3 py-1.5 hover:border-ink">Goals</Link>
          <Link href="/growth/skills" className="border border-hairline px-3 py-1.5 hover:border-ink">Skills</Link>
          <Link href="/growth/log" className="border border-hairline px-3 py-1.5 hover:border-ink">Log</Link>
        </div>
      </PageHeader>

      <section className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <HairlineCard>
          <p className="label-caps mb-4">Research impact · weekly</p>
          <ImpactChart data={impact} />
          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-hairline pt-4 text-xs text-ink-3">
            <p>Completion {Math.round((lastImpact?.actionCompletionRate ?? 0) * 100)}%</p>
            <p>Skill delta {lastImpact?.skillDelta ?? 0}</p>
            <p>Shipped {lastImpact?.shipped ?? 0}</p>
          </div>
        </HairlineCard>
        <HairlineCard className="space-y-4">
          <p className="label-caps">Does this research help?</p>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">Actions completed</dt>
              <dd className="font-mono">{actionsDone}/{actionsAccepted || 0}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">Editions rated</dt>
              <dd className="font-mono">{totalRated}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-3">Acted-on rate</dt>
              <dd className="font-mono">
                {totalRated
                  ? `${Math.round(
                      (growth.reportFeedback.filter((feedback) => feedback.actedOn).length / totalRated) * 100,
                    )}%`
                  : "—"}
              </dd>
            </div>
          </dl>
          {totalRated < 3 ? (
            <p className="font-serif text-xs italic text-ink-3">Not enough data yet — need a few rated editions.</p>
          ) : null}
        </HairlineCard>
      </section>

      <section className="grid gap-10 border-t border-hairline pt-10 lg:grid-cols-2">
        <div>
          <p className="label-caps mb-4">Report usefulness</p>
          <UsefulnessChart data={usefulness} />
        </div>
        <div>
          <p className="label-caps mb-4">Goal progress</p>
          <GoalBars
            goals={growth.goals
              .filter((goal) => goal.target != null)
              .map((goal) => ({
                id: goal.id,
                title: goal.title,
                current: goal.current,
                target: goal.target,
                metricLabel: goal.metricLabel,
              }))}
          />
        </div>
      </section>

      <section className="border-t border-hairline pt-10">
        <p className="label-caps mb-4">Skill growth</p>
        <SkillGrowthChart series={skillsSeries} />
      </section>

      <section className="grid gap-10 border-t border-hairline pt-10 lg:grid-cols-2">
        <div>
          <p className="label-caps mb-4">Product pipeline</p>
          <Funnel counts={funnel} />
        </div>
        <div>
          <p className="label-caps mb-4">Topic sentiment</p>
          <SentimentSparks topics={sentimentTopics} />
        </div>
      </section>

      <section className="grid gap-10 border-t border-hairline pt-10 lg:grid-cols-2">
        <div>
          <p className="label-caps mb-4">Consistency</p>
          <ConsistencyGrid dates={consistency} />
        </div>
        <div>
          <p className="label-caps mb-4">Hours learned vs built</p>
          <HoursChart data={hours} />
        </div>
      </section>
    </div>
  )
}
