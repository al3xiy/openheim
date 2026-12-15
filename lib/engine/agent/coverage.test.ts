import { describe, expect, it } from "vitest"
import { computeCoverage } from "./coverage"
import { MAX_AGENT_STEPS, MAX_SEARCH_CREDITS_PER_RUN } from "../constants"
import type { RunCursor } from "../types"
import { createFunnel } from "../funnel"

describe("coverage calculator", () => {
  const topics = [
    { name: "AI model releases", weight: 5 },
    { name: "Kenya lens", weight: 3 },
    { name: "Minor topic", weight: 2 },
  ]
  const run = { startedAt: new Date("2026-12-15T09:00:00Z") }

  it("reports missing candidate targets per weighted topic", () => {
    const cursor: RunCursor = {
      stage: "AGENT",
      stagesDone: [],
      funnel: createFunnel(),
      allSites: [
        { url: "https://a.com/1", title: "A", source: "a", topic: "AI model releases", via: "search" },
        { url: "https://a.com/2", title: "B", source: "a", topic: "AI model releases", via: "search" },
      ],
    }
    const coverage = computeCoverage({
      cursor,
      topics,
      run,
      settings: { timezone: "Africa/Nairobi" },
      now: new Date("2026-12-15T09:10:00Z"),
    })
    expect(coverage.topics).toHaveLength(2)
    expect(coverage.topics[0]).toMatchObject({ topic: "AI model releases", candidates: 2, target: 4, ok: false })
    expect(coverage.gaps.some((gap) => gap.includes("AI model releases"))).toBe(true)
    expect(coverage.gaps.some((gap) => gap.includes("candidate URLs"))).toBe(true)
  })

  it("reports critic phase gaps for findings, report items and sections", () => {
    const cursor: RunCursor = {
      stage: "CRITIC",
      stagesDone: [],
      funnel: createFunnel(),
      allSites: [],
      analyzedUrls: ["u1"],
      topicFindings: {},
      findings: 3,
      reportItemCount: 4,
      reportSectionCount: 2,
    }
    const coverage = computeCoverage({
      cursor,
      topics,
      run,
      settings: { timezone: "Africa/Nairobi" },
      phase: "critic",
      now: new Date("2026-12-15T09:10:00Z"),
    })
    expect(coverage.gaps.some((gap) => gap.startsWith("findings 3/"))).toBe(true)
    expect(coverage.gaps.some((gap) => gap.startsWith("report items 4/"))).toBe(true)
    expect(coverage.gaps.some((gap) => gap.startsWith("report sections 2/"))).toBe(true)
  })

  it("tracks remaining budgets", () => {
    const cursor: RunCursor = {
      stage: "AGENT",
      stagesDone: [],
      funnel: createFunnel(),
      agentStep: MAX_AGENT_STEPS - 2,
      searchCredits: MAX_SEARCH_CREDITS_PER_RUN - 1,
      llmCalls: 10,
    }
    const coverage = computeCoverage({
      cursor,
      topics: [],
      run,
      settings: { timezone: "Africa/Nairobi" },
      tokens: 1000,
      now: new Date("2026-12-15T09:05:00Z"),
    })
    expect(coverage.budgets.stepsRemaining).toBe(2)
    expect(coverage.budgets.searchesRemaining).toBe(1)
    expect(coverage.budgets.llmCallsRemaining).toBeGreaterThan(0)
  })
})
