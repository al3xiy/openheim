import { gte } from "drizzle-orm"

import { getDb } from "@/db"
import { goals, progressTicks, skills } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { getProgressSnapshot } from "@/lib/progress-data"
import { computeProgress } from "@/lib/progress"
import {
  monthBounds,
  monthGrid,
  monthKey,
  monthLabel,
  toneAt,
  type TickRef,
} from "@/lib/calendar"
import { localDateString } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { CalendarBoard } from "@/components/calendar/calendar-board"
import { Badge } from "@/components/ui/badge"

export const dynamic = "force-dynamic"

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const settings = await getSettings()
  const now = new Date()
  const today = localDateString(now, settings.timezone)
  const requested = typeof params.month === "string" ? params.month : ""
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : monthKey(now, settings.timezone)
  const bounds = monthBounds(month)

  let skillRows: { id: string; name: string }[] = []
  let goalRows: { id: string; title: string }[] = []
  let ticks: { localDate: string; kind: string; refId: string }[] = []
  let snapshot = await getProgressSnapshot(now).catch(() => null)

  try {
    const db = getDb()
    const [skillData, goalData, tickData] = await Promise.all([
      db.select({ id: skills.id, name: skills.name }).from(skills).orderBy(skills.group, skills.name),
      db.select({ id: goals.id, title: goals.title }).from(goals).orderBy(goals.kind, goals.title),
      db
        .select({ localDate: progressTicks.localDate, kind: progressTicks.kind, refId: progressTicks.refId })
        .from(progressTicks)
        .where(gte(progressTicks.localDate, bounds.start))
        .orderBy(progressTicks.localDate),
    ])
    skillRows = skillData
    goalRows = goalData
    ticks = tickData.filter((tick) => tick.localDate <= bounds.end)
  } catch {
    skillRows = []
    goalRows = []
    ticks = []
  }

  if (!snapshot) {
    snapshot = computeProgress({
      actions: [],
      goals: [],
      skills: [],
      skillRatings: [],
      achievements: [],
      dailyDates: [],
      tickDates: [],
      now,
    })
  }

  const refs: TickRef[] = [
    ...skillRows.map((skill, index) => ({
      kind: "SKILL" as const,
      refId: skill.id,
      name: skill.name,
      tone: toneAt(index),
    })),
    ...goalRows.map((goal, index) => ({
      kind: "GOAL" as const,
      refId: goal.id,
      name: goal.title,
      tone: toneAt(skillRows.length + index),
    })),
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Tick a skill or a goal once a day. Each tick adds XP, builds the streak and pushes the climber higher up the endless mountain."
        eyebrow="Momentum · daily"
      >
        <Badge variant={snapshot.streakDays > 0 ? "success" : "muted"}>{snapshot.streakDays} day streak</Badge>
        <Badge variant="info">{monthLabel(month)}</Badge>
      </PageHeader>

      <CalendarBoard
        month={month}
        today={today}
        days={monthGrid(month, now, settings.timezone)}
        refs={refs}
        ticks={ticks}
        snapshot={snapshot}
      />
    </div>
  )
}
