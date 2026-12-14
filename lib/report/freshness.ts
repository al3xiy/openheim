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

/** Anything with a previously used URL or near-identical headline is stale. */
export function isFresh(
  candidate: { url: string; title: string },
  covered: CoveredContent,
  threshold = 0.82,
): boolean {
  if (covered.urls.has(normalizeUrl(candidate.url))) return false
  return !covered.titles.some((title) => titleSimilarity(title, candidate.title) >= threshold)
}

export async function getCoveredContent(excludeReportId?: string | null): Promise<CoveredContent> {
  const db = getDb()
  const rows = excludeReportId
    ? await db.select({ json: reports.json }).from(reports).where(ne(reports.id, excludeReportId))
    : await db.select({ json: reports.json }).from(reports)
  return coveredFromReports(rows)
}
