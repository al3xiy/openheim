import type { Candidate } from "@/lib/engine/types"
import { feedFailure, feedSuccess, fetchJson, updateFeedHealth, type SourceContext } from "./helpers"

type AlgoliaHit = {
  objectID: string
  title: string | null
  url: string | null
  story_url?: string | null
  points: number | null
  num_comments: number | null
  created_at: string | null
  author: string | null
}

type AlgoliaResponse = { hits: AlgoliaHit[] }

const QUERIES = ["AI", "LLM", "open source model", "agents", "inference"]

export async function collectHackerNews(
  ctx: SourceContext,
  feedId: string | null,
  name = "Hacker News",
): Promise<Candidate[]> {
  const since = Math.floor((Date.now() - 48 * 3_600_000) / 1000)
  try {
    const candidates: Candidate[] = []
    const endpoints = [
      ...QUERIES.map(
        (query) =>
          `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=30&numericFilters=created_at_i%3E${since},points%3E%3D10`,
      ),
      `https://hn.algolia.com/api/v1/search_by_date?tags=front_page&hitsPerPage=30&numericFilters=created_at_i%3E${since}`,
      `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=30&numericFilters=created_at_i%3E${since},points%3E%3D10`,
    ]
    for (const url of endpoints) {
      try {
        const data = await fetchJson<AlgoliaResponse>(url, { timeoutMs: 12_000 })
        for (const hit of data.hits ?? []) {
          if ((hit.points ?? 0) < 10) continue
          const link = hit.url ?? hit.story_url
          if (!link) continue
          candidates.push({
            url: link,
            title: hit.title ?? link,
            source: "news.ycombinator.com",
            author: hit.author,
            publishedAt: hit.created_at,
            excerpt: "",
            engagement: { points: hit.points ?? 0, comments: hit.num_comments ?? 0 },
            via: "keyless",
          })
        }
      } catch {
        // One failing HN query should not discard the others.
      }
    }
    const unique = dedupe(candidates)
      .sort((a, b) => Number(b.engagement?.points ?? 0) - Number(a.engagement?.points ?? 0))
      .slice(0, 30)
    if (unique.length === 0) void updateFeedHealth(feedId, false, "no recent stories")
    return feedSuccess(ctx, name, feedId, unique)
  } catch (error) {
    void updateFeedHealth(feedId, false, error instanceof Error ? error.message : "failed")
    return feedFailure(ctx, name, feedId, error)
  }
}

function dedupe(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    if (seen.has(candidate.url)) return false
    seen.add(candidate.url)
    return true
  })
}
