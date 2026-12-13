import { describe, expect, it } from "vitest"
import { normalizeUrl, titleSimilarity } from "@/lib/extract/normalize"
import { recencyWeight, scoreAndRank } from "./scoring"
import type { Candidate } from "./types"

const now = new Date("2026-12-13T12:00:00.000Z")

function candidate(overrides: Partial<Candidate>): Candidate {
  return {
    url: "https://example.com/a",
    title: "Example story about AI",
    source: "example.com",
    publishedAt: now.toISOString(),
    via: "feed",
    ...overrides,
  }
}

describe("normalizeUrl", () => {
  it("strips tracking parameters, hashes and trailing slashes", () => {
    expect(normalizeUrl("https://www.Example.com/post/?utm_source=x&utm_medium=y&id=3#top")).toBe(
      "https://example.com/post?id=3",
    )
  })
})

describe("titleSimilarity", () => {
  it("scores near-identical titles high and unrelated titles low", () => {
    expect(titleSimilarity("vLLM ships new release", "vLLM ships a new release")).toBeGreaterThan(
      0.7,
    )
    expect(titleSimilarity("GPU prices fall", "Open weights model released")).toBeLessThan(0.2)
  })
})

describe("recencyWeight", () => {
  it("prefers fresh stories and penalises old ones", () => {
    expect(recencyWeight("2026-12-13T11:00:00.000Z", now)).toBeGreaterThan(
      recencyWeight("2026-12-10T11:00:00.000Z", now),
    )
    expect(recencyWeight(null, now)).toBeLessThan(1)
  })
})

describe("scoreAndRank", () => {
  it("dedupes by url and near-identical title, keeping the fresher story", () => {
    const ranked = scoreAndRank(
      [
        candidate({ url: "https://a.com/1", title: "Qwen releases new open weights model" }),
        candidate({ url: "https://a.com/1", title: "Duplicate url" }),
        candidate({
          url: "https://b.com/2",
          title: "Qwen releases a new open weights model",
          publishedAt: "2026-12-01T00:00:00.000Z",
        }),
        candidate({ url: "https://c.com/3", title: "Unrelated GPU pricing story", source: "x.com", publishedAt: null }),
      ],
      { now },
    )
    expect(ranked).toHaveLength(2)
    expect(ranked[0].url).toBe("https://a.com/1")
  })

  it("respects the limit", () => {
    const subjects = [
      "GPU pricing",
      "Qwen weights",
      "vLLM serving",
      "agent tools",
      "fine tuning",
      "open models",
      "inference speed",
      "Kubernetes AI",
      "voice models",
      "dev tooling",
    ]
    const many = Array.from({ length: 10 }, (_, i) =>
      candidate({ url: `https://x.com/${i}`, title: `Story number ${i} about ${subjects[i]}` }),
    )
    expect(scoreAndRank(many, { now, limit: 3 })).toHaveLength(3)
  })
})
