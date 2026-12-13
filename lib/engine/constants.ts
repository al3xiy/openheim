export const STAGES = [
  "PLAN",
  "COLLECT",
  "EXTRACT",
  "SCORE",
  "ANALYZE",
  "SYNTHESIZE",
  "CURATE",
  "RENDER",
  "SEND",
] as const

export type StageName = (typeof STAGES)[number]

export const STAGE_LABELS: Record<StageName, string> = {
  PLAN: "Planning",
  COLLECT: "Collecting sources",
  EXTRACT: "Reading articles",
  SCORE: "Ranking",
  ANALYZE: "Analysing",
  SYNTHESIZE: "Writing the edition",
  CURATE: "Filing actions",
  RENDER: "Rendering",
  SEND: "Sending",
}

export const LEASE_MINUTES = 5
export const ADVANCE_BUDGET_MS = 240_000
export const MAX_LLM_CALLS_PER_RUN = 40
export const THIN_REPORT_THRESHOLD = 8
export const MAX_EXCERPT_CHARS = 6_000
export const ANALYST_BATCH_SIZE = 4
export const ANALYZE_LIMIT = 16
export const ARTICLE_EXCERPT_IN_PROMPT = 700
