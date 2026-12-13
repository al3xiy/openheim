import { getDb } from "@/db"
import { findings as findingsTable } from "@/db/schema"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { analystUser, editorSystem } from "@/lib/llm/prompts"
import { analystOutputSchema } from "@/lib/llm/schemas"
import { ANALYST_BATCH_SIZE, ANALYZE_LIMIT, MAX_LLM_CALLS_PER_RUN } from "../constants"
import type { RunCursor } from "../types"
import { isRunCancelled } from "../cancelled"
import type { StageFn } from "./context"

export const analyzeStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  const shortlist = (cursor.shortlist ?? []).slice(0, ANALYZE_LIMIT)
  cursor.findings ??= 0
  let index = cursor.analyzeIndex ?? 0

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
    if ((cursor.llmCalls ?? 0) >= MAX_LLM_CALLS_PER_RUN) {
      await ctx.emit({
        kind: "RATE_LIMITED",
        level: "WARN",
        message: "run LLM budget reached · stopping optional analysis",
      })
      break
    }
    const batch = shortlist.slice(index, index + ANALYST_BATCH_SIZE)
    const payload = batch.map((candidate, offset) => ({
      index,
      title: candidate.title,
      source: candidate.source,
      excerpt: candidate.excerpt ?? "",
      topic: candidate.topic,
      offset,
    }))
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
    for (const finding of result.data.findings) {
      const relative = finding.index >= index ? finding.index - index : finding.index
      const position = Math.max(0, Math.min(Math.floor(relative), batch.length - 1))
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
          summary: finding.summary.slice(0, 420),
          whyItMatters: finding.whyItMatters.slice(0, 320),
          sentiment: finding.sentiment,
          hype: finding.hype,
          importance: finding.importance,
          confidence: finding.confidence,
          kind: finding.kind,
        })
        cursor.findings = (cursor.findings ?? 0) + 1
        await ctx.emit({
          kind: "FINDING",
          level: "SUCCESS",
          message: finding.summary.slice(0, 160),
          meta: {
            title: candidate.title,
            summary: finding.summary,
            whyItMatters: finding.whyItMatters,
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

  if (index >= shortlist.length) {
    if ((cursor.findings ?? 0) === 0) {
      await ctx.emit({
        kind: "RUN_FAIL",
        level: "FAIL",
        message: "no findings today · run stopped before writing",
      })
      cursor.failure = "no findings"
    } else {
      cursor.thin = (cursor.findings ?? 0) < 8
      await ctx.emit({
        kind: "STAGE_DONE",
        level: "SUCCESS",
        message: `analysis done · ${cursor.findings} findings${cursor.thin ? " · thin edition" : ""}`,
      })
    }
    await ctx.persist(cursor)
    return true
  }
  cursor.analyzeIndex = index
  return false
}
