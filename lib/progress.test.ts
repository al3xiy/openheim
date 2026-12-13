import { describe, expect, it } from "vitest"
import { buildMilestones, computeProgress, computeStreak, climbRange, nextCamp } from "./progress"
import { quoteForDate } from "./report/quotes"

const now = new Date("2026-12-13T12:00:00Z")

function input(overrides: Partial<Parameters<typeof computeProgress>[0]> = {}) {
  return {
    actions: [
      { status: "DONE", title: "Ship a thing", completedAt: new Date("2026-12-13T09:00:00Z") },
      { status: "SUGGESTED", title: "Still open" },
    ],
    goals: [
      { title: "Paying products", current: 2, target: 3, progressHistory: [{ at: "2026-12-12T00:00:00Z", current: 2 }] },
    ],
    skills: [
      { id: "s1", name: "Next.js" },
      { id: "s2", name: "Python" },
    ],
    skillRatings: [
      { skillId: "s1", level: 1, at: new Date("2026-11-01T00:00:00Z") },
      { skillId: "s1", level: 3, at: new Date("2026-12-10T00:00:00Z") },
      { skillId: "s2", level: 2, at: new Date("2026-12-01T00:00:00Z") },
    ],
    achievements: [{ title: "First customer", category: "REVENUE", at: new Date("2026-12-09T00:00:00Z") }],
    dailyDates: ["2026-12-13", "2026-12-12"],
    tickDates: ["2026-12-13", "2026-12-12"],
    now,
    ...overrides,
  }
}

describe("computeProgress", () => {
  it("turns work into XP, altitude and level", () => {
    const snapshot = computeProgress(input())
    expect(snapshot.actionsDone).toBe(1)
    expect(snapshot.actionsOpen).toBe(1)
    expect(snapshot.goalsAdvanced).toBe(1)
    expect(snapshot.skillsImproved).toBe(1)
    expect(snapshot.streakDays).toBe(2)
    expect(snapshot.xp).toBeGreaterThan(0)
    expect(snapshot.level).toBeGreaterThanOrEqual(1)
    expect(snapshot.altitude).toBeGreaterThan(120)
    expect(snapshot.skillLevels[0]).toEqual({ name: "Next.js", level: 3 })
  })

  it("is deterministic and survives empty data", () => {
    const empty = computeProgress({
      actions: [],
      goals: [],
      skills: [],
      skillRatings: [],
      achievements: [],
      dailyDates: [],
      tickDates: [],
      now,
    })
    expect(empty.altitude).toBe(120)
    expect(empty.level).toBe(1)
    expect(empty.streakDays).toBe(0)
  })
})

describe("computeStreak", () => {
  it("does not break before today's tick lands", () => {
    const active = new Set(["2026-12-12", "2026-12-11"])
    expect(computeStreak(active, now)).toBe(2)
  })
})

describe("climb ranges", () => {
  it("names the altitude bands and camps", () => {
    expect(climbRange(200).name).toBe("Nairobi foothills")
    expect(climbRange(9_000).name).toBe("Beyond maps")
    expect(nextCamp(1).level).toBe(2)
    expect(nextCamp(100).name).toBe("Uncharted")
  })
})

describe("buildMilestones", () => {
  it("collects completed actions, goals, skills and ticks", () => {
    const milestones = buildMilestones(input())
    expect(milestones.some((entry) => entry.kind === "ACTION")).toBe(true)
    expect(milestones.some((entry) => entry.kind === "GOAL")).toBe(true)
    expect(milestones.some((entry) => entry.kind === "SKILL")).toBe(true)
    expect(milestones.some((entry) => entry.kind === "TICK")).toBe(true)
  })
})

describe("quoteForDate", () => {
  it("is stable for a date and cycles through quotes", () => {
    expect(quoteForDate("2026-12-13")).toEqual(quoteForDate("2026-12-13"))
    expect(quoteForDate("2026-12-13").author.length).toBeGreaterThan(0)
  })
})
