import { eq } from "drizzle-orm"
import { getDb } from "@/db"
import { runs, type Run } from "@/db/schema"
import { getDeskData, getSettings } from "@/lib/settings"
import { ADVANCE_BUDGET_MS, STAGES, type StageName } from "./constants"
import { emit } from "./events"
import { acquireLease, releaseLease } from "./lock"
import { maybeSendRun } from "@/lib/email/send"
import { metricsOf, type StageCtx, type StageEvent, type StageFn } from "./stages/context"
import { agentStage } from "./agent/loop"
import { criticStage } from "./agent/critic"
import { analyzeStage } from "./stages/analyze"
import { curateStage } from "./stages/curate"
import { extractStage } from "./stages/extract"
import { renderStage } from "./stages/render"
import { scoreStage } from "./stages/score"
import { synthesizeStage } from "./stages/synthesize"
import type { RunCursor } from "./types"

const STAGE_FNS: Partial<Record<StageName, StageFn>> = {
  AGENT: agentStage,
  EXTRACT: extractStage,
  SCORE: scoreStage,
  ANALYZE: analyzeStage,
  SYNTHESIZE: synthesizeStage,
  CRITIC: criticStage,
  CURATE: curateStage,
  RENDER: renderStage,
}

function normalizeStage(stage: unknown): StageName | null {
  if (stage === "PLAN" || stage === "COLLECT") return "AGENT"
  return typeof stage === "string" && (STAGES as readonly string[]).includes(stage)
    ? (stage as StageName)
    : null
}

function normalizeCursor(raw: Run["cursor"]): RunCursor {
  const cursor = (raw ?? {}) as Partial<RunCursor>
  return {
    stage: normalizeStage(cursor.stage) ?? "AGENT",
    stagesDone: Array.isArray(cursor.stagesDone)
      ? cursor.stagesDone.map((stage) => normalizeStage(stage) ?? stage)
      : [],
    ...cursor,
  } as RunCursor
}

function countEvent(metrics: ReturnType<typeof metricsOf>, event: StageEvent) {
  switch (event.kind) {
    case "SEARCH_START":
      metrics.queries += 1
      break
    case "SEARCH_EMPTY":
    case "FEED_EMPTY":
      metrics.empties += 1
      break
    case "SEARCH_FAIL":
    case "FEED_FAIL":
    case "FINDING_FAIL":
      metrics.failures += 1
      break
    case "LLM_CALL":
      metrics.llmCalls += 1
      metrics.tokens += Number(event.meta?.tokensIn ?? 0) + Number(event.meta?.tokensOut ?? 0)
      break
    default:
      break
  }
}

export type AdvanceOutcome = {
  ok: boolean
  status: string
  skipped?: string
  error?: string
}

async function loadRun(runId: string): Promise<Run | null> {
  const db = getDb()
  const rows = await db.select().from(runs).where(eq(runs.id, runId)).limit(1)
  return rows[0] ?? null
}

async function failRun(runId: string, stage: StageName, error: string): Promise<void> {
  const db = getDb()
  await db
    .update(runs)
    .set({ status: "FAILED", error: error.slice(0, 500), finishedAt: new Date() })
    .where(eq(runs.id, runId))
  await emit(runId, {
    stage,
    kind: "RUN_FAIL",
    level: "FAIL",
    message: error.slice(0, 300),
  })
}

/**
 * Advance a run by one time-budgeted slice. Resumable, lease-protected, and
 * safe to call from the browser, the external ticker or the after() chain.
 */
export async function advance(
  runId: string,
  budgetMs: number = ADVANCE_BUDGET_MS,
): Promise<AdvanceOutcome> {
  const initial = await loadRun(runId)
  if (!initial) return { ok: false, status: "MISSING", skipped: "missing" }

  if (initial.status === "READY" || initial.status === "SENDING") {
    const outcome = await maybeSendRun(runId)
    return { ok: true, status: outcome.result === "sent" ? "SENT" : initial.status }
  }
  if (initial.status !== "QUEUED" && initial.status !== "RUNNING") {
    return { ok: false, status: initial.status, skipped: initial.status }
  }

  if (!(await acquireLease(runId))) {
    return { ok: true, status: initial.status, skipped: "locked" }
  }

  const deadline = Date.now() + budgetMs
  let stage: StageName = "AGENT"
  try {
    let run = await loadRun(runId)
    if (!run) return { ok: false, status: "MISSING", skipped: "missing" }

    if (run.status === "QUEUED") {
      const [updated] = await getDb()
        .update(runs)
        .set({ status: "RUNNING", startedAt: run.startedAt ?? new Date() })
        .where(eq(runs.id, runId))
        .returning()
      run = updated ?? run
    }

    const settings = await getSettings()
    const desk = await getDeskData()
    const cursor = normalizeCursor(run.cursor)
    const metrics = metricsOf(cursor)
    cursor.metrics = metrics
    stage = cursor.stage

    const persist = async (next: RunCursor) => {
      next.metrics = metrics
      cursor.stage = next.stage
      await getDb()
        .update(runs)
        .set({
          cursor: next as unknown as Record<string, unknown>,
          stats: { ...metrics, funnel: next.funnel },
        })
        .where(eq(runs.id, runId))
    }

    const ctx: StageCtx = {
      run,
      settings,
      topics: desk.topics,
      entities: desk.entities.map((entity) => ({ ...entity, handles: entity.handles ?? null })),
      feeds: desk.feeds,
      cursor,
      metrics,
      deadline,
      timeLeft: () => deadline - Date.now(),
      emit: async (event) => {
        countEvent(metrics, event)
        await emit(runId, { stage: cursor.stage, ...event })
      },
      persist,
    }

    if (!cursor.stagesDone.includes(stage)) {
      await emit(runId, {
        stage,
        kind: "STAGE_START",
        level: "INFO",
        message: `stage ${stage.toLowerCase()} started`,
      })
    }

    while (Date.now() < deadline) {
      const fn = STAGE_FNS[stage]
      if (!fn) break
      const done = await fn(ctx)
      if (cursor.cancelled) {
        await persist(cursor)
        return { ok: true, status: "CANCELLED" }
      }
      if (!done) {
        await persist(cursor)
        return { ok: true, status: "RUNNING" }
      }

      if (cursor.failure) {
        await persist(cursor)
        await failRun(runId, stage, cursor.failure)
        return { ok: false, status: "FAILED", error: cursor.failure }
      }

      cursor.stagesDone = [...new Set([...cursor.stagesDone, stage])]
      const override = cursor.nextStageOverride
      if (override) cursor.nextStageOverride = undefined
      const next = override ?? STAGES[STAGES.indexOf(stage) + 1]

      if (stage === "RENDER" || !next || next === "SEND") {
        await persist(cursor)
        const [ready] = await getDb()
          .update(runs)
          .set({
            status: "READY",
            error: null,
            finishedAt: run.sendRequested ? null : new Date(),
          })
          .where(eq(runs.id, runId))
          .returning()
        await emit(runId, {
          stage: "RENDER",
          kind: "STAGE_DONE",
          level: "SUCCESS",
          message: run.sendRequested
            ? "report prepared · send will follow when allowed"
            : "report prepared · research-only run",
        })
        const outcome = await maybeSendRun(runId)
        return {
          ok: true,
          status: outcome.result === "sent" ? "SENT" : ready?.status ?? "READY",
        }
      }

      stage = next
      cursor.stage = next
      await persist(cursor)
      await emit(runId, {
        stage: next,
        kind: "STAGE_START",
        level: "INFO",
        message: `stage ${next.toLowerCase()} started`,
      })
    }

    await persist(cursor)
    return { ok: true, status: "RUNNING" }
  } catch (error) {
    const message = error instanceof Error ? error.message : "advance failed"
    await failRun(runId, stage, message)
    return { ok: false, status: "FAILED", error: message }
  } finally {
    await releaseLease(runId)
  }
}
