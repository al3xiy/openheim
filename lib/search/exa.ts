import { env } from "@/lib/env"
import type { SearchRequest, SearchResult } from "./types"

type ExaResponse = {
  results?: {
    title?: string
    url?: string
    text?: string
    publishedDate?: string
    highlights?: string[]
  }[]
}

export async function exaSearch(request: SearchRequest): Promise<SearchResult[]> {
  const response = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.EXA_API_KEY ?? "",
    },
    body: JSON.stringify({
      query: request.query,
      numResults: 8,
      type: "auto",
      category: request.freshness === "day" ? "news" : undefined,
      contents: {
        text: { maxCharacters: 1500 },
        highlights: { numSentences: 3, highlightsPerUrl: 2 },
      },
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    throw new Error(`exa ${response.status}`)
  }
  const data = (await response.json()) as ExaResponse
  return (data.results ?? [])
    .filter((item): item is { url: string; title?: string; text?: string; publishedDate?: string; highlights?: string[] } =>
      Boolean(item.url),
    )
    .map((item) => ({
      title: item.title || item.url,
      url: item.url,
      snippet: item.text || item.highlights?.join(" ") || "",
      highlights: item.highlights?.slice(0, 3),
      publishedAt: item.publishedDate ?? null,
      provider: "exa",
      source: "exa",
    }))
}
