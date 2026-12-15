import type { z } from "zod"
import type { StageName } from "./constants"
import type { FunnelReport } from "./funnel"

export type Candidate = {
  url: string
  title: string
  source: string
  author?: string | null
  publishedAt?: string | null
  excerpt?: string
  engagement?: Record<string, unknown>
  topic?: string
  adapter?: string
  via: "search" | "feed" | "keyless"
  provider?: string
  rawContent?: string
  highlights?: string[]
  windowLabel?: "today" | "past_48h"
}

export type PlannedQuery = {
  q: string
  topic: string
  prefer?: "serper" | "tavily" | "exa"
}

export type PlannedFeedTask = {
  feedId: string
  kind: "RSS" | "YOUTUBE" | "REDDIT" | "HN" | "GITHUB" | "HF" | "ARXIV"
  name: string
  url: string | null
}

export type RunMetrics = {
  queries: number
  sitesFound: number
  failures: number
  empties: number
  llmCalls: number
  tokens: number
}

export type RunCursor = {
  stage: StageName
  stagesDone: StageName[]
  funnel?: FunnelReport
  windowHours?: number
  filterApplied?: boolean
  allSites?: Candidate[]
  filteredSites?: Candidate[]
  analyzedUrls?: string[]
  topicFindings?: Record<string, number>
  searchCredits?: number
  agentMessages?: import("@/lib/llm/tools").AgentMessage[]
  agentStep?: number
  agentDone?: boolean
  agentErrorCount?: number
  agentNoTool?: number
  agentFallback?: boolean
  agentGaps?: string[]
  agentCandidates?: Record<string, Candidate>
  reflectionRounds?: number
  criticVerdict?: string
  lastCoverage?: string
  nextStageOverride?: StageName
  researchItemId?: string
  reportItemCount?: number
  reportSectionCount?: number
  seedQueries?: string[]
  plan?: {
    queries: PlannedQuery[]
    feeds: PlannedFeedTask[]
    generatedAt: string
    offline?: boolean
  }
  collectQueue?: { searches: PlannedQuery[]; feeds: PlannedFeedTask[] }
  sites?: Candidate[]
  extractIndex?: number
  candidates?: Candidate[]
  shortlist?: Candidate[]
  articleIds?: Record<string, string>
  analyzeIndex?: number
  findings?: number
  thin?: boolean
  searchOffline?: boolean
  llmCalls?: number
  coverage?: string[]
  reportDraft?: unknown
  reportId?: string
  metrics?: RunMetrics
  failure?: string
  cancelled?: boolean
}

export type StageResult = {
  done: boolean
  cursor: RunCursor
  message?: string
}

export type LlmEventSink = (event: {
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}) => Promise<void>

export const jsonRecordSchema = (schema: z.ZodTypeAny) => schema
