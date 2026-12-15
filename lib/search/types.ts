export type SearchFreshness = "day" | "week"

export type SearchResult = {
  title: string
  url: string
  snippet: string
  publishedAt?: string | null
  provider: string
  source: string
  rawContent?: string
  highlights?: string[]
}

export type SearchRequest = {
  query: string
  freshness?: SearchFreshness
  sites?: string[]
  prefer?: "serper" | "tavily" | "exa"
  deep?: boolean
}

export type SearchProviderName = "serper" | "tavily" | "exa"

export type SearchFn = (request: SearchRequest) => Promise<{
  results: SearchResult[]
  provider: SearchProviderName
  error?: string
  skipped?: boolean
}>
