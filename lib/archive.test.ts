import { describe, expect, it } from "vitest"
import { ARCHIVE_RUN_STATUSES, hasKenyaAngle, pickCanonicalPerDay, type ArchiveReportRow } from "./archive"

describe("hasKenyaAngle", () => {
  it("rejects the analyst's literal no-angle phrases in every casing/punctuation", () => {
    for (const value of [
      null,
      undefined,
      "",
      "   ",
      "No direct Kenyan angle",
      "No direct Kenyan angle.",
      "no direct Kenyan angle",
      "No direct Kenyan angle; requires macOS and high-end GPU.",
      "No direct Kenyan angle, but essential for local automation.",
      "No direct Kenya angle",
      "N/A",
      "none",
    ]) {
      expect(hasKenyaAngle(value)).toBe(false)
    }
  })

  it("accepts genuine angles, including ones that mention a missing integration", () => {
    for (const value of [
      "Enables self-hosted, long-running agents that can run on local servers, reducing cloud costs.",
      "Potential to build voice-controlled automation for SMEs, but no direct M-Pesa integration yet.",
      "Directly impacts Kenyan AI developers and businesses.",
    ]) {
      expect(hasKenyaAngle(value)).toBe(true)
    }
  })
})

describe("ARCHIVE_RUN_STATUSES", () => {
  it("excludes cancelled/failed test runs but keeps delivered and prepared editions", () => {
    expect(ARCHIVE_RUN_STATUSES).toEqual(["SENT", "READY", "SENDING"])
    expect(ARCHIVE_RUN_STATUSES).not.toContain("CANCELLED")
    expect(ARCHIVE_RUN_STATUSES).not.toContain("FAILED")
  })
})

function reportRow(overrides: Partial<ArchiveReportRow>): ArchiveReportRow {
  return {
    id: Math.random().toString(36).slice(2),
    number: 1,
    localDate: "2026-12-15",
    headline: "Headline",
    json: {},
    emailStatus: "NOT_SENT",
    createdAt: new Date("2026-12-15T06:00:00Z"),
    runStatus: "READY",
    ...overrides,
  }
}

describe("pickCanonicalPerDay", () => {
  it("keeps one edition per day: sent beats ready, latest wins ties", () => {
    const rows = [
      reportRow({ id: "ready-late", number: 17, emailStatus: "NOT_SENT", runStatus: "READY", createdAt: new Date("2026-12-15T09:30:00Z") }),
      reportRow({ id: "sent-early", number: 9, emailStatus: "SENT", runStatus: "SENT", createdAt: new Date("2026-12-15T04:46:00Z") }),
      reportRow({ id: "sent-late", number: 11, emailStatus: "SENT", runStatus: "SENT", createdAt: new Date("2026-12-15T06:30:00Z") }),
      reportRow({ id: "next-day", number: 19, localDate: "2026-12-16", emailStatus: "SENT", runStatus: "SENT", createdAt: new Date("2026-12-16T10:24:00Z") }),
    ]
    const canonical = pickCanonicalPerDay(rows)
    expect(canonical.map((r) => r.id)).toEqual(["next-day", "sent-late"])
  })
})
