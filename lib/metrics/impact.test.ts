import { describe, expect, it } from "vitest"
import { computeImpactScore, weeklyImpact } from "./impact"

describe("computeImpactScore", () => {
  it("weights completion, skill gain and shipped work", () => {
    expect(computeImpactScore({ actionCompletionRate: 1, skillGainNorm: 1, shippedNorm: 1 })).toBe(100)
    expect(computeImpactScore({ actionCompletionRate: 0, skillGainNorm: 0, shippedNorm: 0 })).toBe(0)
  })

  it("never goes negative when skills are downgraded", () => {
    expect(computeImpactScore({ actionCompletionRate: -1, skillGainNorm: -1, shippedNorm: 0 })).toBe(0)
  })
})

describe("weeklyImpact", () => {
  it("clamps a negative skill delta instead of producing a negative score", () => {
    const weeks = weeklyImpact({
      weeks: 1,
      now: new Date("2026-12-13T12:00:00Z"),
      actions: [],
      skillRatings: [
        { level: 4, at: new Date("2026-12-01T00:00:00Z"), skillId: "s1" },
        { level: 2, at: new Date("2026-12-10T00:00:00Z"), skillId: "s1" },
      ],
      achievements: [],
    })
    expect(weeks[0]?.impact).toBeGreaterThanOrEqual(0)
  })
})
