import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"
import { renderReportEmail } from "./render"

describe("report email render", () => {
  it("keeps the newspaper layout while adding colour, logo and PDF link", async () => {
    const rendered = await renderReportEmail({
      report: sample as ReportJSON,
      number: 10,
      localDate: "2026-12-14",
      timezone: "Africa/Nairobi",
      reportId: "sample-report",
    })
    expect(rendered.html).toContain("OPENHEIM")
    expect(rendered.html).toContain("android-chrome-512x512.png")
    expect(rendered.html).toContain("#2563eb")
    expect(rendered.html).toContain("/api/reports/sample-report/pdf")
    expect(rendered.html).toContain("Lead story")
    expect(rendered.html).toContain("Do today")
    expect(rendered.text).toContain("Download this edition as PDF")
  })
})
