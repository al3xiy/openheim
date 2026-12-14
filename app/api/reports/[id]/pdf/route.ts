import { eq } from "drizzle-orm"

import { getDb } from "@/db"
import { reports, settings } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { localParts } from "@/lib/time"
import { normalizeStoredReport } from "@/lib/report/normalize"
import { renderReportPdf } from "@/lib/pdf/report-pdf"
import { appUrl } from "@/lib/env"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 300

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  let report: typeof reports.$inferSelect | null = null
  let timezone = "Africa/Nairobi"
  try {
    const db = getDb()
    const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1)
    report = rows[0] ?? null
    const settingsRows = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
    timezone = settingsRows[0]?.timezone ?? (await getSettings()).timezone
  } catch {
    report = null
  }
  if (!report) return new Response("Report not found", { status: 404 })

  const reportJson = normalizeStoredReport(report.json)
  if (!reportJson) return new Response("Report cannot be rendered", { status: 422 })

  const dateLabel = localParts(new Date(`${report.localDate}T12:00:00Z`), timezone).human
  const reportUrl = `${appUrl()}/reports/${report.id}`
  const pdfUrl = `${appUrl()}/api/reports/${report.id}/pdf`
  try {
    const pdf = await renderReportPdf({
      report: reportJson,
      number: report.number,
      dateLabel,
      reportUrl,
      pdfUrl,
    })
    const bytes = new Uint8Array(pdf)
    return new Response(bytes.buffer as ArrayBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="openheim-${report.localDate}-${report.number}.pdf"`,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    })
  } catch (error) {
    return new Response(
      `PDF render failed: ${error instanceof Error ? error.message : "unknown error"}`,
      { status: 500 },
    )
  }
}
