import { eq, ne } from "drizzle-orm"
import { getDb } from "@/db"
import { articles, findings, reports } from "@/db/schema"
import { normalizeUrl, titleSimilarity } from "@/lib/extract/normalize"

export type CoveredEntry = {
  url?: string
  title: string
  summary?: string
}

export type CoveredContent = {
  urls: Set<string>
  titles: string[]
  entries: CoveredEntry[]
}

type FreshnessCandidate = {
  url: string
  title: string
  publishedAt?: string | Date | null
  excerpt?: string | null
  rawContent?: string | null
  summary?: string | null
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

function normalizedUrl(value: unknown): string | undefined {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? normalizeUrl(value) : undefined
}

/** Extract every story URL, title and summary already used in a stored edition. */
export function collectCoveredContent(raw: unknown): {
  urls: string[]
  titles: string[]
  entries: CoveredEntry[]
} {
  const record = asRecord(raw)
  if (!record) return { urls: [], titles: [], entries: [] }
  const urls = new Set<string>()
  const titles: string[] = []
  const entries: CoveredEntry[] = []

  const lead = asRecord(record.lead)
  if (lead) {
    const title = typeof lead.title === "string" ? lead.title.trim() : ""
    const leadSummary = [lead.dek, ...(Array.isArray(lead.body) ? lead.body : [])]
      .filter((part) => typeof part === "string")
      .join(" ")
      .trim()
    const leadUrls = Array.isArray(lead.sourceUrls) ? lead.sourceUrls : []
    if (title) {
      titles.push(title)
      entries.push({ url: normalizedUrl(leadUrls[0]), title, summary: leadSummary })
    }
    for (const url of leadUrls) addUrl(urls, url)
  }

  for (const section of Array.isArray(record.sections) ? record.sections : []) {
    const sectionRecord = asRecord(section)
    if (!sectionRecord) continue
    for (const item of Array.isArray(sectionRecord.items) ? sectionRecord.items : []) {
      const itemRecord = asRecord(item)
      if (!itemRecord) continue
      const itemUrl = normalizedUrl(itemRecord.url)
      if (itemUrl) urls.add(itemUrl)
      const title = typeof itemRecord.title === "string" ? itemRecord.title.trim() : ""
      if (title) titles.push(title)
      if (title || itemUrl) {
        const summary = [itemRecord.summary, itemRecord.whyItMatters]
          .filter((part) => typeof part === "string")
          .join(" ")
          .trim()
        entries.push({ url: itemUrl, title: title || itemUrl || "Untitled", summary })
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

  return { urls: [...urls], titles, entries }
}

export function coveredFromReports(rows: { json: unknown }[]): CoveredContent {
  const urls = new Set<string>()
  const titles: string[] = []
  const entries: CoveredEntry[] = []
  for (const row of rows) {
    const content = collectCoveredContent(row.json)
    for (const url of content.urls) urls.add(url)
    titles.push(...content.titles)
    entries.push(...content.entries)
  }
  return { urls, titles, entries }
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "has", "have",
  "are", "was", "were", "its", "their", "about", "after", "over", "under",
  "new", "more", "than", "will", "can", "not", "but", "you", "your", "our",
])

function contentTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9.\s]/g, " ")
      .split(/\s+/)
      .map((token) => token.replace(/^\.+|\.+$/g, ""))
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
  )
}

/**
 * A repeat of the same story is allowed only when the new material adds a
 * concrete development (new version/number/fact) compared with what was
 * already written about it.
 */
export function isMaterialUpdate(newSummary: string | null | undefined, oldSummary: string | null | undefined): boolean {
  const next = (newSummary ?? "").trim()
  const prev = (oldSummary ?? "").trim()
  if (next.length < 80 || prev.length < 80) return false
  const left = contentTokens(next)
  const right = contentTokens(prev)
  if (left.size === 0 || right.size === 0) return false
  let common = 0
  for (const token of right) if (left.has(token)) common += 1
  const jaccard = common / (left.size + right.size - common)
  if (jaccard >= 0.86) return false
  let novel = 0
  let concrete = false
  for (const token of left) {
    if (right.has(token)) continue
    novel += 1
    if (/\d/.test(token) || /^v\d/.test(token) || token.length >= 7) concrete = true
  }
  return novel >= 2 && (concrete || novel >= 4)
}

function genericTitle(title: string): boolean {
  const tokens = [...contentTokens(title)]
  if (tokens.length < 4) return true
  return /^(release|update|version|changelog)\b/i.test(title.trim()) && tokens.length < 6
}

export type FreshnessReason = "too_old" | "seen_in_previous_edition" | "near_duplicate"

export type FreshnessClassification =
  | { fresh: true }
  | { fresh: false; reason: FreshnessReason }

function candidateSummary(candidate: FreshnessCandidate): string {
  return (candidate.summary ?? candidate.excerpt ?? candidate.rawContent ?? "").toString()
}

/** Classify why a candidate is stale, or mark it fresh. */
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
  const url = normalizeUrl(candidate.url)
  const summary = candidateSummary(candidate)
  if (covered.urls.has(url)) {
    const previous = covered.entries.find((entry) => entry.url === url)
    if (previous && isMaterialUpdate(summary, previous.summary)) return { fresh: true }
    return { fresh: false, reason: "seen_in_previous_edition" }
  }
  if (!genericTitle(candidate.title)) {
    const threshold = options.threshold ?? 0.9
    const matched = covered.entries.find(
      (entry) => entry.title && titleSimilarity(entry.title, candidate.title) >= threshold,
    )
    if (matched) {
      if (isMaterialUpdate(summary, matched.summary)) return { fresh: true }
      return { fresh: false, reason: "near_duplicate" }
    }
  }
  return { fresh: true }
}

/** Anything with a previously used URL or near-identical headline is stale. */
export function isFresh(
  candidate: FreshnessCandidate,
  covered: CoveredContent,
  threshold = 0.9,
): boolean {
  return classifyFreshness(candidate, covered, { threshold }).fresh
}

export type FilterFreshnessResult<T extends FreshnessCandidate> = {
  afterRecency: T[]
  fresh: T[]
  discards: Record<FreshnessReason, number>
}

export function filterFreshness<T extends FreshnessCandidate>(
  candidates: T[],
  covered: CoveredContent,
  options: { maxAgeHours: number; now?: Date; threshold?: number },
): FilterFreshnessResult<T> {
  const discards: Record<FreshnessReason, number> = {
    too_old: 0,
    seen_in_previous_edition: 0,
    near_duplicate: 0,
  }
  const afterRecency: T[] = []
  const fresh: T[] = []
  for (const candidate of candidates) {
    const recency = classifyFreshness(candidate, { urls: new Set(), titles: [], entries: [] }, {
      maxAgeHours: options.maxAgeHours,
      now: options.now,
    })
    if (!recency.fresh) {
      discards.too_old += 1
      continue
    }
    afterRecency.push(candidate)
    const verdict = classifyFreshness(candidate, covered, {
      now: options.now,
      threshold: options.threshold,
    })
    if (verdict.fresh) {
      fresh.push(candidate)
    } else if (!verdict.fresh) {
      discards[verdict.reason] += 1
    }
  }
  return { afterRecency, fresh, discards }
}

export function chooseRecencyWindow<T extends FreshnessCandidate>(
  candidates: T[],
  covered: CoveredContent,
  options: {
    now?: Date
    primaryHours?: number
    maxHours?: number
    minCandidates?: number
    threshold?: number
  } = {},
): {
  windowHours: number
  filtered: FilterFreshnessResult<T>
  widened: boolean
} {
  const primaryHours = options.primaryHours ?? 36
  const maxHours = options.maxHours ?? 48
  const minCandidates = options.minCandidates ?? 60
  let windowHours = primaryHours
  let filtered = filterFreshness(candidates, covered, {
    maxAgeHours: windowHours,
    now: options.now,
    threshold: options.threshold,
  })
  let widened = false
  if (filtered.fresh.length < minCandidates && windowHours < maxHours) {
    const wider = filterFreshness(candidates, covered, {
      maxAgeHours: maxHours,
      now: options.now,
      threshold: options.threshold,
    })
    if (wider.fresh.length > filtered.fresh.length) {
      windowHours = maxHours
      filtered = wider
      widened = true
    }
  }
  return { windowHours, filtered, widened }
}

export async function getCoveredContent(
  excludeReportId?: string | null,
  excludeRunId?: string | null,
): Promise<CoveredContent> {
  const db = getDb()
  const reportRows = excludeReportId
    ? await db.select({ json: reports.json }).from(reports).where(ne(reports.id, excludeReportId))
    : await db.select({ json: reports.json }).from(reports)
  const covered = coveredFromReports(reportRows)

  // Previous-edition summaries include stored findings so repeats are compared
  // against the actual development, not just headline or URL.
  try {
    const findingQuery = db
      .select({
        title: articles.title,
        url: articles.url,
        summary: findings.summary,
        whyItMatters: findings.whyItMatters,
      })
      .from(findings)
      .innerJoin(articles, eq(articles.id, findings.articleId))
    const findingRows = excludeRunId
      ? await findingQuery.where(ne(findings.runId, excludeRunId))
      : await findingQuery
    for (const row of findingRows) {
      const url = normalizeUrl(row.url)
      const summary = `${row.summary} ${row.whyItMatters}`.trim()
      covered.urls.add(url)
      covered.titles.push(row.title)
      covered.entries.push({ url, title: row.title, summary })
    }
  } catch {
    // Findings table may not exist yet in a partial test environment.
  }

  return covered
}
