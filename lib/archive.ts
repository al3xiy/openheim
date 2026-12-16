import { desc, eq, inArray, isNull, or } from "drizzle-orm"

import { getDb, hasDatabase } from "@/db"
import { articles, findings, reports, runs, watchEntities, type Run } from "@/db/schema"
import { normalizeStoredReport } from "@/lib/report/normalize"

/**
 * Shared archive reads for /tech, /panel and /threads.
 *
 * A "day" everywhere below is a report's localDate (the edition filed for
 * that Nairobi date), and a day's findings are the findings of runs that
 * produced a real report. Cancelled/failed test runs still have report
 * rows and findings, and are noise — they are excluded everywhere here.
 */
export const ARCHIVE_RUN_STATUSES: Run["status"][] = ["SENT", "READY", "SENDING"]

const NO_KENYA_ANGLE =
  /^(no\s+(direct\s+)?kenya[n]?\s+angle|no\s+kenya[n]?\s+angle|none|n\/a|not\s+applicable)(?:$|[.;,:\s])/i

/**
 * True only when a stored Kenya-angle field actually describes an angle.
 * The analyst writes literal "No direct Kenyan angle" variants for most
 * findings; those must never surface as niches or angle callouts.
 */
export function hasKenyaAngle(value: string | null | undefined): value is string {
  if (!value) return false
  const normalized = value.replace(/[‑–—]/g, "-").trim()
  if (!normalized) return false
  return !NO_KENYA_ANGLE.test(normalized)
}
export type ArchiveFinding = {
  id: string
  date: string
  topic: string
  entities: string[]
  summary: string
  whyItMatters: string
  kenyaAngle: string | null
  kind: string
  importance: number
  sentiment: number
  hype: number
  articleTitle: string
  source: string
  url: string
}

export type ArchiveReport = {
  id: string
  number: number
  localDate: string
  headline: string
  deck: string
  leadTitle: string
  emailStatus: string
  createdAt: string
}

export type ArchiveReportRow = {
  id: string
  number: number
  localDate: string
  headline: string
  json: unknown
  emailStatus: string
  createdAt: Date
  runStatus: Run["status"] | null
}

/**
 * One canonical edition per local day: prefer a delivered (SENT) edition,
 * then the most recently created one. Test/manual reruns on the same day
 * stay in the raw Reports list but must not multiply a day's results,
 * newspapers or thread counts.
 */
export function pickCanonicalPerDay(rows: ArchiveReportRow[]): ArchiveReportRow[] {
  const byDay = new Map<string, { row: ArchiveReportRow; rank: number }>()
  for (const row of rows) {
    const rank = row.emailStatus === "SENT" || row.runStatus === "SENT" ? 0 : 1
    const current = byDay.get(row.localDate)
    if (
      !current ||
      rank < current.rank ||
      (rank === current.rank && row.createdAt.getTime() > current.row.createdAt.getTime())
    ) {
      byDay.set(row.localDate, { row, rank })
    }
  }
  return [...byDay.values()]
    .map((entry) => entry.row)
    .sort((a, b) => b.localDate.localeCompare(a.localDate) || b.createdAt.getTime() - a.createdAt.getTime())
}

async function listArchiveReports(): Promise<ArchiveReportRow[]> {
  const db = getDb()
  return db
    .select({
      id: reports.id,
      number: reports.number,
      localDate: reports.localDate,
      headline: reports.headline,
      json: reports.json,
      emailStatus: reports.emailStatus,
      createdAt: reports.createdAt,
      runStatus: runs.status,
    })
    .from(reports)
    .leftJoin(runs, eq(runs.reportId, reports.id))
    .where(or(isNull(runs.status), inArray(runs.status, ARCHIVE_RUN_STATUSES)))
    .orderBy(desc(reports.createdAt))
}

export async function getFindingsByDay(limitDays = 31): Promise<Map<string, ArchiveFinding[]>> {
  const byDay = new Map<string, ArchiveFinding[]>()
  if (!hasDatabase()) return byDay
  try {
    const canonical = pickCanonicalPerDay(await listArchiveReports()).slice(0, limitDays)
    if (!canonical.length) return byDay
    const db = getDb()
    const rows = await db
      .select({
        id: findings.id,
        localDate: reports.localDate,
        topic: findings.topic,
        entities: findings.entities,
        summary: findings.summary,
        whyItMatters: findings.whyItMatters,
        kenyaAngle: findings.kenyaAngle,
        kind: findings.kind,
        importance: findings.importance,
        sentiment: findings.sentiment,
        hype: findings.hype,
        articleTitle: articles.title,
        source: articles.source,
        url: articles.url,
      })
      .from(findings)
      .innerJoin(runs, eq(findings.runId, runs.id))
      .innerJoin(reports, eq(runs.reportId, reports.id))
      .innerJoin(articles, eq(findings.articleId, articles.id))
      .where(inArray(reports.id, canonical.map((row) => row.id)))
      .orderBy(desc(reports.localDate), desc(findings.importance), desc(findings.createdAt))
      .limit(4000)

    for (const row of rows) {
      const list = byDay.get(row.localDate) ?? []
      list.push({ ...row, date: row.localDate })
      byDay.set(row.localDate, list)
    }
  } catch {
    return byDay
  }
  return new Map([...byDay.entries()].slice(0, limitDays))
}

export async function getReportArchive(limit = 366): Promise<ArchiveReport[]> {
  if (!hasDatabase()) return []
  try {
    const canonical = pickCanonicalPerDay(await listArchiveReports()).slice(0, limit)
    return canonical.map((row) => {
      const normalized = normalizeStoredReport(row.json)
      return {
        id: row.id,
        number: row.number,
        localDate: row.localDate,
        headline: row.headline,
        deck: normalized?.deck ?? "",
        leadTitle: normalized?.lead.title ?? "",
        emailStatus: row.emailStatus,
        createdAt: row.createdAt.toISOString(),
      }
    })
  } catch {
    return []
  }
}

export type EntityStat = {
  /** Proper display name (watchlist name when matched, else commonest casing). */
  name: string
  key: string
  count: number
  days: number
  lastDate: string
  /** X handle when the entity is on the watchlist. */
  xHandle: string | null
  /** Website domain when on the watchlist (for future icon/logo use). */
  site: string | null
}

function entityKey(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase()
}

/** Two-letter monogram used as the entity "icon" tile in stats/threads. */
export function entityMonogram(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean)
  if (!words.length) return "?"
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export async function getEntityStats(findingsByDay: Map<string, ArchiveFinding[]>): Promise<EntityStat[]> {
  // Watchlist identities first (proper name, X handle, site) so aliases and
  // casing variants merge into one canonical row instead of double-counting.
  const watch = new Map<string, { name: string; xHandle: string | null; site: string | null }>()
  if (hasDatabase()) {
    try {
      const db = getDb()
      const rows = await db
        .select({ name: watchEntities.name, aliases: watchEntities.aliases, handles: watchEntities.handles })
        .from(watchEntities)
        .where(eq(watchEntities.enabled, true))
      for (const row of rows) {
        const info = { name: row.name, xHandle: row.handles?.x ?? null, site: row.handles?.site ?? null }
        watch.set(entityKey(row.name), info)
        for (const alias of row.aliases ?? []) watch.set(entityKey(alias), info)
      }
    } catch {
      // Stats still render with extracted names.
    }
  }

  const casing = new Map<string, Map<string, number>>()
  const counts = new Map<string, { count: number; days: Set<string>; lastDate: string }>()
  for (const [date, list] of findingsByDay) {
    for (const finding of list) {
      // One finding counts once per entity even if the analyst repeated it.
      const seenInFinding = new Set<string>()
      for (const raw of finding.entities) {
        const display = raw.trim().replace(/\s+/g, " ")
        if (!display) continue
        const rawKey = entityKey(display)
        const matched = watch.get(rawKey)
        const key = matched ? entityKey(matched.name) : rawKey
        if (seenInFinding.has(key)) continue
        seenInFinding.add(key)
        const variants = casing.get(key) ?? new Map<string, number>()
        variants.set(matched?.name ?? display, (variants.get(matched?.name ?? display) ?? 0) + 1)
        casing.set(key, variants)
        const entry = counts.get(key) ?? { count: 0, days: new Set<string>(), lastDate: date }
        entry.count += 1
        entry.days.add(date)
        if (date > entry.lastDate) entry.lastDate = date
        counts.set(key, entry)
      }
    }
  }

  return [...counts.entries()]
    .map(([key, entry]) => {
      const matched = watch.get(key)
      const commonest =
        [...(casing.get(key)?.entries() ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? key
      return {
        key,
        name: matched?.name ?? commonest,
        count: entry.count,
        days: entry.days.size,
        lastDate: entry.lastDate,
        xHandle: matched?.xHandle ?? null,
        site: matched?.site ?? null,
      }
    })
    .sort((a, b) => b.count - a.count || b.days - a.days)
}

export type TopicStat = { topic: string; count: number; days: number; lastDate: string }

export function getTopicStats(findingsByDay: Map<string, ArchiveFinding[]>): TopicStat[] {
  const stats = new Map<string, { count: number; days: Set<string>; lastDate: string }>()
  for (const [date, list] of findingsByDay) {
    for (const finding of list) {
      const entry = stats.get(finding.topic) ?? { count: 0, days: new Set<string>(), lastDate: date }
      entry.count += 1
      entry.days.add(date)
      if (date > entry.lastDate) entry.lastDate = date
      stats.set(finding.topic, entry)
    }
  }
  return [...stats.entries()]
    .map(([topic, entry]) => ({ topic, count: entry.count, days: entry.days.size, lastDate: entry.lastDate }))
    .sort((a, b) => b.count - a.count || b.days - a.days)
}
