import "dotenv/config"
import { desc, eq, isNull, ne, notInArray, or } from "drizzle-orm"

import { getDb } from "./index"
import {
  actionItems,
  articles,
  findings,
  planSteps,
  plans,
  products,
  reportFeedback,
  reports,
  runEvents,
  runs,
} from "./schema"
import { getSettings } from "../lib/settings"
import { localDateString } from "../lib/time"

/**
 * Clears research/report history and keeps only the latest edition for today's
 * local date (plus its run, findings and linked actions). Configuration —
 * settings, topics, watch entities, feeds, goals and skills — is preserved, as
 * are the personal progress tables.
 */
async function reset() {
  const db = getDb()
  const settings = await getSettings()
  const today = localDateString(new Date(), settings.timezone)
  const latest = await db
    .select()
    .from(reports)
    .where(eq(reports.localDate, today))
    .orderBy(desc(reports.createdAt))
    .limit(1)
  const keepReport = latest[0] ?? null

  if (!keepReport) {
    await db.delete(reportFeedback)
    await db.delete(actionItems)
    await db.delete(planSteps)
    await db.delete(plans)
    await db.delete(products)
    await db.delete(findings)
    await db.delete(runEvents)
    await db.delete(runs)
    await db.delete(reports)
    await db.delete(articles)
    console.log("No report for today. Cleared all research/report history.")
    return
  }

  const keepRunRows = await db
    .select()
    .from(runs)
    .where(eq(runs.reportId, keepReport.id))
    .orderBy(desc(runs.startedAt))
    .limit(1)
  const keepRun = keepRunRows[0] ?? null

  if (keepRun) {
    await db.delete(findings).where(ne(findings.runId, keepRun.id))
    await db.delete(runEvents).where(ne(runEvents.runId, keepRun.id))
  } else {
    await db.delete(findings)
    await db.delete(runEvents)
  }

  await db
    .delete(reportFeedback)
    .where(or(ne(reportFeedback.reportId, keepReport.id), isNull(reportFeedback.reportId)))

  await db
    .update(actionItems)
    .set({ planId: null, productId: null })
    .where(eq(actionItems.reportId, keepReport.id))
  await db
    .delete(actionItems)
    .where(or(ne(actionItems.reportId, keepReport.id), isNull(actionItems.reportId)))

  await db.delete(planSteps)
  await db.delete(plans)
  await db.delete(products)

  if (keepRun) {
    await db.delete(runs).where(ne(runs.id, keepRun.id))
  } else {
    await db.delete(runs)
  }
  await db.delete(reports).where(ne(reports.id, keepReport.id))

  const remainingFindings = await db.select({ articleId: findings.articleId }).from(findings)
  const articleIds = [...new Set(remainingFindings.map((row) => row.articleId))]
  if (articleIds.length) {
    await db.delete(articles).where(notInArray(articles.id, articleIds))
  } else {
    await db.delete(articles)
  }

  const reportCount = await db.select({ id: reports.id }).from(reports)
  const runCount = await db.select({ id: runs.id }).from(runs)
  const findingCount = await db.select({ id: findings.id }).from(findings)
  const articleCount = await db.select({ id: articles.id }).from(articles)
  console.log(
    JSON.stringify(
      {
        keptReport: keepReport.id,
        keptRun: keepRun?.id ?? null,
        localDate: today,
        reports: reportCount.length,
        runs: runCount.length,
        findings: findingCount.length,
        articles: articleCount.length,
      },
      null,
      2,
    ),
  )
}

reset().catch((error) => {
  console.error(error)
  process.exit(1)
})
