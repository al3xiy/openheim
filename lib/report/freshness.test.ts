import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import {
  chooseRecencyWindow,
  classifyFreshness,
  collectCoveredContent,
  coveredFromReports,
  isFresh,
} from "./freshness"

describe("report freshness", () => {
  const covered = coveredFromReports([{ json: sample }])

  it("collects URLs and titles from an edition", () => {
    const content = collectCoveredContent(sample)
    expect(content.urls.some((url) => url.includes("github.com/vllm-project/vllm"))).toBe(true)
    expect(content.titles.some((title) => title.includes("vLLM"))).toBe(true)
  })

  it("rejects a previously used URL", () => {
    expect(
      isFresh(
        { url: "https://github.com/vllm-project/vllm", title: "Anything" },
        covered,
      ),
    ).toBe(false)
  })

  it("rejects a near-identical headline even on a new URL", () => {
    expect(
      isFresh(
        {
          url: "https://example.com/a-new-url",
          title: "vLLM adds a faster quantized path",
        },
        covered,
      ),
    ).toBe(false)
  })

  it("accepts genuinely new material", () => {
    expect(
      isFresh(
        {
          url: "https://example.com/brand-new-story",
          title: "Nairobi transit payments pilot expands to three counties",
        },
        covered,
      ),
    ).toBe(true)
  })
})

describe("material updates and tiered windows", () => {
  const now = new Date("2026-12-15T12:00:00Z")

  it("allows a same-URL repeat when the summary has a concrete new development", () => {
    const covered = coveredFromReports([
      {
        json: {
          lead: {
            title: "Model X v1 ships",
            sourceUrls: ["https://example.com/model-x"],
            body: ["The first release adds quantized inference support for consumer GPUs on a single card."],
          },
          sections: [],
        },
      },
    ])
    expect(
      classifyFreshness(
        {
          url: "https://example.com/model-x",
          title: "Model X v1 ships",
          excerpt:
            "Model X v2.1 now publishes a 128k context window and cuts memory use by 37% after a new kernel patch landed.",
        },
        covered,
      ),
    ).toEqual({ fresh: true })
  })

  it("drops a generic release title repeat without a new development", () => {
    const covered = coveredFromReports([
      {
        json: {
          lead: {
            title: "Release v0.2.1",
            sourceUrls: ["https://github.com/acme/tool/releases/tag/v0.2.1"],
            body: ["A tiny bug fix release."],
          },
          sections: [],
        },
      },
    ])
    expect(
      classifyFreshness(
        { url: "https://github.com/acme/tool/releases/tag/v0.2.2", title: "Release v0.2.2", excerpt: "Another fix." },
        covered,
      ),
    ).toEqual({ fresh: true })
  })

  it("widens from 36h to 48h only when the 36h set is below target", () => {
    const candidates = Array.from({ length: 59 }, (_, i) => ({
      url: `https://example.com/fresh-${i}`,
      title: `Fresh story number ${i} about agents`,
      publishedAt: new Date(now.getTime() - 20 * 3_600_000).toISOString(),
    }))
    candidates.push({
      url: "https://example.com/wider-1",
      title: "Wider window story about inference",
      publishedAt: new Date(now.getTime() - 44 * 3_600_000).toISOString(),
    })
    const empty = { urls: new Set<string>(), titles: [], entries: [] }
    const narrow = classifyFreshness(candidates[59], empty, { maxAgeHours: 36, now })
    expect(narrow).toEqual({ fresh: false, reason: "too_old" })
    const chosen = chooseRecencyWindow(candidates, empty, { now, minCandidates: 60 })
    expect(chosen.widened).toBe(true)
    expect(chosen.windowHours).toBe(48)
    expect(chosen.filtered.fresh).toHaveLength(60)
  })

  it("never widens beyond 48h", () => {
    const candidates = [
      {
        url: "https://example.com/edge",
        title: "Story at forty four hours",
        publishedAt: new Date(now.getTime() - 44 * 3_600_000).toISOString(),
      },
      {
        url: "https://example.com/old",
        title: "Old story about GPUs",
        publishedAt: new Date(now.getTime() - 70 * 3_600_000).toISOString(),
      },
    ]
    const chosen = chooseRecencyWindow(candidates, { urls: new Set(), titles: [], entries: [] }, {
      now,
      minCandidates: 60,
    })
    expect(chosen.windowHours).toBe(48)
    expect(chosen.filtered.fresh).toHaveLength(1)
    expect(chosen.filtered.discards.too_old).toBe(1)
  })
})
