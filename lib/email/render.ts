import { createElement } from "react"
import { render } from "@react-email/render"
import { ReportEmail } from "@/emails/Report"
import { appUrl } from "@/lib/env"
import { localParts } from "@/lib/time"
import type { ReportJSON } from "@/lib/report/schema"
import { reportToText } from "./text"

export function reportDateLabel(localDate: string, timezone: string): string {
  return localParts(new Date(`${localDate}T12:00:00Z`), timezone).human
}

export async function renderReportEmail(input: {
  report: ReportJSON
  number: number
  localDate: string
  timezone: string
  reportId: string
}): Promise<{ html: string; text: string; dateLabel: string }> {
  const dateLabel = reportDateLabel(input.localDate, input.timezone)
  const reportUrl = `${appUrl()}/reports/${input.reportId}`
  const html = await render(
    createElement(ReportEmail, {
      report: input.report,
      number: input.number,
      dateLabel,
      reportUrl,
    }),
  )
  const text = reportToText({ report: input.report, number: input.number, dateLabel, reportUrl })
  return { html, text, dateLabel }
}
