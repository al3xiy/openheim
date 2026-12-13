import { eq } from "drizzle-orm"
import { getDb } from "@/db"
import { articles } from "@/db/schema"
import { extractArticle } from "@/lib/extract/readability"
import { contentHash, stripHtml } from "@/lib/extract/normalize"
import { MAX_EXCERPT_CHARS } from "../constants"
import { scoreCandidate } from "../scoring"
import { isRunCancelled } from "../cancelled"
import type { Candidate, RunCursor } from "../types"
import type { StageFn } from "./context"

const CONCURRENCY = 6

async function extractOne(ctx: Parameters<StageFn>[0], candidate: Candidate, cursor: RunCursor) {
  let text = (candidate.excerpt ?? "").trim()
  let title = candidate.title
  let byline = candidate.author ?? null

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
    await ctx.emit({
      kind: "FETCH_FAIL",
      level,
      message: `${candidate.source} · ${extracted.reason}`,
      meta: { url: candidate.url, reason: extracted.reason },
    })
    text = stripHtml(text)
  }

  if (text.length < 120) return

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

  if (!cursor.extractIndex) {
    // Fetching every candidate is wasteful: rank first, read the best.
    const ranked = [...(cursor.sites ?? [])].sort(
      (a, b) => scoreCandidate(b) - scoreCandidate(a),
    )
    cursor.shortlist = ranked
    cursor.sites = ranked.slice(0, Math.max(30, ctx.settings.maxArticlesPerReport + 15))
    cursor.candidates = []
    cursor.articleIds = {}
    cursor.extractIndex = 0
  }

  const pool = cursor.sites ?? []
  let index = cursor.extractIndex ?? 0

  while (index < pool.length && ctx.timeLeft() > 0) {
    if (await isRunCancelled(ctx.run.id)) {
      cursor.cancelled = true
      await ctx.persist(cursor)
      return true
    }
    const batch = pool.slice(index, index + CONCURRENCY)
    await Promise.all(batch.map((candidate) => extractOne(ctx, candidate, cursor)))
    index += batch.length
    cursor.extractIndex = index
    await ctx.persist(cursor)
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
  return false
}
