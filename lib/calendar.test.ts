import { describe, expect, it } from "vitest"
import { monthBounds, monthGrid, monthLabel, shiftMonth, streakFromDates, toneAt } from "./calendar"

describe("monthGrid", () => {
  it("starts on Monday and covers six weeks", () => {
    const days = monthGrid("2026-12", new Date("2026-12-13T12:00:00Z"), "Africa/Nairobi")
    expect(days).toHaveLength(42)
    expect(days[0]?.date).toBe("2026-11-30")
    expect(days.filter((day) => day.inMonth)).toHaveLength(31)
    expect(days.find((day) => day.date === "2026-12-13")?.isToday).toBe(true)
  })
})

describe("month helpers", () => {
  it("shifts across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01")
    expect(shiftMonth("2026-01", -1)).toBe("2025-12")
    expect(monthLabel("2026-12")).toBe("December 2026")
    expect(monthBounds("2026-02")).toEqual({ start: "2026-02-01", end: "2026-02-28" })
  })
})

describe("streakFromDates", () => {
  it("counts back from today and keeps a live streak when today is open", () => {
    const now = new Date("2026-12-13T12:00:00Z")
    expect(streakFromDates(["2026-12-13", "2026-12-12", "2026-12-11"], now)).toBe(3)
    expect(streakFromDates(["2026-12-12", "2026-12-11"], now)).toBe(2)
    expect(streakFromDates([], now)).toBe(0)
  })
})

describe("toneAt", () => {
  it("cycles through a stable palette", () => {
    expect(toneAt(0)).toBe(toneAt(8))
    expect(toneAt(0).dot).not.toBe(toneAt(1).dot)
  })
})
