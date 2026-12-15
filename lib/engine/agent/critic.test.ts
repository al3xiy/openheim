import { beforeEach, describe, expect, it, vi } from "vitest"
import type { StageEvent } from "../stages/context"
import type { RunCursor } from "../types"
import { createFunnel } from "../funnel"
import type { ReportJSON } from "@/lib/report/schema"

const state = vi.hoisted(() => ({
  report: null as unknown,
  updates: [] as Record<string, unknown>[],
}))

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: "report-1", json: state.report }],
        }),
      }),
    }),
    update: () => ({
      set: (patch: Record<string, unknown>) => ({
        where: async () => {
          state.updates.push(patch)
          return []
        },
      }),
    }),
  }),
}))
vi.mock("@/lib/llm/available", () => ({ haveGroq: () => false }))

import { criticStage } from "./critic"

function smallReport(): ReportJSON {
  return {
    headline: "Thin edition",
    deck: "Too little today.",
    lead: {
      title: "Only story",
      dek: "One story.",
      body: ["Only one paragraph."],
      sourceUrls: ["https://example.com/1"],
      sentiment: 0,
    },
    sections: [
      {
        key: "models",
        title: "Models",
        items: [
          {
            title: "Only item",
            summary: "Short summary.",
            whyItMatters: "Short",
            sentiment: 0,
            hype: 0,
            importance: 3,
            kind: "RELEASE",
            source: "example.com",
            url: "https://example.com/1",
          },
        ],
      },
    ],
    keyTakeaways: [],
    sentimentBoard: [],
    realityCheck: "Too short.",
    objectives: { short: [], long: [] },
    today: [],
    recommendations: [],
    buildThis: [],
    researchNext: [],
    techRadar: [],
  }
}

function makeCtx(cursorOverrides: Partial<RunCursor> = {}) {
  const events: StageEvent[] = []
  const cursor: RunCursor = {
    stage: "CRITIC",
    stagesDone: ["AGENT", "EXTRACT", "SCORE", "ANALYZE", "SYNTHESIZE"],
    funnel: createFunnel(),
    reportId: "report-1",
    ...cursorOverrides,
  }
  const ctx = {
    run: {
      id: "run-1",
      mode: "DAILY",
      seedQuery: null,
      startedAt: new Date(),
      reportId: "report-1",
    },
    settings: {
      timezone: "Africa/Nairobi",
      profileContext: { bio: "test", stack: [], goals: [], location: "Nairobi" },
      modelChain: { fast: ["stub"], smart: ["stub"], fallback: [] },
    },
    topics: [{ name: "AI model releases", weight: 5, queries: [] }],
    entities: [],
    feeds: [],
    cursor,
    metrics: { queries: 0, sitesFound: 0, failures: 0, empties: 0, llmCalls: 0, tokens: 0 },
    deadline: Date.now() + 60_000,
    emit: async (event: StageEvent) => {
      events.push(event)
    },
    persist: async () => {},
    timeLeft: () => 60_000,
  }
  return { ctx, events, cursor }
}

beforeEach(() => {
  state.report = smallReport()
  state.updates = []
})

describe("critic pass", () => {
  it("turns gaps into a reflection re-entry into the agent loop", async () => {
    const { ctx, events, cursor } = makeCtx()
    const done = await criticStage(ctx as never)
    expect(done).toBe(true)
    expect(cursor.reflectionRounds).toBe(1)
    expect(cursor.nextStageOverride).toBe("AGENT")
    expect(cursor.agentDone).toBe(false)
    expect(cursor.agentGaps?.length).toBeGreaterThan(0)
    expect(events.some((event) => event.kind === "CRITIC_VERDICT" && event.level === "WARN")).toBe(true)
    expect(events.some((event) => event.kind === "REFLECTION_START")).toBe(true)
    expect(cursor.stagesDone).not.toContain("AGENT")
  })

  it("ships with an honest coverage note after two reflection rounds", async () => {
    const { ctx, cursor } = makeCtx({ reflectionRounds: 2 })
    const done = await criticStage(ctx as never)
    expect(done).toBe(true)
    expect(cursor.nextStageOverride).toBeUndefined()
    expect(state.updates).toHaveLength(1)
    const updated = state.updates[0]?.json as ReportJSON
    expect(updated.coverageNote).toContain("Coverage note")
    expect(updated.coverageNote).toContain("2 reflection rounds")
  })
})
