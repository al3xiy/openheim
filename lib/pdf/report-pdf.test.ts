import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"
import { renderReportPdf } from "./report-pdf"

describe("report PDF", () => {
  it("renders a valid PDF buffer", async () => {
    const pdf = await renderReportPdf({
      report: sample as ReportJSON,
      number: 9,
      dateLabel: "Monday, December 14, 2026",
      reportUrl: "http://localhost:3000/reports/sample",
      pdfUrl: "http://localhost:3000/api/reports/sample/pdf",
    })
    expect(pdf.length).toBeGreaterThan(1000)
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
  }, 30_000)
})
