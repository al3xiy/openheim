import { localDateString } from "@/lib/time"

export type WeeklyImpact = {
  week: string
  impact: number
  actionCompletionRate: number
  skillGainNorm: number
  shippedNorm: number
  actionsDone: number
  actionsAccepted: number
  skillDelta: number
  shipped: number
}

export function weekKey(at: Date, timeZone = "Africa/Nairobi"): string {
  const date = new Date(at.getTime())
  const day = date.getUTCDay()
  const diff = (day + 6) % 7
  date.setUTCDate(date.getUTCDate() - diff)
  return localDateString(date, timeZone)
}

export function computeImpactScore(input: {
  actionCompletionRate: number
  skillGainNorm: number
  shippedNorm: number
}): number {
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  return Math.round(
    100 *
      (0.4 * clamp(input.actionCompletionRate) +
        0.3 * clamp(input.skillGainNorm) +
        0.3 * clamp(input.shippedNorm)),
  )
}

export function weeklyImpact(input: {
  weeks: number
  now?: Date
  actions: { status: string; completedAt: Date | null; createdAt: Date }[]
  skillRatings: { level: number; at: Date; skillId?: string }[]
  achievements: { category: string; at: Date }[]
  shippedTarget?: number
}): WeeklyImpact[] {
  const now = input.now ?? new Date()
  const target = input.shippedTarget ?? 2
  const weeks: WeeklyImpact[] = []

  for (let offset = input.weeks - 1; offset >= 0; offset--) {
    const end = new Date(now.getTime() - offset * 7 * 86_400_000)
    const start = new Date(end.getTime() - 7 * 86_400_000)
    const week = weekKey(start)

    const weekActions = input.actions.filter((action) => action.createdAt >= start && action.createdAt < end)
    const done = weekActions.filter((action) => action.status === "DONE")
    const accepted = weekActions.filter((action) => action.status === "ACCEPTED" || action.status === "DONE")
    const actionCompletionRate = accepted.length ? done.length / accepted.length : 0

    const bySkill = new Map<string, { first: number; last: number }>()
    const ratingsWithSkill = input.skillRatings.filter((rating) => rating.at < end)
    for (const rating of ratingsWithSkill) {
      const key = String(rating.skillId ?? "")
      const entry = bySkill.get(key)
      if (!entry) bySkill.set(key, { first: rating.level, last: rating.level })
      else entry.last = rating.level
    }
    let skillDelta = 0
    for (const entry of bySkill.values()) skillDelta += entry.last - entry.first
    const skillGainNorm = Math.max(0, Math.min(1, skillDelta / 5))

    const shipped = input.achievements.filter(
      (achievement) =>
        achievement.at >= start &&
        achievement.at < end &&
        ["SHIPPED", "PUBLISHED", "REVENUE"].includes(achievement.category),
    ).length
    const shippedNorm = Math.min(1, shipped / target)

    weeks.push({
      week,
      impact: computeImpactScore({ actionCompletionRate, skillGainNorm, shippedNorm }),
      actionCompletionRate,
      skillGainNorm,
      shippedNorm,
      actionsDone: done.length,
      actionsAccepted: accepted.length,
      skillDelta,
      shipped,
    })
  }
  return weeks
}
