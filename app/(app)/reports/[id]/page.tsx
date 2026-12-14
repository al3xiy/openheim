import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"

import { getDb } from "@/db"
import { reportFeedback, reports } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { Button } from "@/components/ui/button"
import { ReportDocument } from "@/components/reports/report-document"

export const dynamic = "force-dynamic"

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const settings = await getSettings()
  let report: typeof reports.$inferSelect | null = null
  let feedback: typeof reportFeedback.$inferSelect | null = null
  try {
    const db = getDb()
    const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1)
    report = rows[0] ?? null
    if (report) {
      const fb = await db
        .select()
        .from(reportFeedback)
        .where(eq(reportFeedback.reportId, id))
        .limit(1)
      feedback = fb[0] ?? null
    }
  } catch {
    report = null
  }
  if (!report) notFound()

  return (
    <div className="w-full">
      <div className="mb-4 flex justify-end">
        <Button asChild variant="outline" size="sm">
          <a href={`/api/reports/${report.id}/pdf`} download>
            Download PDF
          </a>
        </Button>
      </div>
      <ReportDocument
        report={report.json}
        reportId={report.id}
        number={report.number}
        localDate={report.localDate}
        timezone={settings.timezone}
        feedback={
          feedback
            ? { usefulness: feedback.usefulness, actedOn: feedback.actedOn, note: feedback.note }
            : null
        }
      />
    </div>
  )
}
