import { describe, expect, it } from "vitest"

import type { ArchiveFinding } from "./archive"
import { buildThreads, computeInsights } from "./threads"

function finding(overrides: Partial<ArchiveFinding>): ArchiveFinding {
  return {
    id: Math.random().toString(36).slice(2),
    date: "2026-12-14",
    topic: "Agentic AI",
    entities: ["OpenAI"],
    summary: "Something happened",
    whyItMatters: "It matters",
    kenyaAngle: null,
    kind: "RELEASE",
    importance: 3,
    sentiment: 0.5,
    hype: 0.4,
    articleTitle: "Article",
    source: "example.com",
    url: "https://example.com/a",
    ...overrides,
  }
}

const findings: ArchiveFinding[] = [
  finding({ date: "2026-12-10", entities: ["OpenAI"], topic: "Agentic AI", summary: "OpenAI ships agent tools" }),
  finding({ date: "2026-12-12", entities: ["openai"], topic: "Agentic AI", summary: "OpenAI courts enterprises" }),
  finding({ date: "2026-12-15", entities: ["OPENAI"], topic: "Agentic AI", summary: "OpenAI raises prices", importance: 5 }),
  finding({ date: "2026-12-15", entities: ["OpenAI"], topic: "Funding", summary: "OpenAI funding round", kind: "FUNDING" }),
  finding({ date: "2026-12-15", entities: ["OneHitWonder"], topic: "Agentic AI", summary: "One-off story" }),
  finding({
    date: "2026-12-15",
    entities: ["Safaricom"],
    topic: "Kenya fintech",
    summary: "Safaricom pilots AI support",
    kenyaAngle: "SMEs could buy AI support per month instead of hiring",
  }),
  finding({
    date: "2026-12-09",
    entities: ["Safaricom"],
    topic: "Kenya fintech",
    summary: "M-PESA developer tools grow",
    kenyaAngle: "Local devs can build on M-PESA rails",
    importance: 4,
  }),
]

describe("buildThreads", () => {
  it("groups case-variant entity mentions into one recurring thread with a timeline", () => {
    const { entities } = buildThreads(findings)
    const openai = entities.find((t) => t.name.toLowerCase() === "openai")
    expect(openai).toBeDefined()
    expect(openai?.findingCount).toBe(4)
    expect(openai?.dayCount).toBe(3)
    expect(openai?.firstDate).toBe("2026-12-10")
    expect(openai?.lastDate).toBe("2026-12-15")
    expect(openai?.timeline.map((e) => e.summary)).toEqual([
      "OpenAI ships agent tools",
      "OpenAI courts enterprises",
      "OpenAI raises prices",
      "OpenAI funding round",
    ])
    expect(openai?.latest.summary).toBe("OpenAI raises prices")
    expect(openai?.perDay).toEqual([
      { date: "2026-12-10", count: 1 },
      { date: "2026-12-12", count: 1 },
      { date: "2026-12-15", count: 2 },
    ])
  })

  it("excludes one-day one-off mentions and builds topic threads separately", () => {
    const { entities, topics } = buildThreads(findings)
    expect(entities.some((t) => t.name === "OneHitWonder")).toBe(false)
    const agentic = topics.find((t) => t.name === "Agentic AI")
    expect(agentic?.kind).toBe("topic")
    expect(agentic?.findingCount).toBe(4) // includes the one-off story's topic
    expect(agentic?.dayCount).toBe(3)
  })

  it("returns no threads for empty input", () => {
    expect(buildThreads([])).toEqual({ entities: [], topics: [] })
    expect(computeInsights([])).toEqual({
      rising: [],
      decisionMakers: [],
      niches: [],
      asOf: null,
      hasBaseline: false,
    })
  })

  it("picks each entity's latest move from its lead-subject story, not a shared incidental mention", () => {
    // Both OpenAI and Anthropic appear in the same Freefall story (importance 3)
    // and in another story where each is the first entity. Neither should end
    // up with the same "latest" just because both were tagged on one article.
    const shared = [
      finding({
        date: "2026-12-15",
        entities: ["OpenAI", "Anthropic", "Google Gemini"],
        topic: "Open-source & open-weights models",
        importance: 3,
        summary: "Freefall works with OpenAI and Anthropic",
      }),
      finding({
        date: "2026-12-15",
        entities: ["OpenAI", "ChatGPT"],
        topic: "AI model releases",
        importance: 5,
        summary: "OpenAI cuts API prices",
      }),
      finding({
        date: "2026-12-15",
        entities: ["Anthropic", "SDK"],
        topic: "Dev tooling",
        importance: 3,
        summary: "Anthropic SDK ships a fix",
      }),
      finding({
        date: "2026-12-14",
        entities: ["OpenAI", "Anthropic"],
        topic: "AI model releases",
        importance: 4,
        summary: "Both labs raise limits",
      }),
    ]
    const { entities } = buildThreads(shared)
    const openai = entities.find((t) => t.name === "OpenAI")
    const anthropic = entities.find((t) => t.name === "Anthropic")
    expect(openai?.latest.summary).toBe("OpenAI cuts API prices")
    expect(anthropic?.latest.summary).toBe("Anthropic SDK ships a fix")
    expect(openai?.latest.summary).not.toBe(anthropic?.latest.summary)
  })

  it("counts a repeated entity in one finding once", () => {
    const dup = [
      finding({ date: "2026-12-14", entities: ["Cassava Technologies", "Cassava Technologies", "AISCA"] }),
      finding({ date: "2026-12-15", entities: ["Cassava Technologies", "AISCA"] }),
    ]
    const { entities } = buildThreads(dup)
    expect(entities.find((t) => t.name === "Cassava Technologies")?.findingCount).toBe(2)
  })
})

describe("computeInsights", () => {
  it("surfaces rising names, recent decision makers and Kenya niches", () => {
    const insights = computeInsights(findings) // asOf 2026-12-15; recent = 12-09..12-15
    expect(insights.asOf).toBe("2026-12-15")
    expect(insights.hasBaseline).toBe(false) // no findings in 12-02..12-08
    expect(insights.rising.some((r) => r.name.toLowerCase() === "openai" && r.recent === 4)).toBe(true)
    expect(insights.decisionMakers[0]?.name.toLowerCase()).toBe("openai")
    expect(insights.decisionMakers[0]?.recentCount).toBe(4)
    expect(insights.niches).toHaveLength(2)
    expect(insights.niches[0].kenyaAngle).toContain("M-PESA")
  })

  it("never treats 'No direct Kenyan angle' variants as niches", () => {
    const noisy = [
      finding({ date: "2026-12-15", kenyaAngle: "No direct Kenyan angle" }),
      finding({ date: "2026-12-15", kenyaAngle: "No direct Kenyan angle." }),
      finding({ date: "2026-12-14", kenyaAngle: "no direct Kenyan angle" }),
      finding({ date: "2026-12-14", kenyaAngle: "No direct Kenyan angle; requires macOS and high-end GPU." }),
      finding({ date: "2026-12-13", kenyaAngle: null }),
      finding({
        date: "2026-12-15",
        kenyaAngle: "Potential to build voice-controlled automation for SMEs, but no direct M-Pesa integration yet.",
      }),
    ]
    const insights = computeInsights(noisy)
    expect(insights.niches).toHaveLength(1)
    expect(insights.niches[0].kenyaAngle).toContain("voice-controlled automation")
    // Timeline events must not carry placeholder no-angle text either.
    const { entities } = buildThreads(noisy)
    for (const thread of entities) {
      for (const event of thread.timeline) {
        if (event.kenyaAngle) expect(event.kenyaAngle).not.toMatch(/no direct kenya/i)
      }
    }
  })

  it("flags a real baseline when the prior week has findings", () => {
    const withPrior = [
      ...findings,
      finding({ date: "2026-12-05", entities: ["Safaricom"], summary: "Prior week story" }),
    ]
    expect(computeInsights(withPrior).hasBaseline).toBe(true)
  })
})
