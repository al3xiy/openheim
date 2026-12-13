import type { ReportJSON } from "@/lib/report/schema"
import { localDateString, DEFAULT_TIMEZONE } from "@/lib/time"

export type ReportProgress = NonNullable<ReportJSON["progress"]>

export type ProgressInput = {
  actions: {
    status: string
    title?: string
    completedAt?: Date | null
    createdAt?: Date | null
  }[]
  goals: {
    title?: string
    current: number
    target?: number | null
    done?: boolean
    progressHistory?: { at: string; current: number }[]
  }[]
  skills: { id: string; name: string }[]
  skillRatings: { skillId: string; level: number; at: Date }[]
  achievements: { title: string; category: string; at: Date }[]
  dailyDates: string[]
  tickDates?: string[]
  now?: Date
  timezone?: string
}

export type ProgressSnapshot = ReportProgress & {
  nextLevelXp: number
  xpIntoLevel: number
  xpToNextLevel: number
  levelProgress: number
  skillLevels: { name: string; level: number }[]
  goalRatio: number
  totalTicks: number
}

const XP_PER_LEVEL = 500
const BASE_ALTITUDE = 120

function latestRatings(ratings: ProgressInput["skillRatings"]): Map<string, { first: number; last: number }> {
  const map = new Map<string, { first: number; last: number }>()
  for (const rating of [...ratings].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const entry = map.get(rating.skillId)
    if (!entry) map.set(rating.skillId, { first: rating.level, last: rating.level })
    else entry.last = rating.level
  }
  return map
}

function activeDays(input: ProgressInput, now: Date, timezone: string): Set<string> {
  const days = new Set<string>()
  for (const date of input.dailyDates) days.add(date)
  for (const date of input.tickDates ?? []) days.add(date)
  for (const action of input.actions) {
    if (action.status === "DONE" && action.completedAt) days.add(localDateString(action.completedAt, timezone))
  }
  for (const achievement of input.achievements) {
    days.add(localDateString(achievement.at, timezone))
  }
  // Keep "today" meaningful for an existing streak, but an empty desk stays empty.
  if (days.size > 0) days.add(localDateString(now, timezone))
  return days
}

export function computeStreak(active: Set<string>, now: Date, timezone = DEFAULT_TIMEZONE): number {
  const cursor = new Date(now.getTime())
  let streak = 0
  // A streak may still be saved later today, so start yesterday when today is empty.
  if (!active.has(localDateString(cursor, timezone))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  for (let i = 0; i < 3660; i++) {
    const key = localDateString(cursor, timezone)
    if (!active.has(key)) break
    streak += 1
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return streak
}

export function computeProgress(input: ProgressInput): ProgressSnapshot {
  const now = input.now ?? new Date()
  const timezone = input.timezone ?? DEFAULT_TIMEZONE
  const ratings = latestRatings(input.skillRatings)
  const actionsDone = input.actions.filter((action) => action.status === "DONE").length
  const actionsOpen = input.actions.filter((action) =>
    ["SUGGESTED", "ACCEPTED", "IN_PROGRESS"].includes(action.status),
  ).length
  const goalRatio = input.goals.reduce((sum, goal) => {
    if (goal.done) return sum + 1
    if (!goal.target || goal.target <= 0) return sum
    return sum + Math.max(0, Math.min(1, goal.current / goal.target))
  }, 0)
  const goalsAdvanced = input.goals.filter((goal) => goal.done || goal.current > 0).length
  const skillsImproved = [...ratings.values()].filter((entry) => entry.last > entry.first).length
  const skillLevelSum = [...ratings.values()].reduce((sum, entry) => sum + entry.last, 0)
  const shipped = input.achievements.filter((entry) =>
    ["SHIPPED", "PUBLISHED", "REVENUE"].includes(entry.category),
  ).length
  const active = activeDays(input, now, timezone)
  const streakDays = computeStreak(active, now, timezone)
  const totalTicks = (input.tickDates ?? []).length

  const xp = Math.round(
    actionsDone * 50 +
      goalsAdvanced * 60 +
      goalRatio * 150 +
      skillsImproved * 80 +
      skillLevelSum * 20 +
      shipped * 100 +
      totalTicks * 10 +
      streakDays * 15,
  )
  const level = 1 + Math.floor(xp / XP_PER_LEVEL)
  const nextLevelXp = level * XP_PER_LEVEL
  const xpIntoLevel = xp - (level - 1) * XP_PER_LEVEL
  const altitude = BASE_ALTITUDE + Math.round(Math.sqrt(xp) * 120)

  const skillLevels = input.skills
    .map((skill) => ({ name: skill.name, level: ratings.get(skill.id)?.last ?? 0 }))
    .sort((a, b) => b.level - a.level)

  return {
    actionsDone,
    actionsOpen,
    goalsAdvanced,
    skillsImproved,
    streakDays,
    xp,
    level,
    altitude,
    achievements: input.achievements.slice(0, 3).map((entry) => entry.title),
    nextLevelXp,
    xpIntoLevel,
    xpToNextLevel: Math.max(0, nextLevelXp - xp),
    levelProgress: Math.min(100, Math.round((xpIntoLevel / XP_PER_LEVEL) * 100)),
    skillLevels,
    goalRatio,
    totalTicks,
  }
}

export function toReportProgress(snapshot: ProgressSnapshot): ReportProgress {
  return {
    actionsDone: snapshot.actionsDone,
    actionsOpen: snapshot.actionsOpen,
    goalsAdvanced: snapshot.goalsAdvanced,
    skillsImproved: snapshot.skillsImproved,
    streakDays: snapshot.streakDays,
    xp: snapshot.xp,
    level: snapshot.level,
    altitude: snapshot.altitude,
    achievements: snapshot.achievements,
  }
}

export const PROGRESS_XP_PER_LEVEL = XP_PER_LEVEL
export const PROGRESS_BASE_ALTITUDE = BASE_ALTITUDE

export type ProgressMilestone = {
  date: string
  label: string
  kind: "ACTION" | "ACHIEVEMENT" | "GOAL" | "SKILL" | "TICK"
  detail?: string
}

export function climbRange(altitude: number): { name: string; note: string } {
  if (altitude < 700) return { name: "Nairobi foothills", note: "The first steps are the hardest." }
  if (altitude < 1_800) return { name: "Rift Valley ridge", note: "Warm air, clear sight lines." }
  if (altitude < 3_500) return { name: "Cloud line", note: "You can no longer see the start." }
  if (altitude < 5_500) return { name: "High camp", note: "The air is thinner; the work is sharper." }
  if (altitude < 8_000) return { name: "Thin air", note: "Only the deliberate climbs happen here." }
  return { name: "Beyond maps", note: "The summit does not exist. Keep climbing." }
}

export function nextCamp(level: number): { level: number; name: string } {
  const camps = [
    { level: 2, name: "First Ridge" },
    { level: 3, name: "Cloud Line" },
    { level: 5, name: "High Camp" },
    { level: 8, name: "Thin Air" },
    { level: 13, name: "Beyond Maps" },
    { level: 21, name: "The Long Climb" },
  ]
  return camps.find((camp) => camp.level > level) ?? {
    level: level + 10,
    name: "Uncharted",
  }
}

export function buildMilestones(
  input: ProgressInput,
  timezone = DEFAULT_TIMEZONE,
): ProgressMilestone[] {
  const out: ProgressMilestone[] = []
  for (const action of input.actions) {
    if (action.status === "DONE" && action.completedAt) {
      out.push({
        date: localDateString(action.completedAt, timezone),
        label: action.title ? `Done: ${action.title}` : "Action completed",
        kind: "ACTION",
      })
    }
  }
  for (const achievement of input.achievements) {
    out.push({
      date: localDateString(achievement.at, timezone),
      label: achievement.title,
      kind: "ACHIEVEMENT",
      detail: achievement.category,
    })
  }
  for (const goal of input.goals) {
    if (goal.current > 0) {
      const last = goal.progressHistory?.at(-1)?.at
      out.push({
        date: last ? localDateString(new Date(last), timezone) : localDateString(new Date(), timezone),
        label: `Goal advanced: ${goal.title ?? "a goal"}`,
        kind: "GOAL",
      })
    }
  }
  const ratings = latestRatings(input.skillRatings)
  for (const [skillId, entry] of ratings) {
    if (entry.last > entry.first) {
      const skill = input.skills.find((item) => item.id === skillId)
      const lastRating = [...input.skillRatings]
        .filter((rating) => rating.skillId === skillId)
        .sort((a, b) => b.at.getTime() - a.at.getTime())[0]
      out.push({
        date: lastRating ? localDateString(lastRating.at, timezone) : localDateString(new Date(), timezone),
        label: `Skill climbed: ${skill?.name ?? "a skill"}`,
        kind: "SKILL",
        detail: `${entry.first} → ${entry.last}`,
      })
    }
  }
  for (const date of input.tickDates ?? []) {
    out.push({ date, label: "Daily discipline logged", kind: "TICK" })
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 18)
}
