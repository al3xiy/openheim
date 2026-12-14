import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import {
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
