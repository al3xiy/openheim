import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"
import { reportToText } from "./text"

describe("reportToText", () => {
  it("renders the fixture with masthead, sections, sources and rating links", () => {
    const report = sample as ReportJSON
    const text = reportToText({
      report,
      number: 7,
      dateLabel: "Sunday, December 13, 2026",
      reportUrl: "http://localhost:3000/reports/abc",
    })
    expect(text).toContain("OPENHEIM")
    expect(text).toContain("Issue No. 7")
    expect(text).toContain(report.headline.toUpperCase())
    expect(text).toContain("REALITY CHECK")
    expect(text).toContain("DO TODAY")
    expect(text).toContain("http://localhost:3000/reports/abc")
    expect(text).toContain("/api/reports/abc/rate?score=5")
    expect(text).toContain("Private, single-recipient message from Openheim.")
  })
})
