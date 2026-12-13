import { notFound } from "next/navigation"
import { renderReportEmail } from "@/lib/email/render"
import { getSettings } from "@/lib/settings"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"

export const dynamic = "force-dynamic"

export default async function EmailPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound()
  const settings = await getSettings()
  const rendered = await renderReportEmail({
    report: sample as ReportJSON,
    number: 1,
    localDate: new Date().toISOString().slice(0, 10),
    timezone: settings.timezone,
    reportId: "sample",
  })
  return (
    <main className="min-h-svh bg-muted py-10">
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="label-caps px-4">Email preview · sample fixture</p>
        <div
          className="border border-hairline bg-paper"
          dangerouslySetInnerHTML={{ __html: rendered.html }}
        />
        <details className="px-4">
          <summary className="cursor-pointer text-xs text-ink-3">Plain-text part</summary>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs">{rendered.text}</pre>
        </details>
      </div>
    </main>
  )
}
