import { desc, eq } from "drizzle-orm"
import { getDb } from "@/db"
import { actionItems, articles, findings as findingsTable, reports, runs } from "@/db/schema"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { editorSystem, leadWriterUser, synthesisUser } from "@/lib/llm/prompts"
import { type ReportJSON } from "@/lib/report/schema"
import { normalizeReportDraft } from "@/lib/report/normalize"
import { z } from "zod"
import { fallbackReport } from "@/lib/report/fallback"
import { quoteForDate } from "@/lib/report/quotes"
import { classifyFreshness, getCoveredContent } from "@/lib/report/freshness"
import { validateReportUrls } from "@/lib/report/validate"
import { ensureReportCoverage } from "@/lib/report/backfill"
import { normalizeUrl } from "@/lib/extract/normalize"
import { getProgressSnapshot } from "@/lib/progress-data"
import { toReportProgress } from "@/lib/progress"
import { localDateString } from "@/lib/time"
import {
  MAX_LLM_CALLS_PER_RUN,
  MAX_LLM_TOKENS_PER_RUN,
  MAX_WINDOW_HOURS,
  REPORT_MAX_ITEMS,
  THIN_REPORT_THRESHOLD,
} from "../constants"
import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import type { RunCursor } from "../types"
import type { StageFn } from "./context"

type FindingRow = {
  topic: string
  summary: string
  whyItMatters: string
  kenyaAngle: string | null
  globalOverlap: string | null
  sentiment: number
  hype: number
  importance: number
  confidence: number
  kind: string
  title: string
  url: string
  source: string
  excerpt: string
  publishedAt: Date | null
  index: number
}

function windowLabelFor(publishedAt: Date | null, now = new Date()): "today" | "past_48h" {
  if (!publishedAt) return "past_48h"
  const hours = Math.max(0, (now.getTime() - publishedAt.getTime()) / 3_600_000)
  return hours <= 24 ? "today" : "past_48h"
}

async function loadFindings(runId: string): Promise<FindingRow[]> {
  const db = getDb()
  const rows = await db
    .select({
      topic: findingsTable.topic,
      summary: findingsTable.summary,
      whyItMatters: findingsTable.whyItMatters,
      kenyaAngle: findingsTable.kenyaAngle,
      globalOverlap: findingsTable.globalOverlap,
      sentiment: findingsTable.sentiment,
      hype: findingsTable.hype,
      importance: findingsTable.importance,
      confidence: findingsTable.confidence,
      kind: findingsTable.kind,
      title: articles.title,
      url: articles.url,
      source: articles.source,
      excerpt: articles.excerpt,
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
      body: report.lead.body.slice(0, 3),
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
  cursor.funnel ??= createFunnel()
  const loaded = await loadFindings(ctx.run.id)
  let findings = loaded
  try {
    const covered = await getCoveredContent(cursor.reportId ?? ctx.run.reportId, ctx.run.id)
    const kept: FindingRow[] = []
    const staleReasons: Record<string, number> = {}
    for (const finding of loaded) {
      const verdict = classifyFreshness(finding, covered, { maxAgeHours: MAX_WINDOW_HOURS })
      if (verdict.fresh) kept.push(finding)
      else {
        staleReasons[verdict.reason] = (staleReasons[verdict.reason] ?? 0) + 1
        discardFunnel(cursor.funnel, verdict.reason)
      }
    }
    findings = kept
    const totalStale = loaded.length - findings.length
    if (totalStale > 0) {
      await ctx.emit({
        kind: "DISCARDED",
        level: "INFO",
        message: `findings discarded before writing · ${Object.entries(staleReasons).map(([reason, count]) => `${reason} ${count}`).join(" · ")}`,
        meta: { stage: "SYNTHESIZE", reasons: staleReasons },
      })
    }
  } catch {
    // Freshness is best-effort; continue with the findings.
  }
  const localDate = localDateString(new Date(), ctx.settings.timezone)
  cursor.findings = findings.length
  cursor.thin =
    findings.length < THIN_REPORT_THRESHOLD || (cursor.windowHours ?? MAX_WINDOW_HOURS) >= MAX_WINDOW_HOURS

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

  const coverageNotes = [...new Set(cursor.coverage ?? [])]
  if (findings.length < THIN_REPORT_THRESHOLD) {
    coverageNotes.push(`only ${findings.length} findings cleared the 48h bar (target >= ${THIN_REPORT_THRESHOLD}).`)
  }

  let report: ReportJSON | null = null
  if (
    haveGroq() &&
    (cursor.llmCalls ?? 0) < MAX_LLM_CALLS_PER_RUN &&
    ctx.metrics.tokens < MAX_LLM_TOKENS_PER_RUN
  ) {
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
          kenyaAngle: finding.kenyaAngle,
          globalOverlap: finding.globalOverlap,
          sentiment: finding.sentiment,
          hype: finding.hype,
          importance: finding.importance,
          kind: finding.kind,
          topic: finding.topic,
          excerpt: finding.excerpt,
          windowLabel: windowLabelFor(finding.publishedAt),
        })),
        historyHeadlines: history.map((row) => row.headline),
        openActions: openActions.map((row) => row.title),
        profile: ctx.settings.profileContext,
        localDate,
        thin: Boolean(cursor.thin),
        coverageNote: coverageNotes.join(" ") || undefined,
      }),
      schema: z.looseObject({}),
      maxTokens: 3200,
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
        kenyaAngle: finding.kenyaAngle,
        globalOverlap: finding.globalOverlap,
        sentiment: finding.sentiment,
        hype: finding.hype,
        importance: finding.importance,
        kind: finding.kind as ReportJSON["sections"][number]["items"][number]["kind"],
        publishedAt: finding.publishedAt?.toISOString() ?? null,
        windowLabel: windowLabelFor(finding.publishedAt),
        excerpt: finding.excerpt,
      })),
      localDate,
      coverage: coverageNotes,
    })
  }

  // The lead is written from the full fetched article text (up to 6000 chars),
  // not from a 700-char analyst excerpt.
  if (
    report &&
    haveGroq() &&
    (cursor.llmCalls ?? 0) < MAX_LLM_CALLS_PER_RUN &&
    ctx.metrics.tokens < MAX_LLM_TOKENS_PER_RUN
  ) {
    const leadFinding =
      findings.find((finding) =>
        report!.lead.sourceUrls.some((url) => normalizeUrl(url) === normalizeUrl(finding.url)),
      ) ?? findings[0]
    if (leadFinding) {
      const leadSchema = z.object({
        title: z.string(),
        dek: z.string(),
        body: z.array(z.string()).min(1).max(3),
        sourceUrls: z.array(z.string()).min(1),
        sentiment: z.number().min(-1).max(1),
      })
      const leadResult = await chatJSON({
        role: "smart",
        chain: ctx.settings.modelChain,
        system: editorSystem(ctx.settings.profileContext),
        user: leadWriterUser({
          draft: report.lead,
          finding: {
            title: leadFinding.title,
            source: leadFinding.source,
            url: leadFinding.url,
            summary: leadFinding.summary,
            whyItMatters: leadFinding.whyItMatters,
            kenyaAngle: leadFinding.kenyaAngle,
            globalOverlap: leadFinding.globalOverlap,
            excerpt: leadFinding.excerpt,
          },
          profile: ctx.settings.profileContext,
        }),
        schema: leadSchema,
        maxTokens: 1200,
        temperature: 0.2,
        onEvent: async (event) => {
          if (event.kind === "LLM_CALL") cursor.llmCalls = (cursor.llmCalls ?? 0) + 1
          await ctx.emit(event)
        },
      })
      if (leadResult) {
        report = {
          ...report,
          lead: {
            ...report.lead,
            title: leadResult.data.title,
            dek: leadResult.data.dek,
            body: leadResult.data.body,
            sourceUrls: leadResult.data.sourceUrls.filter(
              (url) => normalizeUrl(url) === normalizeUrl(leadFinding.url),
            ),
            sentiment: leadResult.data.sentiment,
          },
        }
        if (report.lead.sourceUrls.length === 0) report.lead.sourceUrls = [leadFinding.url]
      }
    }
  }

  const trimmedBase = trimReport(report, REPORT_MAX_ITEMS)
  const trimmed = ensureReportCoverage(trimmedBase, findings.map((finding) => ({
    title: finding.title,
    url: finding.url,
    source: finding.source,
    topic: finding.topic,
    summary: finding.summary,
    whyItMatters: finding.whyItMatters,
    kenyaAngle: finding.kenyaAngle,
    globalOverlap: finding.globalOverlap,
    sentiment: finding.sentiment,
    hype: finding.hype,
    importance: finding.importance,
    kind: finding.kind as ReportJSON["sections"][number]["items"][number]["kind"],
    publishedAt: finding.publishedAt?.toISOString() ?? null,
    windowLabel: windowLabelFor(finding.publishedAt),
  })))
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

  const drafted: ReportJSON = {
    ...trimmed,
    keyTakeaways,
    quote: quoteForDate(localDate),
    progress,
    coverageNote:
      trimmed.coverageNote ||
      (coverageNotes.length ? `Coverage note: ${coverageNotes.join(" ")}` : undefined),
  }

  const validUrls = new Set(findings.map((finding) => normalizeUrl(finding.url)))
  const validated = validateReportUrls(drafted, validUrls)
  if (validated.removedInvalidUrls > 0) {
    discardFunnel(cursor.funnel, "invalid_url", validated.removedInvalidUrls)
    await ctx.emit({
      kind: "VALIDATION_REPAIR",
      level: "WARN",
      message: `stripped ${validated.removedInvalidUrls} report URL(s) not backed by stored articles`,
      meta: { removedInvalidUrls: validated.removedInvalidUrls },
    })
  }
  if (validated.removedLeadDuplicates + validated.removedDuplicates > 0) {
    await ctx.emit({
      kind: "DISCARDED",
      level: "INFO",
      message: `removed ${validated.removedLeadDuplicates} lead duplicate(s) and ${validated.removedDuplicates} repeated story/stories from sections`,
      meta: {
        stage: "SYNTHESIZE",
        reasons: {
          duplicate_lead: validated.removedLeadDuplicates,
          duplicate_story: validated.removedDuplicates,
        },
      },
    })
  }
  const finalReport = validated.report
  finalReport.sections = finalReport.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      windowLabel:
        item.windowLabel ??
        windowLabelFor(item.publishedAt ? new Date(item.publishedAt) : null),
    })),
  }))

  const itemCount = finalReport.sections.reduce((sum, section) => sum + section.items.length, 0)
  // On a critic reflection round the same run updates its draft instead of creating an orphan report.
  const existingReportId = cursor.reportId ?? ctx.run.reportId
  let reportId = existingReportId ?? ""
  let reportNumber = 0
  if (existingReportId) {
    const updated = await db
      .update(reports)
      .set({
        localDate,
        headline: finalReport.headline.slice(0, 300),
        json: finalReport,
        html: "",
        text: "",
      })
      .where(eq(reports.id, existingReportId))
      .returning({ id: reports.id, number: reports.number })
    if (updated[0]) {
      reportId = updated[0].id
      reportNumber = updated[0].number
    }
  }
  if (!reportId) {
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
    reportId = inserted.id
    reportNumber = inserted.number
    await db.update(runs).set({ reportId }).where(eq(runs.id, ctx.run.id))
  }
  cursor.reportId = reportId
  cursor.reportDraft = { number: reportNumber, localDate }
  cursor.reportItemCount = itemCount
  cursor.reportSectionCount = finalReport.sections.length
  // "items in final report" is the current edition, not cumulative across reflection rounds.
  cursor.funnel.totals.items = 0
  for (const slice of Object.values(cursor.funnel.bySource)) slice.items = 0
  for (const slice of Object.values(cursor.funnel.byTopic)) slice.items = 0
  for (const section of finalReport.sections) {
    for (const item of section.items) {
      bumpFunnel(cursor.funnel, "items", {
        source: item.source,
        topic: section.key,
      })
    }
  }
  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `edition written · issue ${reportNumber} · ${itemCount} items across ${finalReport.sections.length} sections${cursor.thin ? " · below target" : ""}`,
  })
  await ctx.persist(cursor)
  return true
}
