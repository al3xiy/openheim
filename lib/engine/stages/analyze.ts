import { getDb } from "@/db"
import { findings as findingsTable } from "@/db/schema"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { analystUser, editorSystem } from "@/lib/llm/prompts"
import { analystOutputSchema } from "@/lib/llm/schemas"
import {
  ANALYST_BATCH_SIZE,
  ANALYZE_LIMIT,
  DEEP_READ_EXCERPT_CHARS,
  DEEP_READ_TOP,
  MAX_LLM_CALLS_PER_RUN,
  MAX_LLM_TOKENS_PER_RUN,
} from "../constants"
import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import type { RunCursor } from "../types"
import { isRunCancelled } from "../cancelled"
import type { StageFn } from "./context"

export type AnalystPayload = {
  index: number
  title: string
  source: string
  excerpt: string
  topic: string
}

/** Each article must carry its own absolute index, not the batch start. */
export function buildAnalystPayload(
  batch: { title: string; source: string; excerpt?: string | null; topic?: string }[],
  batchStart: number,
  excerptChars = 700,
): AnalystPayload[] {
  return batch.map((candidate, offset) => {
    const index = batchStart + offset
    const limit = index < DEEP_READ_TOP ? Math.max(excerptChars, DEEP_READ_EXCERPT_CHARS) : excerptChars
    return {
      index,
      title: candidate.title,
      source: candidate.source,
      excerpt: (candidate.excerpt ?? "").slice(0, limit),
      topic: candidate.topic ?? "General",
    }
  })
}

/**
 * Resolve a model-reported index to a position inside the current batch.
 * Tolerates models that return absolute indexes, 0-based batch indexes, or
 * duplicate indexes; duplicate answers fall back to their output order.
 */
export function resolveFindingPosition(
  findingIndex: number,
  batchStart: number,
  batchLength: number,
  used: Set<number>,
  occurrence: number,
): number | null {
  const inBatch = (value: number) => value >= 0 && value < batchLength
  const candidates = [findingIndex - batchStart, findingIndex, occurrence]
  for (const candidate of candidates) {
    if (inBatch(candidate) && !used.has(candidate)) return candidate
  }
  return null
}

export const analyzeStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  cursor.funnel ??= createFunnel()
  const freshShortlist = cursor.shortlist ?? []
  const shortlist = freshShortlist.slice(0, ANALYZE_LIMIT)
  if (freshShortlist.length > shortlist.length) {
    discardFunnel(cursor.funnel, "quota_skipped", freshShortlist.length - shortlist.length)
  }
  cursor.shortlist = shortlist
  cursor.findings ??= 0
  let index = cursor.analyzeIndex ?? 0
  const discards: Record<string, number> = {}

  if (index === 0 && !cursor.analyzeIndex) {
    cursor.findings = 0
  }

  if (!haveGroq()) {
    await ctx.emit({
      kind: "FINDING_FAIL",
      level: "FAIL",
      message: "analysis offline · GROQ_API_KEY is not configured",
    })
    await ctx.persist(cursor)
    return true
  }

  while (index < shortlist.length && ctx.timeLeft() > 0) {
    if (await isRunCancelled(ctx.run.id)) {
      cursor.cancelled = true
      await ctx.persist(cursor)
      return true
    }
    if (
      (cursor.llmCalls ?? 0) >= MAX_LLM_CALLS_PER_RUN ||
      ctx.metrics.tokens >= MAX_LLM_TOKENS_PER_RUN
    ) {
      const remaining = shortlist.length - index
      if (remaining > 0) {
        discards.quota_skipped = (discards.quota_skipped ?? 0) + remaining
        discardFunnel(cursor.funnel, "quota_skipped", remaining)
      }
      index = shortlist.length
      cursor.analyzeIndex = index
      await ctx.emit({
        kind: "RATE_LIMITED",
        level: "WARN",
        message: "run LLM budget reached · stopping optional analysis",
      })
      break
    }
    const batch = shortlist.slice(index, index + ANALYST_BATCH_SIZE)
    const payload = buildAnalystPayload(batch, index)
    const result = await chatJSON({
      role: "fast",
      chain: ctx.settings.modelChain,
      system: editorSystem(ctx.settings.profileContext),
      user: analystUser({
        articles: payload,
        profile: ctx.settings.profileContext,
      }),
      schema: analystOutputSchema,
      maxTokens: 2400,
      temperature: 0.2,
      onEvent: async (event) => {
        if (event.kind === "LLM_CALL") cursor.llmCalls = (cursor.llmCalls ?? 0) + 1
        await ctx.emit(event)
      },
    })

    if (!result) {
      await ctx.emit({
        kind: "FINDING_FAIL",
        level: "WARN",
        message: `analyse batch ${index / ANALYST_BATCH_SIZE + 1} failed · skipping`,
      })
      index += batch.length
      cursor.analyzeIndex = index
      await ctx.persist(cursor)
      continue
    }

    const db = getDb()
    const used = new Set<number>()
    for (const candidate of batch) {
      bumpFunnel(cursor.funnel, "analysed", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    }
    for (const [occurrence, finding] of result.data.findings.entries()) {
      const position = resolveFindingPosition(
        Math.floor(finding.index),
        index,
        batch.length,
        used,
        occurrence,
      )
      if (position === null) continue
      used.add(position)
      const candidate = batch[position]
      if (!candidate) continue
      const articleId = cursor.articleIds?.[candidate.url]
      if (!articleId) continue
      try {
        await db.insert(findingsTable).values({
          runId: ctx.run.id,
          articleId,
          topic: finding.topic.slice(0, 120),
          entities: finding.entities.slice(0, 12),
          summary: finding.summary.slice(0, 700),
          whyItMatters: finding.whyItMatters.slice(0, 500),
          kenyaAngle: finding.kenyaAngle?.slice(0, 400) ?? null,
          globalOverlap: finding.globalOverlap?.slice(0, 400) ?? null,
          sentiment: finding.sentiment,
          hype: finding.hype,
          importance: finding.importance,
          confidence: finding.confidence,
          kind: finding.kind,
        })
        cursor.findings = (cursor.findings ?? 0) + 1
        bumpFunnel(cursor.funnel, "findings", {
          source: candidate.adapter ?? candidate.source,
          topic: candidate.topic ?? finding.topic,
        })
        await ctx.emit({
          kind: "FINDING",
          level: "SUCCESS",
          message: finding.summary.slice(0, 160),
          meta: {
            title: candidate.title,
            summary: finding.summary,
            whyItMatters: finding.whyItMatters,
            kenyaAngle: finding.kenyaAngle,
            globalOverlap: finding.globalOverlap,
            sentiment: finding.sentiment,
            hype: finding.hype,
            importance: finding.importance,
            kind: finding.kind,
            url: candidate.url,
            source: candidate.source,
          },
        })
      } catch {
        // Skip a finding row that fails to persist.
      }
    }
    index += batch.length
    cursor.analyzeIndex = index
    await ctx.persist(cursor)
  }

  if (Object.keys(discards).length) {
    await ctx.emit({
      kind: "DISCARDED",
      level: "INFO",
      message: `discarded during analysis · ${Object.entries(discards).map(([reason, count]) => `${reason} ${count}`).join(" · ")}`,
      meta: { stage: "ANALYZE", reasons: discards },
    })
  }

  if (index >= shortlist.length) {
    if ((cursor.findings ?? 0) === 0) {
      await ctx.emit({
        kind: "RUN_FAIL",
        level: "FAIL",
        message: "no findings today · run stopped before writing",
      })
      cursor.failure = "no findings"
    } else {
      cursor.thin = (cursor.findings ?? 0) < 18
      await ctx.emit({
        kind: "STAGE_DONE",
        level: "SUCCESS",
        message: `analysis done · ${cursor.findings} findings${cursor.thin ? " · below target" : ""}`,
      })
    }
    await ctx.persist(cursor)
    return true
  }
  cursor.analyzeIndex = index
  return false
}
