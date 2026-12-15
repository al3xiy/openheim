import { desc, eq } from "drizzle-orm"
import { getDb } from "@/db"
import { actionItems, articles, findings as findingsTable, reports, runs } from "@/db/schema"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { editorSystem, synthesisUser } from "@/lib/llm/prompts"
import { type ReportJSON } from "@/lib/report/schema"
import { normalizeReportDraft } from "@/lib/report/normalize"
import { z } from "zod"
import { fallbackReport } from "@/lib/report/fallback"
import { quoteForDate } from "@/lib/report/quotes"
import { getCoveredContent, isFresh } from "@/lib/report/freshness"
import { getProgressSnapshot } from "@/lib/progress-data"
import { toReportProgress } from "@/lib/progress"
import { localDateString } from "@/lib/time"
import { MAX_LLM_CALLS_PER_RUN, THIN_REPORT_THRESHOLD } from "../constants"
import { bumpFunnel, createFunnel } from "../funnel"
import type { RunCursor } from "../types"
import type { StageFn } from "./context"

type FindingRow = {
  topic: string
  summary: string
  whyItMatters: string
  sentiment: number
  hype: number
  importance: number
  kind: string
  title: string
  url: string
  source: string
  publishedAt: Date | null
  index: number
}

async function loadFindings(runId: string): Promise<FindingRow[]> {
  const db = getDb()
  const rows = await db
    .select({
      topic: findingsTable.topic,
      summary: findingsTable.summary,
      whyItMatters: findingsTable.whyItMatters,
      sentiment: findingsTable.sentiment,
      hype: findingsTable.hype,
      importance: findingsTable.importance,
      kind: findingsTable.kind,
      title: articles.title,
      url: articles.url,
      source: articles.source,
      publishedAt: articles.publishedAt,
    })
    .from(findingsTable)
    .innerJoin(articles, eq(articles.id, findingsTable.articleId))
    .where(eq(findingsTable.runId, runId))
    .orderBy(desc(findingsTable.importance))
  return rows.map((row, index) => ({ ...row, index }))
}

function trimReport(report: ReportJSON, maxItems: number): ReportJSON {
  const sections = report.sections.slice()
  let budget = maxItems
  const trimmed = sections
    .map((section) => {
      const items = section.items.slice(0, Math.max(0, budget))
      budget -= items.length
      return { ...section, items }
    })
    .filter((section) => section.items.length > 0)
  return {
    ...report,
    sections: trimmed,
    lead: {
      ...report.lead,
      body: report.lead.body.slice(0, 2),
      sourceUrls: report.lead.sourceUrls.slice(0, 5),
    },
    today: report.today.slice(0, 5),
    recommendations: report.recommendations.slice(0, 4),
    buildThis: report.buildThis.slice(0, 3),
    researchNext: report.researchNext.slice(0, 4),
    techRadar: report.techRadar.slice(0, 8),
  }
}

export const synthesizeStage: StageFn = async (ctx) => {
  const db = getDb()
  const cursor: RunCursor = ctx.cursor
  const loaded = await loadFindings(ctx.run.id)
  let findings = loaded
  try {
    const covered = await getCoveredContent(cursor.reportId ?? ctx.run.reportId)
    findings = loaded.filter((finding) => isFresh(finding, covered))
    if (loaded.length - findings.length > 0) {
      await ctx.emit({
        kind: "DEDUPED",
        level: "INFO",
        message: `${loaded.length - findings.length} findings skipped · already covered in a previous edition`,
      })
    }
  } catch {
    // Freshness is best-effort; continue with the findings.
  }
  const localDate = localDateString(new Date(), ctx.settings.timezone)
  cursor.findings = findings.length
  cursor.thin = findings.length < THIN_REPORT_THRESHOLD

  const history = await db
    .select({ headline: reports.headline })
    .from(reports)
    .orderBy(desc(reports.createdAt))
    .limit(7)
  const openActions = await db
    .select({ title: actionItems.title })
    .from(actionItems)
    .where(eq(actionItems.status, "SUGGESTED"))
    .limit(12)

  let report: ReportJSON | null = null
  if (haveGroq() && (cursor.llmCalls ?? 0) < MAX_LLM_CALLS_PER_RUN) {
    const result = await chatJSON({
      role: "smart",
      chain: ctx.settings.modelChain,
      system: editorSystem(ctx.settings.profileContext),
      user: synthesisUser({
        findings: findings.map((finding) => ({
          index: finding.index,
          title: finding.title,
          source: finding.source,
          url: finding.url,
          summary: finding.summary,
          whyItMatters: finding.whyItMatters,
          sentiment: finding.sentiment,
          hype: finding.hype,
          importance: finding.importance,
          kind: finding.kind,
          topic: finding.topic,
        })),
        historyHeadlines: history.map((row) => row.headline),
        openActions: openActions.map((row) => row.title),
        profile: ctx.settings.profileContext,
        localDate,
        thin: Boolean(cursor.thin),
        coverageNote: cursor.coverage?.join(" "),
      }),
      schema: z.looseObject({}),
      maxTokens: 5500,
      temperature: 0.2,
      onEvent: async (event) => {
        if (event.kind === "LLM_CALL") cursor.llmCalls = (cursor.llmCalls ?? 0) + 1
        await ctx.emit(event)
      },
    })
    if (result) report = normalizeReportDraft(result.data)
    if (result && !report) {
      await ctx.emit({
        kind: "VALIDATION_REPAIR",
        level: "WARN",
        message: "edition draft could not be normalised · using the deterministic edition",
      })
    }
  }

  if (!report) {
    report = fallbackReport({
      findings: findings.map((finding) => ({
        title: finding.title,
        url: finding.url,
        source: finding.source,
        topic: finding.topic,
        summary: finding.summary,
        whyItMatters: finding.whyItMatters,
        sentiment: finding.sentiment,
        hype: finding.hype,
        importance: finding.importance,
        kind: finding.kind as ReportJSON["sections"][number]["items"][number]["kind"],
        publishedAt: finding.publishedAt?.toISOString() ?? null,
      })),
      localDate,
      coverage: cursor.coverage,
    })
  }

  const trimmed = trimReport(report, 12 + 1)
  const keyTakeaways =
    trimmed.keyTakeaways.length > 0
      ? trimmed.keyTakeaways.slice(0, 5)
      : trimmed.sections
          .flatMap((section) => section.items)
          .slice(0, 3)
          .map((item) => item.whyItMatters || item.summary)
          .filter(Boolean)

  let progress = undefined
  try {
    progress = toReportProgress(await getProgressSnapshot())
  } catch {
    // Progress is a bonus; never fail an edition because the desk data is unavailable.
  }

  const finalReport: ReportJSON = {
    ...trimmed,
    keyTakeaways,
    quote: quoteForDate(localDate),
    progress,
  }
  cursor.funnel ??= createFunnel()
  for (const section of finalReport.sections) {
    for (const item of section.items) {
      bumpFunnel(cursor.funnel, "items", {
        source: item.source,
        topic: section.key,
      })
    }
  }
  const [inserted] = await db
    .insert(reports)
    .values({
      localDate,
      headline: finalReport.headline.slice(0, 300),
      json: finalReport,
      html: "",
      text: "",
    })
    .returning({ id: reports.id, number: reports.number })

  await db.update(runs).set({ reportId: inserted.id }).where(eq(runs.id, ctx.run.id))
  cursor.reportId = inserted.id
  cursor.reportDraft = { number: inserted.number, localDate }
  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `edition written · issue ${inserted.number}${cursor.thin ? " · thin report" : ""}`,
  })
  await ctx.persist(cursor)
  return true
}
