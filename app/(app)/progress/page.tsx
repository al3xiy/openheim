import Link from "next/link"
import { CalendarDays, Goal } from "lucide-react"

import { getProgressPageData } from "@/lib/progress-data"
import { computeProgress, climbRange, nextCamp, PROGRESS_XP_PER_LEVEL } from "@/lib/progress"
import { quoteForDate } from "@/lib/report/quotes"
import { localDateString } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { MountainMap } from "@/components/progress/mountain-map"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

const CAMPS = [2, 3, 5, 8, 13, 21]
const CAMP_NAMES = ["First Ridge", "Cloud Line", "High Camp", "Thin Air", "Beyond Maps", "The Long Climb"]

export default async function ProgressPage() {
  const now = new Date()
  let data: Awaited<ReturnType<typeof getProgressPageData>> | null = null
  try {
    data = await getProgressPageData(now)
  } catch {
    data = null
  }

  const snapshot =
    data?.snapshot ??
    computeProgress({
      actions: [],
      goals: [],
      skills: [],
      skillRatings: [],
      achievements: [],
      dailyDates: [],
      tickDates: [],
      now,
    })
  const milestones = data?.milestones ?? []
  const baseDate = localDateString(now)
  const range = climbRange(snapshot.altitude)
  const next = nextCamp(snapshot.level)
  const quote = quoteForDate(baseDate)
  const goals = data?.goals ?? []
  const skills = snapshot.skillLevels.slice(0, 6)

  return (
    <div className="space-y-10">
      <PageHeader
        title="The endless climb"
        description="A lifelong mountain. Every completed action, goal, skill and daily tick moves the climber higher. The summit does not exist."
      >
        <Button asChild variant="outline">
          <Link href="/calendar">
            <CalendarDays className="size-4" /> Tick today
          </Link>
        </Button>
        <Button asChild>
          <Link href="/growth/goals">
            <Goal className="size-4" /> Set a goal
          </Link>
        </Button>
      </PageHeader>

      <MountainMap
        snapshot={snapshot}
        milestones={milestones}
        baseDate={baseDate}
        quote={quote}
        range={range}
      />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Altitude" value={`${snapshot.altitude.toLocaleString()}m`} />
        <StatCard label="Level" value={snapshot.level} />
        <StatCard label="XP" value={snapshot.xp.toLocaleString()} />
        <StatCard label="Streak" value={`${snapshot.streakDays}d`} />
        <StatCard label="Actions done" value={snapshot.actionsDone} />
        <StatCard label="Skills moving" value={snapshot.skillsImproved} />
      </section>

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <div className="border border-hairline bg-paper p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="label-caps">Camps ahead</p>
              <p className="display-title mt-1 text-2xl">The mountain keeps going.</p>
            </div>
            <Badge variant="outline">Next: {next.name}</Badge>
          </div>
          <div className="mt-5 space-y-2">
            {CAMPS.map((camp, index) => {
              const reached = snapshot.level >= camp
              const isNext = next.level === camp
              return (
                <div
                  key={camp}
                  className={`flex items-center gap-3 border p-3 ${
                    isNext ? "border-ink" : "border-hairline"
                  }`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center border border-hairline font-mono text-xs">
                    {camp}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{CAMP_NAMES[index]}</p>
                    <p className="text-[10px] text-ink-3">
                      {reached ? "Reached — keep climbing" : isNext ? `Next camp at level ${camp}` : `Level ${camp}`}
                    </p>
                  </div>
                  <Badge variant={reached ? "success" : "outline"}>
                    {reached ? "Reached" : isNext ? "Next" : "Ahead"}
                  </Badge>
                </div>
              )
            })}
            <p className="pt-2 text-center text-[10px] text-ink-3">
              The next camp always exists. That is the point.
            </p>
          </div>
        </div>

        <div className="border border-hairline bg-paper p-6">
          <p className="label-caps">Goal progress</p>
          <p className="display-title mt-1 text-2xl">What the height is made of</p>
          <div className="mt-5 space-y-4">
            {goals.length === 0 ? (
              <p className="text-sm text-ink-3">
                No goals yet. Add one in Growth and the mountain starts to fill in.
              </p>
            ) : (
              goals.slice(0, 5).map((goal) => {
                const target = goal.target ?? 0
                const pct = target > 0 ? Math.min(100, Math.round((goal.current / target) * 100)) : goal.done ? 100 : 0
                return (
                  <div key={goal.id} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs leading-snug">{goal.title}</p>
                      <span className="shrink-0 font-mono text-[10px] text-ink-3">
                        {goal.current}/{target || "—"}
                      </span>
                    </div>
                    <div className="h-px bg-hairline">
                      <div className="h-px bg-ink" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })
            )}
            <div className="flex gap-2 pt-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/growth/goals">Manage goals</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/growth/skills">Skills</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_1.2fr]">
        <div className="border border-hairline bg-paper p-6">
          <p className="label-caps">Skill altitude</p>
          <p className="display-title mt-1 text-2xl">The stack you are building</p>
          <div className="mt-5 space-y-3">
            {skills.length === 0 ? (
              <p className="text-sm text-ink-3">Rate a skill in Growth to start the climb.</p>
            ) : (
              skills.map((skill) => (
                <div key={skill.name} className="flex items-center gap-3">
                  <span className="w-40 truncate text-xs">{skill.name}</span>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1.5 w-5 ${step < skill.level ? "bg-ink" : "bg-hairline"}`}
                      />
                    ))}
                  </div>
                  <span className="ml-auto font-mono text-[10px] text-ink-3">{skill.level}/5</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-hairline bg-paper p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="label-caps">Trail log</p>
              <p className="display-title mt-1 text-2xl">Footprints on the mountain</p>
            </div>
            <Badge variant="outline">{milestones.length} logged</Badge>
          </div>
          {milestones.length === 0 ? (
            <p className="py-4 text-sm text-ink-3">
              Complete an action, tick a skill or log an achievement. The first footprint appears here.
            </p>
          ) : (
            <ol className="relative mt-5 space-y-3 border-l border-hairline pl-4">
              {milestones.slice(0, 12).map((milestone, index) => (
                <li key={`${milestone.date}-${index}`} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2 bg-ink ring-4 ring-paper" />
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-[10px] text-ink-3">{milestone.date}</span>
                    <Badge variant="outline">{milestone.kind.toLowerCase()}</Badge>
                  </div>
                  <p className="text-xs">{milestone.label}</p>
                  {milestone.detail ? <p className="text-[10px] text-ink-3">{milestone.detail}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <section className="border border-ink bg-paper p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label-caps">The next metre</p>
            <p className="display-title mt-1 text-2xl">
              {snapshot.xpToNextLevel.toLocaleString()} XP to level {snapshot.level + 1} · {PROGRESS_XP_PER_LEVEL} XP per level
            </p>
            <p className="text-xs text-ink-3">
              Every action, goal, skill rating and calendar tick adds height. There is no final summit.
            </p>
          </div>
          <Button asChild>
            <Link href="/calendar">Log today&apos;s climb →</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border border-hairline bg-paper p-4">
      <p className="display-title text-3xl leading-none text-primary">{value}</p>
      <p className="label-caps mt-2">{label}</p>
    </div>
  )
}
