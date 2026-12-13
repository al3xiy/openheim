import { eq } from "drizzle-orm"
import { getDb } from "@/db"
import { reports } from "@/db/schema"
import { renderReportEmail } from "@/lib/email/render"
import type { ReportJSON } from "@/lib/report/schema"
import type { RunCursor } from "../types"
import type { StageFn } from "./context"

export const renderStage: StageFn = async (ctx) => {
  const db = getDb()
  const cursor: RunCursor = ctx.cursor
  if (!cursor.reportId) {
    cursor.failure = "report missing"
    return true
  }
  const rows = await db.select().from(reports).where(eq(reports.id, cursor.reportId)).limit(1)
  const report = rows[0]
  if (!report) {
    cursor.failure = "report missing"
    return true
  }
  const rendered = await renderReportEmail({
    report: report.json as ReportJSON,
    number: report.number,
    localDate: report.localDate,
    timezone: ctx.settings.timezone,
    reportId: report.id,
  })
  await db
    .update(reports)
    .set({
      html: rendered.html,
      text: rendered.text,
      headline: (report.json as ReportJSON).headline,
    })
    .where(eq(reports.id, report.id))
  await ctx.emit({
    kind: "EDITION_READY",
    level: "SUCCESS",
    message: `edition rendered · issue ${report.number}`,
    meta: { reportId: report.id, number: report.number },
  })
  await ctx.persist(cursor)
  return true
}
