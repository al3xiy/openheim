import { ne } from "drizzle-orm"
import { getDb } from "@/db"
import { reports } from "@/db/schema"
import { normalizeUrl, titleSimilarity } from "@/lib/extract/normalize"

export type CoveredContent = {
  urls: Set<string>
  titles: string[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function addUrl(set: Set<string>, value: unknown) {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return
  set.add(normalizeUrl(value))
}

/** Extract every story URL and title already used in a stored edition. */
export function collectCoveredContent(raw: unknown): { urls: string[]; titles: string[] } {
  const record = asRecord(raw)
  if (!record) return { urls: [], titles: [] }
  const urls = new Set<string>()
  const titles: string[] = []

  const lead = asRecord(record.lead)
  if (lead) {
    if (typeof lead.title === "string" && lead.title.trim()) titles.push(lead.title.trim())
    for (const url of Array.isArray(lead.sourceUrls) ? lead.sourceUrls : []) addUrl(urls, url)
  }

  for (const section of Array.isArray(record.sections) ? record.sections : []) {
    const sectionRecord = asRecord(section)
    if (!sectionRecord) continue
    for (const item of Array.isArray(sectionRecord.items) ? sectionRecord.items : []) {
      const itemRecord = asRecord(item)
      if (!itemRecord) continue
      if (typeof itemRecord.url === "string") addUrl(urls, itemRecord.url)
      if (typeof itemRecord.title === "string" && itemRecord.title.trim()) {
        titles.push(itemRecord.title.trim())
      }
    }
  }

  const today = Array.isArray(record.today) ? record.today : []
  for (const action of today) {
    const actionRecord = asRecord(action)
    if (!actionRecord) continue
    for (const url of Array.isArray(actionRecord.sourceUrls) ? actionRecord.sourceUrls : []) {
      addUrl(urls, url)
    }
  }

  return { urls: [...urls], titles }
}

export function coveredFromReports(rows: { json: unknown }[]): CoveredContent {
  const urls = new Set<string>()
  const titles: string[] = []
  for (const row of rows) {
    const content = collectCoveredContent(row.json)
    for (const url of content.urls) urls.add(url)
    titles.push(...content.titles)
  }
  return { urls, titles }
}

export type FreshnessReason = "too_old" | "seen_in_previous_edition" | "near_duplicate"

export type FreshnessClassification =
  | { fresh: true }
  | { fresh: false; reason: FreshnessReason }

/** Classify why a candidate is stale, or mark it fresh. */
type FreshnessCandidate = { url: string; title: string; publishedAt?: string | Date | null }

export function classifyFreshness(
  candidate: FreshnessCandidate,
  covered: CoveredContent,
  options: { threshold?: number; maxAgeHours?: number; now?: Date } = {},
): FreshnessClassification {
  const now = options.now ?? new Date()
  if (options.maxAgeHours !== undefined && candidate.publishedAt) {
    const published = new Date(candidate.publishedAt)
    if (
      !Number.isNaN(published.getTime()) &&
      now.getTime() - published.getTime() > options.maxAgeHours * 3_600_000
    ) {
      return { fresh: false, reason: "too_old" }
    }
  }
  if (covered.urls.has(normalizeUrl(candidate.url))) {
    return { fresh: false, reason: "seen_in_previous_edition" }
  }
  const threshold = options.threshold ?? 0.82
  if (covered.titles.some((title) => titleSimilarity(title, candidate.title) >= threshold)) {
    return { fresh: false, reason: "near_duplicate" }
  }
  return { fresh: true }
}

/** Anything with a previously used URL or near-identical headline is stale. */
export function isFresh(
  candidate: FreshnessCandidate,
  covered: CoveredContent,
  threshold = 0.82,
): boolean {
  return classifyFreshness(candidate, covered, { threshold }).fresh
}

export async function getCoveredContent(excludeReportId?: string | null): Promise<CoveredContent> {
  const db = getDb()
  const rows = excludeReportId
    ? await db.select({ json: reports.json }).from(reports).where(ne(reports.id, excludeReportId))
    : await db.select({ json: reports.json }).from(reports)
  return coveredFromReports(rows)
}
