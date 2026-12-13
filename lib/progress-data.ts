import { desc } from "drizzle-orm"
import { getDb } from "@/db"
import {
  achievements,
  actionItems,
  dailyLogs,
  goals,
  progressTicks,
  skillRatings,
  skills,
} from "@/db/schema"
import { buildMilestones, computeProgress, type ProgressSnapshot } from "./progress"
import { getSettings } from "./settings"

async function loadRows() {
  const db = getDb()
  const [actionRows, goalRows, skillRows, ratingRows, achievementRows, dailyRows, tickRows] =
    await Promise.all([
      db.select().from(actionItems).orderBy(desc(actionItems.createdAt)),
      db.select().from(goals),
      db.select().from(skills),
      db.select().from(skillRatings).orderBy(desc(skillRatings.at)),
      db.select().from(achievements).orderBy(desc(achievements.at)),
      db.select().from(dailyLogs).orderBy(dailyLogs.localDate),
      db.select().from(progressTicks).orderBy(desc(progressTicks.localDate)),
    ])
  return { actionRows, goalRows, skillRows, ratingRows, achievementRows, dailyRows, tickRows }
}

export async function getProgressSnapshot(now = new Date()): Promise<ProgressSnapshot> {
  const settings = await getSettings()
  const rows = await loadRows()
  return computeProgress({
    actions: rows.actionRows,
    goals: rows.goalRows,
    skills: rows.skillRows,
    skillRatings: rows.ratingRows,
    achievements: rows.achievementRows,
    dailyDates: rows.dailyRows.map((row) => row.localDate),
    tickDates: [...new Set(rows.tickRows.map((row) => row.localDate))],
    now,
    timezone: settings.timezone,
  })
}

export async function getProgressPageData(now = new Date()) {
  const settings = await getSettings()
  const rows = await loadRows()
  const snapshot = computeProgress({
    actions: rows.actionRows,
    goals: rows.goalRows,
    skills: rows.skillRows,
    skillRatings: rows.ratingRows,
    achievements: rows.achievementRows,
    dailyDates: rows.dailyRows.map((row) => row.localDate),
    tickDates: [...new Set(rows.tickRows.map((row) => row.localDate))],
    now,
    timezone: settings.timezone,
  })
  const milestones = buildMilestones(
    {
      actions: rows.actionRows,
      goals: rows.goalRows,
      skills: rows.skillRows,
      skillRatings: rows.ratingRows,
      achievements: rows.achievementRows,
      dailyDates: rows.dailyRows.map((row) => row.localDate),
      tickDates: [...new Set(rows.tickRows.map((row) => row.localDate))],
      now,
      timezone: settings.timezone,
    },
    settings.timezone,
  )
  return {
    snapshot,
    milestones,
    goals: rows.goalRows,
    skills: rows.skillRows,
    tickRows: rows.tickRows,
    actionRows: rows.actionRows,
    achievementRows: rows.achievementRows,
    timezone: settings.timezone,
  }
}
