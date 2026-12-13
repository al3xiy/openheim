import { env } from "@/lib/env"
import type { SearchRequest, SearchResult } from "./types"

type SerperResponse = {
  organic?: {
    title?: string
    link?: string
    snippet?: string
    date?: string
    source?: string
  }[]
}

export async function serperSearch(request: SearchRequest): Promise<SearchResult[]> {
  const response = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-KEY": env.SERPER_API_KEY ?? "",
    },
    body: JSON.stringify({
      q: request.query,
      num: 8,
      tbs: request.freshness === "week" ? "qdr:w" : "qdr:d",
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) {
    throw new Error(`serper ${response.status}`)
  }
  const data = (await response.json()) as SerperResponse
  return (data.organic ?? [])
    .filter((item): item is { link: string; title?: string; snippet?: string; date?: string; source?: string } =>
      Boolean(item.link),
    )
    .map((item) => ({
      title: item.title || item.link,
      url: item.link,
      snippet: item.snippet || "",
      publishedAt: item.date ?? null,
      provider: "serper",
      source: item.source || "serper",
    }))
}
