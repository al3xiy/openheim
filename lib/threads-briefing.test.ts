import { describe, expect, it } from "vitest"

import { buildThreads, computeInsights } from "./threads"
import { buildBriefingPrompt, briefingSchema } from "./threads-briefing"
import type { ArchiveFinding } from "./archive"

function finding(overrides: Partial<ArchiveFinding>): ArchiveFinding {
  return {
    id: "x",
    date: "2026-12-15",
    topic: "Agentic AI",
    entities: ["OpenAI"],
    summary: "OpenAI ships agents",
    whyItMatters: "matters",
    kenyaAngle: null,
    kind: "RELEASE",
    importance: 4,
    sentiment: 0.5,
    hype: 0.4,
    articleTitle: "A",
    source: "openai.com",
    url: "https://example.com",
    ...overrides,
  }
}

describe("threads briefing", () => {
  it("builds a bounded prompt purely from aggregates and validates the schema", () => {
    const findings = [
      finding({ date: "2026-12-10" }),
      finding({ date: "2026-12-15", summary: "OpenAI raises API limits", kenyaAngle: "SMEs can automate support" }),
    ]
    const prompt = buildBriefingPrompt({
      ...buildThreads(findings),
      insights: computeInsights(findings),
    })
    expect(prompt).toContain("OpenAI raises API limits")
    expect(prompt).toContain("COMPANY / PEOPLE THREADS")
    expect(prompt.length).toBeLessThan(6000)

    expect(
      briefingSchema.safeParse({
        whereAiIsHeading: "Agents consolidate.",
        decisionMakers: "OpenAI expands access.",
        marketNiches: "Kenyan SME automation.",
        watchNext: ["OpenAI pricing"],
      }).success,
    ).toBe(true)
    expect(briefingSchema.safeParse({ whereAiIsHeading: "x" }).success).toBe(false)
  })
})
