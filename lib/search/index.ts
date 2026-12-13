import { env } from "@/lib/env"
import { acquireSearchQuota } from "./governor"
import { exaSearch } from "./exa"
import { serperSearch } from "./serper"
import { tavilySearch } from "./tavily"
import type { SearchProviderName, SearchRequest, SearchResult } from "./types"

export type SearchEmit = (event: {
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}) => void | Promise<void>

const providers: Record<
  SearchProviderName,
  { available: () => boolean; run: (request: SearchRequest) => Promise<SearchResult[]> }
> = {
  tavily: { available: () => Boolean(env.TAVILY_API_KEY), run: tavilySearch },
  exa: { available: () => Boolean(env.EXA_API_KEY), run: exaSearch },
  serper: { available: () => Boolean(env.SERPER_API_KEY), run: serperSearch },
}

function candidateOrder(request: SearchRequest): SearchProviderName[] {
  const configured = (Object.keys(providers) as SearchProviderName[]).filter((name) =>
    providers[name].available(),
  )
  const xQuery = /site:x\.com/i.test(request.query)
  const preferred: SearchProviderName[] = xQuery ? ["serper", "tavily", "exa"] : ["tavily", "exa", "serper"]
  if (request.prefer) {
    const rest = preferred.filter((name) => name !== request.prefer)
    return [request.prefer, ...rest].filter((name) => configured.includes(name))
  }
  return preferred.filter((name) => configured.includes(name))
}

export function hasSearchProvider(): boolean {
  return (Object.keys(providers) as SearchProviderName[]).some((name) => providers[name].available())
}

export type SearchOutcome = {
  results: SearchResult[]
  provider: SearchProviderName | null
  offline: boolean
  skippedByQuota: boolean
}

export async function searchWeb(
  request: SearchRequest,
  options: { dailyBudget: number; emit: SearchEmit },
): Promise<SearchOutcome> {
  const order = candidateOrder(request)
  if (order.length === 0) {
    await options.emit({
      kind: "SEARCH_FAIL",
      level: "EMPTY",
      message: `web search offline · "${request.query}" · no provider configured`,
      meta: { query: request.query, offline: true },
    })
    return { results: [], provider: null, offline: true, skippedByQuota: false }
  }

  let skippedByQuota = false
  for (const provider of order) {
    const quota = await acquireSearchQuota(provider, options.dailyBudget)
    if (!quota.allowed) {
      skippedByQuota = true
      await options.emit({
        kind: "SEARCH_SKIPPED_QUOTA",
        level: "WARN",
        message: `${provider} · skipped · ${quota.reason === "daily" ? "daily budget spent" : "monthly allowance reserve"}`,
        meta: { provider, query: request.query, reason: quota.reason },
      })
      continue
    }
    await options.emit({
      kind: "SEARCH_START",
      level: "INFO",
      message: `${provider} · "${request.query}"`,
      meta: { provider, query: request.query },
    })
    try {
      const results = await providers[provider].run(request)
      if (results.length === 0) {
        await options.emit({
          kind: "SEARCH_EMPTY",
          level: "EMPTY",
          message: `${provider} · "${request.query}" · no results`,
          meta: { provider, query: request.query },
        })
        continue
      }
      await options.emit({
        kind: "SEARCH_OK",
        level: "SUCCESS",
        message: `${provider} · "${request.query}" · ${results.length} results`,
        meta: { provider, query: request.query, count: results.length },
      })
      return { results, provider, offline: false, skippedByQuota: false }
    } catch (error) {
      await options.emit({
        kind: "SEARCH_FAIL",
        level: "FAIL",
        message: `${provider} · "${request.query}" · ${error instanceof Error ? error.message : "failed"}`,
        meta: { provider, query: request.query },
      })
    }
  }
  return { results: [], provider: null, offline: false, skippedByQuota }
}
