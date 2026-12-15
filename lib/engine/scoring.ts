import type { Candidate } from "./types"

const SOURCE_WEIGHTS: { match: RegExp; weight: number }[] = [
  { match: /arxiv|nature|science/i, weight: 1.3 },
  { match: /huggingface|github/i, weight: 1.25 },
  { match: /openai|anthropic|deepmind|meta|mistral|deepseek|qwen|x\.ai/i, weight: 1.2 },
  { match: /techcrunch|theverge|wired|arstechnica/i, weight: 1.0 },
  { match: /youtube|reddit|x\.com|twitter/i, weight: 0.85 },
]

export function recencyWeight(publishedAt: string | null | undefined, now = new Date()): number {
  if (!publishedAt) return 0.6
  const published = new Date(publishedAt)
  if (Number.isNaN(published.getTime())) return 0.6
  const hours = Math.max(0, (now.getTime() - published.getTime()) / 3_600_000)
  if (hours <= 6) return 1.5
  if (hours <= 24) return 1.25
  if (hours <= 48) return 1
  if (hours <= 24 * 7) return 0.7
  return 0.4
}

export function sourceWeight(source: string): number {
  for (const entry of SOURCE_WEIGHTS) {
    if (entry.match.test(source)) return entry.weight
  }
  return 1
}

export function engagementWeight(engagement: Record<string, unknown> | undefined): number {
  if (!engagement) return 1
  const points = Number(engagement.points ?? engagement.stars ?? engagement.likes ?? 0)
  if (!Number.isFinite(points) || points <= 0) return 1
  return Math.min(1.5, 1 + Math.log10(points + 1) / 4)
}

export function scoreCandidate(
  candidate: Candidate,
  options: { topicWeight?: number; entityWeight?: number; now?: Date } = {},
): number {
  const now = options.now ?? new Date()
  return (
    recencyWeight(candidate.publishedAt, now) *
    sourceWeight(candidate.source) *
    (options.topicWeight ?? 1) *
    (options.entityWeight ?? 1) *
    engagementWeight(candidate.engagement)
  )
}

function relevanceBonus(candidate: Candidate, keywords: string[]): number {
  const haystack = `${candidate.title} ${candidate.excerpt ?? ""}`.toLowerCase()
  let bonus = 1
  let matches = 0
  for (const keyword of keywords) {
    const needle = keyword.toLowerCase()
    if (needle.length >= 3 && haystack.includes(needle)) {
      matches += 1
      if (matches >= 4) break
    }
  }
  bonus += Math.min(4, matches) * 0.12
  return bonus
}

export function scoreAndRank(
  candidates: Candidate[],
  options: {
    topicWeights?: Record<string, number>
    keywords?: string[]
    now?: Date
    limit?: number
  } = {},
): Candidate[] {
  const now = options.now ?? new Date()
  const seenUrls = new Set<string>()
  const seenTitles: string[] = []
  const ranked: { candidate: Candidate; score: number }[] = []

  for (const candidate of candidates) {
    if (seenUrls.has(candidate.url)) continue
    seenUrls.add(candidate.url)
    const duplicate = seenTitles.some((title) => titleSimilarityLite(title, candidate.title) > 0.8)
    if (duplicate) continue
    seenTitles.push(candidate.title)
    const topicWeight = options.topicWeights?.[candidate.topic ?? ""] ?? 1
    const relevance = relevanceBonus(candidate, options.keywords ?? [])
    ranked.push({
      candidate,
      score:
        scoreCandidate(candidate, { topicWeight, now }) *
        relevance *
        (topicWeight > 1 ? 1.1 : 1),
    })
  }

  ranked.sort((a, b) => b.score - a.score)
  const limited = options.limit ? ranked.slice(0, options.limit) : ranked
  return limited.map((entry) => entry.candidate)
}

export type TopicQuota = { name: string; weight: number }

export function scoreAndRankWithQuotas(
  candidates: Candidate[],
  options: {
    topicWeights?: Record<string, number>
    keywords?: string[]
    now?: Date
    limit?: number
    topics?: TopicQuota[]
    minPerTopic?: number
  } = {},
): { shortlist: Candidate[]; quotaMisses: { topic: string; have: number }[] } {
  const topicWeights = options.topicWeights ?? {}
  const now = options.now ?? new Date()
  const rankedAll = scoreAndRank(candidates, {
    topicWeights,
    keywords: options.keywords,
    now,
  })
  const rankedUrls = new Set(rankedAll.map((candidate) => candidate.url))
  const minPerTopic = options.minPerTopic ?? 4
  const limit = options.limit ?? rankedAll.length
  const selected: Candidate[] = []
  const selectedUrls = new Set<string>()
  const quotaMisses: { topic: string; have: number }[] = []

  for (const topic of options.topics ?? []) {
    if (topic.weight < 3) continue
    const group = rankedAll.filter(
      (candidate) => candidate.topic === topic.name && rankedUrls.has(candidate.url),
    )
    if (group.length < minPerTopic) {
      quotaMisses.push({ topic: topic.name, have: group.length })
    }
    for (const candidate of group.slice(0, minPerTopic)) {
      if (selectedUrls.has(candidate.url)) continue
      selected.push(candidate)
      selectedUrls.add(candidate.url)
    }
  }

  // Guaranteed topic picks come first, then the global ranking fills the rest.
  selected.sort((a, b) => scoreCandidate(b, { now }) - scoreCandidate(a, { now }))
  const bounded: Candidate[] = []
  for (const candidate of selected) {
    if (bounded.length >= limit) break
    bounded.push(candidate)
  }
  for (const candidate of rankedAll) {
    if (bounded.length >= limit) break
    if (selectedUrls.has(candidate.url)) continue
    selectedUrls.add(candidate.url)
    bounded.push(candidate)
  }
  bounded.sort((a, b) => scoreCandidate(b, { now }) - scoreCandidate(a, { now }))
  return { shortlist: bounded, quotaMisses }
}

function titleSimilarityLite(a: string, b: string): number {
  const left = new Set(a.toLowerCase().split(/\W+/).filter((t) => t.length > 3))
  const right = new Set(b.toLowerCase().split(/\W+/).filter((t) => t.length > 3))
  if (!left.size || !right.size) return 0
  let common = 0
  for (const token of left) if (right.has(token)) common += 1
  return common / (left.size + right.size - common)
}
