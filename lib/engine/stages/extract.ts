import { eq } from "drizzle-orm"
import { getDb } from "@/db"
import { articles } from "@/db/schema"
import {
  getCoveredContent,
  filterFreshness,
  type CoveredContent,
} from "@/lib/report/freshness"
import { extractArticle } from "@/lib/extract/readability"
import { contentHash, stripHtml } from "@/lib/extract/normalize"
import {
  MAX_EXCERPT_CHARS,
  MAX_WINDOW_HOURS,
  MIN_CANDIDATES,
  PRIMARY_WINDOW_HOURS,
} from "../constants"
import { scoreCandidate } from "../scoring"
import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import { isRunCancelled } from "../cancelled"
import type { Candidate, RunCursor } from "../types"
import type { StageFn } from "./context"

const CONCURRENCY = 6

function paywallReason(reason: string): boolean {
  return /status (401|402|403)|paywall|forbidden|subscribe/i.test(reason)
}

async function extractOne(
  ctx: Parameters<StageFn>[0],
  candidate: Candidate,
  cursor: RunCursor,
  discards: Record<string, number>,
) {
  let text = (candidate.excerpt ?? "").trim()
  let title = candidate.title
  let byline = candidate.author ?? null
  const cached = (candidate.rawContent ?? "").trim()

  if (cached.length >= 200) {
    text = cached
    await ctx.emit({
      kind: "FETCH_OK",
      level: "SUCCESS",
      message: `${candidate.source} · search content ${text.length} chars`,
      meta: { url: candidate.url, cached: true },
    })
  } else {
    const extracted = await extractArticle(candidate.url)
    if (extracted.ok) {
      text = extracted.text
      title = extracted.title || title
      byline = extracted.byline || byline
      await ctx.emit({
        kind: "FETCH_OK",
        level: "SUCCESS",
        message: `${candidate.source} · read ${text.length} chars`,
        meta: { url: candidate.url },
      })
    } else {
      const level = extracted.reason === "status 404" ? "EMPTY" : "WARN"
      const reason = paywallReason(extracted.reason) ? "paywall" : "fetch_failed"
      discards[reason] = (discards[reason] ?? 0) + 1
      discardFunnel(cursor.funnel!, reason)
      await ctx.emit({
        kind: "FETCH_FAIL",
        level,
        message: `${candidate.source} · ${extracted.reason}`,
        meta: { url: candidate.url, reason: extracted.reason },
      })
      text = stripHtml(text)
    }
  }

  if (text.length < 120) {
    discards.fetch_failed = (discards.fetch_failed ?? 0) + 1
    discardFunnel(cursor.funnel!, "fetch_failed")
    return
  }

  const scope = { source: candidate.adapter, topic: candidate.topic }
  bumpFunnel(cursor.funnel!, "fetchedOk", scope)

  const excerpt = text.slice(0, MAX_EXCERPT_CHARS)
  const db = getDb()
  try {
    const inserted = await db
      .insert(articles)
      .values({
        url: candidate.url,
        title: title.slice(0, 500),
        source: candidate.source,
        author: byline,
        publishedAt: candidate.publishedAt ? new Date(candidate.publishedAt) : null,
        excerpt,
        contentHash: contentHash(excerpt),
        engagement: candidate.engagement ?? null,
      })
      .onConflictDoNothing({ target: articles.url })
      .returning({ id: articles.id })
    let articleId = inserted[0]?.id
    if (!articleId) {
      const existing = await db
        .select({ id: articles.id })
        .from(articles)
        .where(eq(articles.url, candidate.url))
        .limit(1)
      articleId = existing[0]?.id
    }
    if (articleId) {
      cursor.articleIds![candidate.url] = articleId
      cursor.candidates!.push({ ...candidate, title, excerpt, author: byline } satisfies Candidate)
    }
  } catch {
    // One bad article must never fail extraction.
  }
}

export const extractStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  cursor.articleIds ??= {}
  cursor.candidates ??= []
  cursor.funnel ??= createFunnel()

  if (!cursor.extractIndex && !cursor.filterApplied) {
    const allSites = cursor.allSites ?? cursor.sites ?? []
    cursor.allSites = allSites
    let windowHours = cursor.windowHours ?? PRIMARY_WINDOW_HOURS
    let covered: CoveredContent = { urls: new Set<string>(), titles: [], entries: [] }
    try {
      covered = await getCoveredContent(cursor.reportId ?? ctx.run.reportId, ctx.run.id)
    } catch {
      // Freshness is best-effort; continue without previous editions.
    }
    let filtered = filterFreshness(allSites, covered, { maxAgeHours: windowHours })
    if (filtered.fresh.length < MIN_CANDIDATES && windowHours < MAX_WINDOW_HOURS) {
      const wider = filterFreshness(allSites, covered, { maxAgeHours: MAX_WINDOW_HOURS })
      if (wider.fresh.length > filtered.fresh.length) {
        windowHours = MAX_WINDOW_HOURS
        filtered = wider
        await ctx.emit({
          kind: "COVERAGE_UPDATE",
          level: "WARN",
          message: `widened recency window to ${windowHours}h · ${filtered.fresh.length} fresh candidates`,
          meta: { windowHours, fresh: filtered.fresh.length },
        })
      }
    }
    cursor.windowHours = windowHours
    cursor.funnel.windowHours = windowHours
    cursor.filteredSites = filtered.fresh

    for (const [reason, count] of Object.entries(filtered.discards)) {
      discardFunnel(cursor.funnel, reason, count)
    }
    for (const candidate of filtered.afterRecency) {
      bumpFunnel(cursor.funnel, "afterFreshness", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    }
    for (const candidate of filtered.fresh) {
      bumpFunnel(cursor.funnel, "afterPrevious", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    }
    const discardReasons = Object.fromEntries(
      Object.entries(filtered.discards).filter(([, count]) => count > 0),
    )
    if (Object.keys(discardReasons).length) {
      await ctx.emit({
        kind: "DISCARDED",
        level: "INFO",
        message: `discarded before fetch · ${Object.entries(discardReasons).map(([reason, count]) => `${reason} ${count}`).join(" · ")}`,
        meta: { stage: "EXTRACT_FILTER", reasons: discardReasons, windowHours },
      })
    }

    // Fetching every candidate is wasteful: rank first, read the best.
    const ranked = [...filtered.fresh].sort((a, b) => scoreCandidate(b) - scoreCandidate(a))
    cursor.shortlist = ranked
    const poolSize = Math.max(MIN_CANDIDATES, ctx.settings.maxArticlesPerReport + 30)
    const capped = Math.max(0, ranked.length - poolSize)
    if (capped > 0) discardFunnel(cursor.funnel, "below_score", capped)
    cursor.sites = ranked.slice(0, poolSize)
    cursor.candidates = []
    cursor.articleIds = {}
    cursor.extractIndex = 0
    cursor.filterApplied = true
  }

  const pool = cursor.sites ?? []
  let index = cursor.extractIndex ?? 0
  const discards: Record<string, number> = {}
  let processed = 0

  while (index < pool.length && ctx.timeLeft() > 0) {
    if (await isRunCancelled(ctx.run.id)) {
      cursor.cancelled = true
      await ctx.persist(cursor)
      return true
    }
    const batch = pool.slice(index, index + CONCURRENCY)
    await Promise.all(batch.map((candidate) => extractOne(ctx, candidate, cursor, discards)))
    index += batch.length
    processed += batch.length
    cursor.extractIndex = index
    await ctx.persist(cursor)
  }

  if (Object.keys(discards).length) {
    await ctx.emit({
      kind: "DISCARDED",
      level: "INFO",
      message: `discarded after fetch · ${Object.entries(discards).map(([reason, count]) => `${reason} ${count}`).join(" · ")}`,
      meta: { stage: "EXTRACT", reasons: discards },
    })
  }

  if (index >= pool.length) {
    await ctx.emit({
      kind: "STAGE_DONE",
      level: "SUCCESS",
      message: `extraction done · ${cursor.candidates.length} readable articles`,
    })
    await ctx.persist(cursor)
    return true
  }
  cursor.extractIndex = index
  void processed
  return false
}
