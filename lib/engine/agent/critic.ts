import { eq } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { reports } from "@/db/schema"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { editorSystem } from "@/lib/llm/prompts"
import type { ReportJSON } from "@/lib/report/schema"
import { computeCoverage } from "./coverage"
import { createFunnel } from "../funnel"
import {
  MAX_LLM_CALLS_PER_RUN,
  MAX_LLM_TOKENS_PER_RUN,
  MIN_SECTIONS,
  REPORT_MIN_ITEMS,
} from "../constants"
import type { StageFn } from "../stages/context"

const criticSchema = z.object({
  pass: z.boolean(),
  verdict: z.string(),
  gaps: z.array(z.string()).default([]),
})

function criticPrompt(input: {
  mode: string
  seedQuery: string | null
  report: ReportJSON
  coverageTable: string
  deterministicGaps: string[]
}): string {
  const itemCount = input.report.sections.reduce((sum, section) => sum + section.items.length, 0)
  const condensed = {
    headline: input.report.headline,
    lead: {
      title: input.report.lead.title,
      bodyParagraphs: input.report.lead.body.length,
      sourceUrls: input.report.lead.sourceUrls.length,
    },
    sections: input.report.sections.map((section) => ({
      key: section.key,
      items: section.items.map((item) => ({
        title: item.title,
        summary: item.summary,
        url: item.url,
        importance: item.importance,
        kenyaAngle: item.kenyaAngle,
        globalOverlap: item.globalOverlap,
      })),
    })),
    itemCount,
    realityCheck: input.report.realityCheck,
    researchNext: input.report.researchNext.map((entry) => entry.question),
    today: input.report.today.map((entry) => entry.title),
    coverageNote: input.report.coverageNote,
  }
  return `You are the strict critic for Openheim's ${input.mode === "DIVE" ? "deep-dive dossier" : "daily edition"}.
Check the draft against this rubric:
${input.mode === "DIVE"
  ? `- dossier covers background, current state, key sources, open questions, and what Alex should do
- every key source is linked
- at least 5 sources/stories and at least 2 open questions and 2 concrete actions`
  : `- every claim is sourced (URLs present), at least ${REPORT_MIN_ITEMS} items across at least ${MIN_SECTIONS} sections
- each weighted topic is covered; Kenya/global angles present where genuine
- lead is 3 paragraphs and is NOT repeated in sections; no repeated stories
- reality check is specific, and coverageNote is honest when thin`}
Rules: only judge the draft; do not rewrite it. Return JSON:
{"pass":true|false,"verdict":"one sentence","gaps":["specific gap to fix"]}
If deterministic gaps are listed, the draft fails.

${input.mode === "DIVE" ? `Question: ${input.seedQuery ?? ""}` : ""}
${input.deterministicGaps.length ? `DETERMINISTIC GAPS: ${JSON.stringify(input.deterministicGaps)}` : "DETERMINISTIC GAPS: none"}
COVERAGE:
${input.coverageTable}
<draft>
${JSON.stringify(condensed)}
</draft>`
}

export const criticStage: StageFn = async (ctx) => {
  const db = getDb()
  const cursor = ctx.cursor
  cursor.funnel ??= createFunnel()
  if (!cursor.reportId) {
    cursor.failure = "report missing"
    return true
  }
  const rows = await db.select().from(reports).where(eq(reports.id, cursor.reportId)).limit(1)
  const reportRow = rows[0]
  if (!reportRow) {
    cursor.failure = "report missing"
    return true
  }
  const report = reportRow.json as ReportJSON
  const items = report.sections.flatMap((section) => section.items)
  cursor.reportItemCount = items.length
  cursor.reportSectionCount = report.sections.length
  const coverage = computeCoverage({
    cursor,
    topics: ctx.topics,
    run: ctx.run,
    settings: ctx.settings,
    tokens: ctx.metrics.tokens,
    phase: "critic",
  })

  const deterministicGaps: string[] = []
  if (ctx.run.mode === "DIVE") {
    if (report.lead.body.filter(Boolean).length < 1) deterministicGaps.push("dossier background missing")
    if (items.length + (report.lead.title ? 1 : 0) < 5) deterministicGaps.push("fewer than 5 sources/stories in dossier")
    if (report.researchNext.length < 2) deterministicGaps.push("fewer than 2 open questions")
    if (report.today.length < 2) deterministicGaps.push("fewer than 2 concrete actions for Alex")
    if (!report.realityCheck || report.realityCheck.trim().length < 40) deterministicGaps.push("reality check missing or too short")
  } else {
    if (items.length < REPORT_MIN_ITEMS) {
      deterministicGaps.push(`report items ${items.length}/${REPORT_MIN_ITEMS}`)
    }
    if (report.sections.length < MIN_SECTIONS) {
      deterministicGaps.push(`report sections ${report.sections.length}/${MIN_SECTIONS}`)
    }
    if (report.lead.body.filter(Boolean).length < 3) deterministicGaps.push("lead story is shorter than 3 paragraphs")
    for (const row of coverage.topics) {
      if (!row.ok) deterministicGaps.push(`topic "${row.topic}" has no finding`)
    }
    if (items.length > 0) {
      const kenyaCount = items.filter(
        (item) =>
          item.kenyaAngle &&
          item.kenyaAngle.trim().length > 8 &&
          !/no direct kenya/i.test(item.kenyaAngle),
      ).length
      if (kenyaCount / items.length < 0.4) {
        deterministicGaps.push(`kenya angle on only ${Math.round((kenyaCount / items.length) * 100)}% of items (need >=40%)`)
      }
      if (items.some((item) => !item.url)) deterministicGaps.push("an item has no source URL")
    }
    if (!report.realityCheck || report.realityCheck.trim().length < 60) {
      deterministicGaps.push("reality check missing or too short")
    }
  }
  if (coverage.windowHours > 48) deterministicGaps.push("edition used items older than 48h")
  if (cursor.thin && !report.coverageNote) deterministicGaps.push("thin edition is missing a coverage note")

  let llmVerdict: z.infer<typeof criticSchema> | null = null
  if (
    haveGroq() &&
    (cursor.llmCalls ?? 0) < MAX_LLM_CALLS_PER_RUN &&
    ctx.metrics.tokens < MAX_LLM_TOKENS_PER_RUN
  ) {
    const result = await chatJSON({
      role: "smart",
      chain: ctx.settings.modelChain,
      system: editorSystem(ctx.settings.profileContext),
      user: criticPrompt({
        mode: ctx.run.mode,
        seedQuery: ctx.run.seedQuery,
        report,
        coverageTable: coverage.table,
        deterministicGaps,
      }),
      schema: criticSchema,
      maxTokens: 700,
      temperature: 0.1,
      onEvent: async (event) => {
        if (event.kind === "LLM_CALL") cursor.llmCalls = (cursor.llmCalls ?? 0) + 1
        await ctx.emit(event)
      },
    })
    if (result) llmVerdict = result.data
  }

  const gaps = [...new Set([...deterministicGaps, ...(llmVerdict?.gaps ?? [])])].slice(0, 12)
  const pass = gaps.length === 0 && (llmVerdict ? llmVerdict.pass : true)
  const verdict = llmVerdict?.verdict ?? (pass ? "Rubric checks passed." : `Rubric failed: ${deterministicGaps.join("; ")}`)
  cursor.criticVerdict = verdict
  await ctx.emit({
    kind: "CRITIC_VERDICT",
    level: pass ? "SUCCESS" : "WARN",
    message: `${pass ? "pass" : "fail"} · ${verdict.slice(0, 220)}`,
    meta: { pass, gaps, round: cursor.reflectionRounds ?? 0 },
  })

  if (pass) {
    await ctx.persist(cursor)
    return true
  }

  const rounds = cursor.reflectionRounds ?? 0
  if (rounds >= 2) {
    const note = `Coverage note: shipped after 2 reflection rounds with remaining gaps: ${gaps.join("; ")}.`
    const updated: ReportJSON = {
      ...report,
      coverageNote: report.coverageNote ? `${report.coverageNote} ${note}` : note,
    }
    await db.update(reports).set({ json: updated }).where(eq(reports.id, reportRow.id))
    await ctx.emit({
      kind: "CRITIC_VERDICT",
      level: "FAIL",
      message: `shipping with honest coverage note after 2 reflection rounds · ${gaps.length} gap(s)`,
      meta: { pass: false, gaps, final: true },
    })
    await ctx.persist(cursor)
    return true
  }

  cursor.reflectionRounds = rounds + 1
  cursor.agentGaps = gaps
  cursor.agentDone = false
  cursor.agentErrorCount = 0
  cursor.stagesDone = (cursor.stagesDone ?? []).filter(
    (stage) => !["AGENT", "EXTRACT", "SCORE", "ANALYZE", "SYNTHESIZE", "CRITIC"].includes(stage),
  )
  cursor.agentMessages ??= []
  cursor.agentMessages.push({
    role: "user",
    content: `CRITIC GAPS (reflection round ${cursor.reflectionRounds}/2): ${gaps.join("; ")}. Use tools to close these gaps, save candidates, then finish_research.`,
  })
  cursor.nextStageOverride = "AGENT"
  await ctx.emit({
    kind: "REFLECTION_START",
    level: "WARN",
    message: `reflection ${cursor.reflectionRounds}/2 · gaps: ${gaps.slice(0, 4).join("; ")}`,
    meta: { round: cursor.reflectionRounds, gaps },
  })
  await ctx.persist(cursor)
  return true
}
