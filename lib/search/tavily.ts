import { env } from "@/lib/env"
import type { SearchRequest, SearchResult } from "./types"

type TavilyResponse = {
  results?: {
    title?: string
    url?: string
    content?: string
    raw_content?: string | null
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
      search_depth: request.deep ? "advanced" : "basic",
      days: request.freshness === "week" ? 7 : 2,
      max_results: request.deep ? 10 : 8,
      include_answer: false,
      include_raw_content: true,
      include_domains: request.sites,
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    throw new Error(`tavily ${response.status}`)
  }
  const data = (await response.json()) as TavilyResponse
  return (data.results ?? [])
    .filter(
      (item): item is {
        url: string
        title?: string
        content?: string
        raw_content?: string | null
        published_date?: string
      } => Boolean(item.url),
    )
    .map((item) => ({
      title: item.title || item.url,
      url: item.url,
      snippet: item.content || "",
      rawContent: item.raw_content ?? undefined,
      publishedAt: item.published_date ?? null,
      provider: "tavily",
      source: "tavily",
    }))
}
