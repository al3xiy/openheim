import type { Candidate } from "./types"

export type TopicLike = { name: string; weight: number; queries?: string[] }

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "into",
  "your",
  "over",
  "under",
  "global",
  "market",
  "markets",
  "opportunities",
  "opportunity",
  "models",
  "model",
  "release",
  "releases",
  "news",
  "tech",
  "ecosystem",
])

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word))
}

/** Cheap deterministic topic assignment for feed/keyless candidates. */
export function inferTopic(
  candidate: Pick<Candidate, "title" | "excerpt" | "source" | "topic">,
  topics: TopicLike[],
): string {
  if (candidate.topic && candidate.topic !== "General") return candidate.topic
  if (!topics.length) return "General"
  const haystack = `${candidate.title} ${candidate.excerpt ?? ""} ${candidate.source}`.toLowerCase()
  let best: { name: string; score: number } | null = null
  for (const topic of topics) {
    let score = 0
    const topicWords = words(topic.name)
    for (const word of topicWords) {
      if (haystack.includes(word)) score += 2
    }
    for (const query of topic.queries ?? []) {
      for (const word of words(query).slice(0, 5)) {
        if (haystack.includes(word)) score += 1
      }
    }
    if (!best || score > best.score) best = { name: topic.name, score }
  }
  return best && best.score > 0 ? best.name : "General"
}

export function sectionKeyForTopic(topicName: string): string {
  const text = topicName.toLowerCase()
  if (/open.source|open.weight/.test(text)) return "openweights"
  if (/agent|mcp|coding agent/.test(text)) return "agentic"
  if (/inference|serving|self.host|kubernetes|infra|gpu|hardware/.test(text)) return "infra"
  if (/fine.tun|training|voice|speech/.test(text)) return "voices"
  if (/dev tool|next\.js|typescript|python/.test(text)) return "dev"
  if (/kenya|kenyan|africa|east africa|m.pesa|fintech/.test(text)) return "kenya"
  if (/global|europe|america|asia/.test(text)) return "global"
  if (/saas|automation|business|market|forward.deployed|job/.test(text)) return "business"
  if (/model/.test(text)) return "models"
  return "models"
}
