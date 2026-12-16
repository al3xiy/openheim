import { hasKenyaAngle, type ArchiveFinding } from "./archive"

/**
 * Threads: deterministic cross-day analysis over everything the desk has
 * filed. A thread is a company/person/topic that keeps recurring across
 * editions — its timeline shows when each related occurrence landed, and
 * the insights panels read direction from recency-weighted movement
 * rather than from any single day's report.
 */
export type ThreadEvent = {
  date: string
  summary: string
  kind: string
  topic: string
  entities: string[]
  source: string
  url: string
  articleTitle: string
  importance: number
  kenyaAngle: string | null
}

export type Thread = {
  /** Display name (commonest casing for entities, raw topic otherwise). */
  name: string
  kind: "entity" | "topic"
  findingCount: number
  dayCount: number
  firstDate: string
  lastDate: string
  totalImportance: number
  /** Per-day mention counts, ascending — the momentum spine. */
  perDay: { date: string; count: number }[]
  /** Chronological occurrences, oldest first. */
  timeline: ThreadEvent[]
  latest: ThreadEvent
}

function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

function toEvent(finding: ArchiveFinding): ThreadEvent {
  return {
    date: finding.date,
    summary: finding.summary,
    kind: finding.kind,
    topic: finding.topic,
    entities: finding.entities,
    source: finding.source,
    url: finding.url,
    articleTitle: finding.articleTitle,
    importance: finding.importance,
    kenyaAngle: hasKenyaAngle(finding.kenyaAngle) ? finding.kenyaAngle : null,
  }
}

/**
 * Build threads from flat findings. A thread qualifies when it recurs
 * (≥2 distinct days) or is heavily covered (≥3 findings) — one-day spikes
 * are news, recurring names/themes are threads.
 */
export function buildThreads(findings: ArchiveFinding[]): { entities: Thread[]; topics: Thread[] } {
  // `primary` marks the finding's lead subject (first entity, or the topic
  // itself). It decides which occurrence represents the thread's latest
  // move: a passing mention in someone else's story must not be shown as
  // the company's move, and two companies tagged on the same article must
  // not both claim it as their latest — selections are per thread.
  type BucketEvent = { event: ThreadEvent; primary: boolean }

  function build(kind: Thread["kind"], keysOf: (f: ArchiveFinding) => string[]): Thread[] {
    const buckets = new Map<string, { display: Map<string, number>; events: BucketEvent[] }>()
    for (const finding of findings) {
      const keys = keysOf(finding)
      const seenInFinding = new Set<string>()
      keys.forEach((rawKey, index) => {
        const display = rawKey.trim().replace(/\s+/g, " ")
        if (!display) return
        const key = display.toLowerCase()
        if (seenInFinding.has(key)) return
        seenInFinding.add(key)
        const bucket = buckets.get(key) ?? { display: new Map<string, number>(), events: [] }
        bucket.display.set(display, (bucket.display.get(display) ?? 0) + 1)
        bucket.events.push({
          event: toEvent(finding),
          primary: kind === "topic" || index === 0,
        })
        buckets.set(key, bucket)
      })
    }

    const threads: Thread[] = []
    for (const bucket of buckets.values()) {
      const entries = [...bucket.events].sort(
        (a, b) =>
          a.event.date.localeCompare(b.event.date) ||
          b.event.importance - a.event.importance,
      )
      const timeline = entries.map((entry) => entry.event)
      const dayCount = new Set(timeline.map((e) => e.date)).size
      if (dayCount < 2 && timeline.length < 3) continue
      const perDayMap = new Map<string, number>()
      for (const event of timeline) perDayMap.set(event.date, (perDayMap.get(event.date) ?? 0) + 1)
      const name =
        [...bucket.display.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Unknown"
      const lastDate = timeline[timeline.length - 1].date
      // Latest look for the thread's own move: prefer the newest story where
      // the thread is the lead subject; only fall back to passing mentions
      // when it never led a story. Within that day take the most important.
      const primaryEntries = entries.filter((entry) => entry.primary)
      const pool = primaryEntries.length ? primaryEntries : entries
      const poolDate = pool[pool.length - 1].event.date
      const latestEntry = [...pool]
        .filter((entry) => entry.event.date === poolDate)
        .sort((a, b) => b.event.importance - a.event.importance)[0]
      threads.push({
        name,
        kind,
        findingCount: timeline.length,
        dayCount,
        firstDate: timeline[0].date,
        lastDate,
        totalImportance: timeline.reduce((sum, e) => sum + e.importance, 0),
        perDay: [...perDayMap.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, count]) => ({ date, count })),
        timeline,
        latest: latestEntry.event,
      })
    }
    return threads.sort(
      (a, b) => b.lastDate.localeCompare(a.lastDate) || b.findingCount - a.findingCount,
    )
  }

  return {
    entities: build("entity", (f) => f.entities),
    topics: build("topic", (f) => [f.topic]),
  }
}

export type ThreadInsights = {
  /** Topics/entities accelerating: recent 7 days vs the prior 7, by count. */
  rising: { name: string; kind: "entity" | "topic"; recent: number; prior: number }[]
  /** Most-featured decision makers in the recent window, with their latest move. */
  decisionMakers: { name: string; recentCount: number; latest: ThreadEvent }[]
  /** Kenya-angle findings — where the niches keep surfacing. */
  niches: ThreadEvent[]
  /** Window the insights were computed over (newest finding date). */
  asOf: string | null
  /** False when no findings exist in the prior 7-day window (no trend baseline). */
  hasBaseline: boolean
}

function windowCounts(
  findings: ArchiveFinding[],
  keysOf: (f: ArchiveFinding) => string[],
  from: string,
  to: string,
): Map<string, { recent: number; display: string }> {
  const counts = new Map<string, { recent: number; display: string }>()
  for (const finding of findings) {
    if (finding.date < from || finding.date > to) continue
    // A finding counts once per entity even if repeated in the list.
    const seenInFinding = new Set<string>()
    for (const raw of keysOf(finding)) {
      const display = raw.trim().replace(/\s+/g, " ")
      if (!display) continue
      const key = display.toLowerCase()
      if (seenInFinding.has(key)) continue
      seenInFinding.add(key)
      const entry = counts.get(key) ?? { recent: 0, display }
      entry.recent += 1
      counts.set(key, entry)
    }
  }
  return counts
}

export function computeInsights(findings: ArchiveFinding[]): ThreadInsights {
  if (!findings.length) {
    return { rising: [], decisionMakers: [], niches: [], asOf: null, hasBaseline: false }
  }
  const asOf = findings.reduce((max, f) => (f.date > max ? f.date : max), findings[0].date)
  const recentFrom = addDays(asOf, -6)
  const priorFrom = addDays(asOf, -13)
  const priorTo = addDays(asOf, -7)
  const hasBaseline = findings.some((f) => f.date >= priorFrom && f.date <= priorTo)

  const rising: ThreadInsights["rising"] = []
  for (const kind of ["topic", "entity"] as const) {
    const keysOf = kind === "topic" ? (f: ArchiveFinding) => [f.topic] : (f: ArchiveFinding) => f.entities
    const recent = windowCounts(findings, keysOf, recentFrom, asOf)
    const prior = windowCounts(findings, keysOf, priorFrom, priorTo)
    for (const [key, entry] of recent) {
      const priorCount = prior.get(key)?.recent ?? 0
      if (entry.recent > priorCount) {
        rising.push({ name: entry.display, kind, recent: entry.recent, prior: priorCount })
      }
    }
  }
  rising.sort((a, b) => b.recent - b.prior - (a.recent - a.prior) || b.recent - a.recent)

  const { entities } = buildThreads(findings)
  const recentByEntity = windowCounts(
    findings,
    (f) => f.entities,
    recentFrom,
    asOf,
  )
  const decisionMakers = entities
    .map((thread) => {
      const key = thread.name.toLowerCase()
      return {
        name: thread.name,
        recentCount: recentByEntity.get(key)?.recent ?? 0,
        latest: thread.latest,
      }
    })
    .filter((entry) => entry.recentCount > 0)
    .sort((a, b) => b.recentCount - a.recentCount)
    .slice(0, 5)

  const niches = findings
    .filter((f) => hasKenyaAngle(f.kenyaAngle))
    .sort((a, b) => b.importance - a.importance || b.date.localeCompare(a.date))
    .slice(0, 6)
    .map(toEvent)

  return { rising: rising.slice(0, 6), decisionMakers, niches, asOf, hasBaseline }
}
