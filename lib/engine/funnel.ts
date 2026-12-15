export type FunnelMetric =
  | "queriesPlanned"
  | "queriesExecuted"
  | "resultsReturned"
  | "uniqueUrls"
  | "afterFreshness"
  | "afterPrevious"
  | "fetchedOk"
  | "shortlisted"
  | "analysed"
  | "findings"
  | "items"

export type FunnelSlice = Record<FunnelMetric, number>

export type FunnelReport = {
  totals: FunnelSlice
  bySource: Record<string, FunnelSlice>
  byTopic: Record<string, FunnelSlice>
  discards: Record<string, number>
  windowHours?: number
}

export const FUNNEL_METRICS: { key: FunnelMetric; label: string }[] = [
  { key: "queriesPlanned", label: "Queries planned" },
  { key: "queriesExecuted", label: "Queries executed" },
  { key: "resultsReturned", label: "Results returned" },
  { key: "uniqueUrls", label: "Unique URLs" },
  { key: "afterFreshness", label: "After freshness" },
  { key: "afterPrevious", label: "After previous edition" },
  { key: "fetchedOk", label: "Fetched OK" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "analysed", label: "Analysed" },
  { key: "findings", label: "Findings" },
  { key: "items", label: "Items in report" },
]

export const DISCARD_REASONS = [
  "too_old",
  "seen_in_previous_edition",
  "near_duplicate",
  "fetch_failed",
  "paywall",
  "below_score",
  "quota_skipped",
  "duplicate_url",
  "invalid_url",
] as const

export type DiscardReason = (typeof DISCARD_REASONS)[number]

export function emptyFunnelSlice(): FunnelSlice {
  return {
    queriesPlanned: 0,
    queriesExecuted: 0,
    resultsReturned: 0,
    uniqueUrls: 0,
    afterFreshness: 0,
    afterPrevious: 0,
    fetchedOk: 0,
    shortlisted: 0,
    analysed: 0,
    findings: 0,
    items: 0,
  }
}

export function createFunnel(windowHours?: number): FunnelReport {
  return {
    totals: emptyFunnelSlice(),
    bySource: {},
    byTopic: {},
    discards: {},
    windowHours,
  }
}

function sliceFor(record: Record<string, FunnelSlice>, key: string): FunnelSlice {
  record[key] ??= emptyFunnelSlice()
  return record[key]
}

export function bumpFunnel(
  funnel: FunnelReport,
  metric: FunnelMetric,
  scope: { source?: string | null; topic?: string | null } = {},
  count = 1,
): void {
  if (count <= 0) return
  funnel.totals[metric] += count
  const source = scope.source?.trim() || "unknown"
  const topic = scope.topic?.trim() || "General"
  sliceFor(funnel.bySource, source)[metric] += count
  sliceFor(funnel.byTopic, topic)[metric] += count
}

export function discardFunnel(
  funnel: FunnelReport,
  reason: DiscardReason | string,
  count = 1,
): void {
  if (count <= 0) return
  funnel.discards[reason] = (funnel.discards[reason] ?? 0) + count
}

export function funnelSummary(funnel: FunnelReport): string {
  return FUNNEL_METRICS.map(({ key, label }) => `${label}: ${funnel.totals[key]}`).join(" · ")
}

export function funnelIsEmpty(funnel: FunnelReport | null | undefined): boolean {
  if (!funnel) return true
  return FUNNEL_METRICS.every(({ key }) => funnel.totals[key] === 0)
}
