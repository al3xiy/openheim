import { env } from "@/lib/env"
import type { SearchRequest, SearchResult } from "./types"

type TavilyResponse = {
  results?: {
    title?: string
    url?: string
    content?: string
    published_date?: string
  }[]
}

export async function tavilySearch(request: SearchRequest): Promise<SearchResult[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.TAVILY_API_KEY}`,
    },
    body: JSON.stringify({
      api_key: env.TAVILY_API_KEY,
      query: request.query,
      topic: "news",
      search_depth: "basic",
      days: request.freshness === "week" ? 7 : 2,
      max_results: 8,
      include_answer: false,
      include_domains: request.sites,
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    throw new Error(`tavily ${response.status}`)
  }
  const data = (await response.json()) as TavilyResponse
  return (data.results ?? [])
    .filter((item): item is { url: string; title?: string; content?: string; published_date?: string } =>
      Boolean(item.url),
    )
    .map((item) => ({
      title: item.title || item.url,
      url: item.url,
      snippet: item.content || "",
      publishedAt: item.published_date ?? null,
      provider: "tavily",
      source: "tavily",
    }))
}
