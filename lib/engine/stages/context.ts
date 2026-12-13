import type { Settings, Run, SourceFeed, Topic, WatchEntity } from "@/db/schema"
import type { RunCursor, RunMetrics } from "../types"

export type StageEvent = {
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}

export type StageCtx = {
  run: Run
  settings: Settings
  topics: Topic[]
  entities: WatchEntity[]
  feeds: SourceFeed[]
  cursor: RunCursor
  metrics: RunMetrics
  deadline: number
  emit: (event: StageEvent) => Promise<void>
  persist: (cursor: RunCursor) => Promise<void>
  timeLeft: () => number
}

export type StageFn = (ctx: StageCtx) => Promise<boolean>

export function metricsOf(cursor: RunCursor | null): RunMetrics {
  return (
    cursor?.metrics ?? {
      queries: 0,
      sitesFound: 0,
      failures: 0,
      empties: 0,
      llmCalls: 0,
      tokens: 0,
    }
  )
}
