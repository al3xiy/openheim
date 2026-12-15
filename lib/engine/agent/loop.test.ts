import { beforeEach, describe, expect, it, vi } from "vitest"
import type { StageEvent } from "../stages/context"
import type { RunCursor } from "../types"
import { createFunnel } from "../funnel"
import { hardBudgetReached, agentStage } from "./loop"

const mocks = vi.hoisted(() => ({
  chat: vi.fn(),
  exec: vi.fn(),
  plan: vi.fn(),
  collect: vi.fn(),
}))

vi.mock("@/lib/llm/tools", () => ({ chatWithTools: mocks.chat }))
vi.mock("./tools", () => ({ AGENT_TOOLS: [], executeTool: mocks.exec }))
vi.mock("@/db", () => ({
  getDb: () => {
    throw new Error("no db in unit test")
  },
}))
vi.mock("@/lib/report/freshness", () => ({
  getCoveredContent: async () => ({ urls: new Set(), titles: [], entries: [] }),
}))
vi.mock("../stages/plan", () => ({ planStage: mocks.plan }))
vi.mock("../stages/collect", () => ({ collectStage: mocks.collect }))

function makeCtx(cursorOverrides: Partial<RunCursor> = {}) {
  const events: StageEvent[] = []
  const persisted: RunCursor[] = []
  const cursor: RunCursor = {
    stage: "AGENT",
    stagesDone: [],
    funnel: createFunnel(),
    ...cursorOverrides,
  }
  const run = {
    id: "run-1",
    mode: "DAILY",
    seedQuery: null,
    startedAt: new Date(),
    reportId: null,
    sendRequested: false,
  }
  const settings = {
    timezone: "Africa/Nairobi",
    dailySearchBudget: 60,
    profileContext: { bio: "test", stack: [], goals: [], location: "Nairobi" },
    modelChain: { fast: ["stub"], smart: ["stub"], fallback: [] },
  }
  const ctx = {
    run,
    settings,
    topics: [{ name: "AI model releases", weight: 5, queries: [] }],
    entities: [],
    feeds: [],
    cursor,
    metrics: { queries: 0, sitesFound: 0, failures: 0, empties: 0, llmCalls: 0, tokens: 0 },
    deadline: Date.now() + 60_000,
    emit: async (event: StageEvent) => {
      events.push(event)
    },
    persist: async (next: RunCursor) => {
      persisted.push(JSON.parse(JSON.stringify(next)) as RunCursor)
    },
    timeLeft: () => ctx.deadline - Date.now(),
  }
  return { ctx, events, persisted }
}

beforeEach(() => {
  mocks.chat.mockReset()
  mocks.exec.mockReset()
  mocks.plan.mockReset()
  mocks.collect.mockReset()
})

describe("agent loop resume", () => {
  it("persists message history at a slice boundary and resumes from it", async () => {
    const { ctx, persisted } = makeCtx()
    mocks.chat.mockResolvedValueOnce({
      content: "Searching for fresh models",
      toolCalls: [{ id: "c1", name: "search_web", args: { query: "LLM" } }],
      model: "stub",
    })
    mocks.exec.mockImplementationOnce(async (runtime: { ctx: { deadline: number } }) => {
      runtime.ctx.deadline = 0
      return { result: { ok: true }, summary: "searched" }
    })
    const firstDone = await agentStage(ctx as never)
    expect(firstDone).toBe(false)
    expect(persisted.length).toBeGreaterThan(0)
    expect(persisted.at(-1)?.agentMessages?.some((message) => message.role === "tool")).toBe(true)

    ctx.deadline = Date.now() + 60_000
    mocks.chat.mockResolvedValueOnce({
      content: "Targets met",
      toolCalls: [{ id: "c2", name: "finish_research", args: { reason: "done" } }],
      model: "stub",
    })
    mocks.exec.mockImplementationOnce(async (runtime: { ctx: { cursor: RunCursor } }) => {
      runtime.ctx.cursor.agentDone = true
      return { result: { ok: true }, summary: "finished" }
    })
    const secondDone = await agentStage(ctx as never)
    expect(secondDone).toBe(true)
    expect(ctx.cursor.agentMessages?.length).toBeGreaterThanOrEqual(4)
    expect(ctx.cursor.agentMessages?.some((message) => message.tool_call_id === "c1")).toBe(true)
  })

  it("falls back to deterministic PLAN/COLLECT when tool calling fails twice", async () => {
    const { ctx } = makeCtx()
    mocks.chat.mockResolvedValue(null)
    mocks.plan.mockImplementation(async (inner: { cursor: RunCursor }) => {
      inner.cursor.plan = { queries: [], feeds: [], generatedAt: new Date().toISOString() }
      return true
    })
    mocks.collect.mockImplementation(async (inner: { cursor: RunCursor }) => {
      inner.cursor.sites = [
        { url: "https://example.com/a", title: "A", source: "example.com", via: "feed" },
      ]
      return true
    })
    const done = await agentStage(ctx as never)
    expect(done).toBe(true)
    expect(ctx.cursor.agentFallback).toBe(true)
    expect(mocks.plan).toHaveBeenCalledTimes(1)
    expect(mocks.collect).toHaveBeenCalledTimes(1)
    expect(ctx.cursor.sites).toHaveLength(1)
  })
})

describe("budget enforcement", () => {
  const started = new Date("2026-12-15T09:00:00Z")
  it("stops when step or search budgets are exhausted", () => {
    expect(
      hardBudgetReached({
        cursor: { stage: "AGENT", stagesDone: [], agentStep: 40 },
        tokens: 0,
        runStartedAt: started,
        now: new Date("2026-12-15T09:01:00Z"),
      }),
    ).toBe(true)
    expect(
      hardBudgetReached({
        cursor: { stage: "AGENT", stagesDone: [], searchCredits: 60 },
        tokens: 0,
        runStartedAt: started,
        now: new Date("2026-12-15T09:01:00Z"),
      }),
    ).toBe(true)
  })

  it("stops on wall-clock and token budgets, but not within budget", () => {
    const cursor: RunCursor = { stage: "AGENT", stagesDone: [], agentStep: 2, searchCredits: 2 }
    expect(
      hardBudgetReached({
        cursor,
        tokens: 10,
        runStartedAt: started,
        now: new Date("2026-12-15T09:01:00Z"),
      }),
    ).toBe(false)
    expect(
      hardBudgetReached({
        cursor,
        tokens: 999_999,
        runStartedAt: started,
        now: new Date("2026-12-15T09:01:00Z"),
      }),
    ).toBe(true)
    expect(
      hardBudgetReached({
        cursor,
        tokens: 0,
        runStartedAt: started,
        now: new Date("2026-12-15T09:15:00Z"),
      }),
    ).toBe(true)
  })
})
