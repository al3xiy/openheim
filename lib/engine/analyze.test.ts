import { describe, expect, it } from "vitest"
import { buildAnalystPayload, resolveFindingPosition } from "./stages/analyze"

const batch = [
  { title: "Article zero", source: "example.com", excerpt: "zero", topic: "Models" },
  { title: "Article one", source: "example.com", excerpt: "one", topic: "Models" },
  { title: "Article two", source: "example.com", excerpt: "two", topic: "Models" },
  { title: "Article three", source: "example.com", excerpt: "three", topic: "Models" },
]

describe("buildAnalystPayload", () => {
  it("gives every article its own absolute index", () => {
    const first = buildAnalystPayload(batch, 0)
    expect(first.map((entry) => entry.index)).toEqual([0, 1, 2, 3])

    const second = buildAnalystPayload(batch, 4)
    expect(second.map((entry) => entry.index)).toEqual([4, 5, 6, 7])
  })
})

describe("resolveFindingPosition", () => {
  it("accepts absolute indexes", () => {
    expect(resolveFindingPosition(6, 4, 4, new Set(), 2)).toBe(2)
  })

  it("accepts 0-based batch indexes", () => {
    expect(resolveFindingPosition(2, 4, 4, new Set(), 1)).toBe(2)
  })

  it("never assigns two findings to the same article", () => {
    const used = new Set<number>()
    const first = resolveFindingPosition(4, 4, 4, used, 0)
    used.add(first!)
    const second = resolveFindingPosition(4, 4, 4, used, 1)
    expect(first).toBe(0)
    expect(second).toBe(1)
  })

  it("returns null when there is no sensible mapping", () => {
    const used = new Set([0, 1, 2, 3])
    expect(resolveFindingPosition(99, 4, 4, used, 9)).toBeNull()
  })
})
