export const STAGES = [
  "AGENT",
  "EXTRACT",
  "SCORE",
  "ANALYZE",
  "SYNTHESIZE",
  "CRITIC",
  "CURATE",
  "RENDER",
  "SEND",
] as const

export type StageName = (typeof STAGES)[number]

export const STAGE_LABELS: Record<StageName, string> = {
  AGENT: "Researching",
  EXTRACT: "Reading articles",
  SCORE: "Ranking",
  ANALYZE: "Analysing",
  SYNTHESIZE: "Writing the edition",
  CRITIC: "Critic pass",
  CURATE: "Filing actions",
  RENDER: "Rendering",
  SEND: "Sending",
}

export const LEASE_MINUTES = 5
export const ADVANCE_BUDGET_MS = 240_000
export const MAX_LLM_CALLS_PER_RUN = 80
export const MAX_LLM_TOKENS_PER_RUN = 140_000
export const MAX_RUN_WALL_MS = 20 * 60_000
export const MAX_SEARCH_CREDITS_PER_RUN = 60
export const MAX_AGENT_STEPS = 40
export const MAX_AGENT_WALL_MS = 10 * 60_000
export const THIN_REPORT_THRESHOLD = 18
export const MAX_EXCERPT_CHARS = 6_000
export const ANALYST_BATCH_SIZE = 4
export const ANALYZE_LIMIT = 28
export const ARTICLE_EXCERPT_IN_PROMPT = 700
export const DEEP_READ_TOP = 10
export const DEEP_READ_EXCERPT_CHARS = 2_200
export const PRIMARY_WINDOW_HOURS = 36
export const MAX_WINDOW_HOURS = 48
export const MIN_CANDIDATES = 60
export const MIN_ANALYZED = 25
export const MIN_FINDINGS = 18
export const REPORT_MIN_ITEMS = 14
export const REPORT_MAX_ITEMS = 20
export const MIN_SECTIONS = 5
export const TOPIC_QUOTA_MIN = 4
export const FALLBACK_ANALYZE_LIMIT = 16
