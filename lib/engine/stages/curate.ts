import { eq, inArray } from "drizzle-orm"
import { getDb } from "@/db"
import { actionItems, reports } from "@/db/schema"
import { titleSimilarity } from "@/lib/extract/normalize"
import type { ReportJSON } from "@/lib/report/schema"
import type { RunCursor } from "../types"
import type { StageFn } from "./context"

type NewItem = {
  type: "ACTION" | "RECOMMENDATION" | "RESEARCH" | "TECH" | "PROJECT"
  title: string
  detail: string
  horizon: "TODAY" | "WEEK" | "MONTH" | "QUARTER" | "YEAR"
  ring?: "ADOPT" | "TRIAL" | "ASSESS" | "HOLD" | null
  impact?: number
  effort?: number
  sourceUrls?: string[]
}

export const curateStage: StageFn = async (ctx) => {
  const db = getDb()
  const cursor: RunCursor = ctx.cursor
  if (!cursor.reportId) {
    await ctx.emit({ kind: "RUN_FAIL", level: "FAIL", message: "curate · report missing" })
    cursor.failure = "report missing"
    return true
  }
  const rows = await db
    .select({ json: reports.json })
    .from(reports)
    .where(eq(reports.id, cursor.reportId))
    .limit(1)
  const report = rows[0]?.json as ReportJSON | undefined
  if (!report) {
    cursor.failure = "report missing"
    return true
  }

  const items: NewItem[] = []
  for (const action of report.today) {
    items.push({
      type: "ACTION",
      title: action.title,
      detail: action.detail,
      horizon: "TODAY",
      impact: 4,
      effort: 2,
      sourceUrls: action.sourceUrls,
    })
  }
  for (const recommendation of report.recommendations) {
    items.push({
      type: "RECOMMENDATION",
      title: recommendation.title,
      detail: recommendation.detail,
      horizon: recommendation.horizon,
      impact: 3,
      effort: 3,
      sourceUrls: [],
    })
  }
  for (const research of report.researchNext) {
    items.push({
      type: "RESEARCH",
      title: research.question,
      detail: research.why,
      horizon: "WEEK",
      impact: 3,
      effort: 2,
      sourceUrls: [],
    })
  }
  for (const build of report.buildThis) {
    items.push({
      type: "PROJECT",
      title: build.name,
      detail: [
        build.pitch,
        `Customer: ${build.customer}.`,
        build.kenyanNiche ? `Kenyan niche: ${build.kenyanNiche}.` : "",
        build.globalPotential ? `Global potential: ${build.globalPotential}.` : "",
        `First step: ${build.firstStep}`,
      ]
        .filter(Boolean)
        .join(" "),
      horizon: "MONTH",
      impact: 4,
      effort: build.effort,
      sourceUrls: [],
    })
  }
  for (const tech of report.techRadar) {
    items.push({
      type: "TECH",
      title: tech.name,
      detail: tech.why,
      horizon: "QUARTER",
      ring: tech.ring,
      impact: 3,
      effort: 2,
      sourceUrls: [],
    })
  }

  const existing = await db
    .select({ title: actionItems.title })
    .from(actionItems)
    .where(inArray(actionItems.status, ["SUGGESTED", "ACCEPTED", "IN_PROGRESS"]))
  const knownTitles = existing.map((row) => row.title)

  let filed = 0
  let skipped = 0
  for (const item of items) {
    const duplicate = knownTitles.some((title) => titleSimilarity(title, item.title) > 0.82)
    if (duplicate) {
      skipped += 1
      continue
    }
    knownTitles.push(item.title)
    try {
      await db.insert(actionItems).values({
        reportId: cursor.reportId,
        type: item.type,
        title: item.title.slice(0, 300),
        detail: item.detail.slice(0, 2000),
        horizon: item.horizon,
        ring: item.ring ?? null,
        impact: item.impact ?? 3,
        effort: item.effort ?? 3,
        sourceUrls: item.sourceUrls ?? [],
        status: "SUGGESTED",
      })
      filed += 1
    } catch {
      skipped += 1
    }
  }

  if (ctx.run.mode === "DIVE" && cursor.researchItemId) {
    const keySources = [
      ...report.lead.sourceUrls.map((url) => ({ title: report.lead.title, url })),
      ...report.sections.flatMap((section) =>
        section.items.map((item) => ({ title: item.title, url: item.url, source: item.source })),
      ),
    ].slice(0, 12)
    const dossier = {
      question: ctx.run.seedQuery ?? undefined,
      headline: report.headline,
      background: report.lead.body.join("\n\n"),
      currentState: report.sections
        .flatMap((section) => section.items)
        .slice(0, 6)
        .map((item) => `${item.title}: ${item.summary}`)
        .join("\n"),
      keySources,
      openQuestions: report.researchNext.map((entry) => entry.question),
      whatAlexShouldDo: report.today.map((entry) => `${entry.title} — ${entry.detail}`),
      generatedAt: new Date().toISOString(),
    }
    await db
      .update(actionItems)
      .set({ dossier })
      .where(eq(actionItems.id, cursor.researchItemId))
    await ctx.emit({
      kind: "STAGE_DONE",
      level: "SUCCESS",
      message: `dossier stored on research-queue item · ${keySources.length} key sources`,
    })
  }

  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `filed ${filed} items${skipped ? ` · ${skipped} duplicates skipped` : ""}`,
  })
  await ctx.persist(cursor)
  return true
}
