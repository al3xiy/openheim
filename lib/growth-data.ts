import { desc } from "drizzle-orm"
import { getDb } from "@/db"
import {
  achievements,
  actionItems,
  dailyLogs,
  findings,
  goals,
  products,
  reportFeedback,
  reports,
  skillRatings,
  skills,
} from "@/db/schema"

export async function getGrowthData() {
  const db = getDb()
  const [
    actionRows,
    skillRows,
    ratingRows,
    achievementRows,
    dailyRows,
    goalRows,
    productRows,
    feedbackRows,
    reportRows,
    findingRows,
  ] = await Promise.all([
    db.select().from(actionItems),
    db.select().from(skills),
    db.select().from(skillRatings).orderBy(skillRatings.at),
    db.select().from(achievements).orderBy(desc(achievements.at)),
    db.select().from(dailyLogs).orderBy(dailyLogs.localDate),
    db.select().from(goals),
    db.select().from(products),
    db.select().from(reportFeedback),
    db.select().from(reports).orderBy(desc(reports.createdAt)),
    db.select().from(findings),
  ])
  return {
    actions: actionRows,
    skills: skillRows,
    skillRatings: ratingRows,
    achievements: achievementRows,
    dailyLogs: dailyRows,
    goals: goalRows,
    products: productRows,
    reportFeedback: feedbackRows,
    reports: reportRows,
    findings: findingRows,
  }
}

export type GrowthData = Awaited<ReturnType<typeof getGrowthData>>
