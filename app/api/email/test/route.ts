import { NextRequest } from "next/server"
import { desc } from "drizzle-orm"

import { getDb } from "@/db"
import { reports } from "@/db/schema"
import { sendPreparedEmail } from "@/lib/email/send"
import { renderReportEmail } from "@/lib/email/render"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { env } from "@/lib/env"
import { getSettings } from "@/lib/settings"
import { normalizeStoredReport } from "@/lib/report/normalize"
import { localDateString } from "@/lib/time"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  if (!env.RESEND_API_KEY) {
    return Response.json({ ok: false, error: "RESEND_API_KEY is not configured" }, { status: 400 })
  }
  try {
    const settings = await getSettings()
    const db = getDb()
    const latest = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(1)
    const stored = latest[0]
    const reportJson = stored
      ? (normalizeStoredReport(stored.json) ?? (sample as ReportJSON))
      : (sample as ReportJSON)
    const number = stored?.number ?? 1
    const localDate = stored?.localDate ?? localDateString(new Date(), settings.timezone)
    const rendered = await renderReportEmail({
      report: reportJson,
      number,
      localDate,
      timezone: settings.timezone,
      reportId: stored?.id ?? "sample",
    })
    const preview = {
      id: stored?.id ?? "sample",
      number,
      localDate,
      headline: reportJson.headline,
      json: reportJson,
      html: rendered.html,
      text: rendered.text,
      emailStatus: stored?.emailStatus ?? "NOT_SENT",
      resendId: stored?.resendId ?? null,
      sentAt: stored?.sentAt ?? null,
      createdAt: stored?.createdAt ?? new Date(),
    } as typeof reports.$inferSelect
    const result = await sendPreparedEmail(preview)
    return Response.json({ ok: true, id: result.id })
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "send failed" },
      { status: 500 },
    )
  }
}
