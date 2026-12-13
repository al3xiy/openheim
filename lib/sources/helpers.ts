import { eq, sql } from "drizzle-orm"
import { XMLParser } from "fast-xml-parser"
import { getDb } from "@/db"
import { sourceFeeds } from "@/db/schema"
import { BRAND } from "@/lib/brand"
import type { Candidate } from "@/lib/engine/types"

export type SourceEmit = (event: {
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}) => void | Promise<void>

export type SourceContext = {
  emit: SourceEmit
  topics: { name: string; weight: number }[]
  entities: {
    name: string
    aliases: string[]
    handles: { x?: string; github?: string; youtube?: string; site?: string } | null
  }[]
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  trimValues: true,
})

export async function fetchText(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<string> {
  const timeoutMs = init?.timeoutMs ?? 15_000
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  }
  if (!headers["User-Agent"]) headers["User-Agent"] = BRAND.botUserAgent
  const response = await fetch(url, {
    ...init,
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`status ${response.status}`)
  return response.text()
}

export async function fetchJson<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const text = await fetchText(url, {
    ...init,
    headers: { Accept: "application/json", ...(init?.headers as Record<string, string> | undefined) },
  })
  return JSON.parse(text) as T
}

export async function updateFeedHealth(feedId: string | null, ok: boolean, status: string): Promise<void> {
  if (!feedId) return
  try {
    const db = getDb()
    if (ok) {
      await db
        .update(sourceFeeds)
        .set({ lastStatus: status.slice(0, 200), lastCheckedAt: new Date(), failStreak: 0 })
        .where(eq(sourceFeeds.id, feedId))
    } else {
      await db
        .update(sourceFeeds)
        .set({
          lastStatus: status.slice(0, 200),
          lastCheckedAt: new Date(),
          failStreak: sql`${sourceFeeds.failStreak} + 1`,
          enabled: sql`CASE WHEN ${sourceFeeds.failStreak} + 1 >= 5 THEN false ELSE ${sourceFeeds.enabled} END`,
        })
        .where(eq(sourceFeeds.id, feedId))
    }
  } catch {
    // Health updates are best-effort.
  }
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

function textOf(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)
  if (typeof value === "object") {
    const record = value as Record<string, unknown>
    if ("#text" in record) return String(record["#text"] ?? "")
  }
  return ""
}

function linkOf(item: Record<string, unknown>): string {
  const link = item.link
  if (typeof link === "string") return link
  const links = asArray(link as Record<string, unknown> | Record<string, unknown>[])
  for (const entry of links) {
    const href = entry?.["@href"]
    const rel = entry?.["@rel"]
    if (typeof href === "string" && (!rel || rel === "alternate")) return href
  }
  const guid = item.guid
  if (typeof guid === "string" && guid.startsWith("http")) return guid
  return ""
}

export type FeedItem = {
  title: string
  url: string
  excerpt: string
  publishedAt: string | null
}

export function parseFeed(xml: string, limit = 12): FeedItem[] {
  let parsed: Record<string, unknown>
  try {
    parsed = xmlParser.parse(xml) as Record<string, unknown>
  } catch {
    return []
  }
  const channel = (parsed.rss as Record<string, unknown> | undefined)?.channel as
    | Record<string, unknown>
    | undefined
  const feed = parsed.feed as Record<string, unknown> | undefined
  const items = channel
    ? asArray<Record<string, unknown>>(channel.item as Record<string, unknown>)
    : asArray<Record<string, unknown>>(feed?.entry as Record<string, unknown>)
  const out: FeedItem[] = []
  for (const item of items.slice(0, limit)) {
    const title = textOf(item.title).trim()
    const url = linkOf(item)
    if (!title || !url) continue
    const summary =
      textOf(item.description) ||
      textOf(item.summary) ||
      textOf(item["content:encoded"]) ||
      textOf(item.content)
    const published =
      textOf(item.pubDate) || textOf(item.published) || textOf(item.updated) || null
    out.push({
      title,
      url,
      excerpt: summary.replace(/\s+/g, " ").slice(0, 600),
      publishedAt: published ? new Date(published).toISOString() : null,
    })
  }
  return out
}

export async function feedFailure(
  ctx: SourceContext,
  name: string,
  feedId: string | null,
  error: unknown,
  quiet = false,
): Promise<Candidate[]> {
  const message = error instanceof Error ? error.message : "failed"
  void updateFeedHealth(feedId, false, message)
  if (!quiet) {
    await ctx.emit({
      kind: "FEED_FAIL",
      level: "FAIL",
      message: `${name} · ${message}`,
      meta: { feed: name },
    })
  }
  return []
}

export async function feedSuccess(
  ctx: SourceContext,
  name: string,
  feedId: string | null,
  candidates: Candidate[],
): Promise<Candidate[]> {
  void updateFeedHealth(feedId, true, `${candidates.length} items`)
  if (candidates.length === 0) {
    await ctx.emit({
      kind: "FEED_EMPTY",
      level: "EMPTY",
      message: `${name} · no items`,
      meta: { feed: name },
    })
  } else {
    await ctx.emit({
      kind: "FEED_OK",
      level: "SUCCESS",
      message: `${name} · ${candidates.length} items`,
      meta: { feed: name, count: candidates.length },
    })
  }
  return candidates
}
