import type { FunnelReport } from "@/lib/engine/funnel"

export type AgentRun = {
  id: string
  status: string
  trigger: string
  sendRequested: boolean
  sendAt: string | null
  reportId: string | null
  error: string | null
  stats: {
    queries: number
    sitesFound: number
    failures: number
    empties: number
    llmCalls: number
    tokens: number
    funnel?: FunnelReport
  } | null
  cursor: { stage?: string; stagesDone?: string[] } | null
  startedAt: string
  finishedAt: string | null
}

export type AgentEvent = {
  seq: number
  at: string
  stage: string
  kind: string
  level: string
  message: string
  meta: Record<string, unknown> | null
}

export type ConsoleSettings = {
  deliveryTimes: string[]
  leadMinutes: number
  holdUntilDeliveryTime: boolean
  timezone: string
  recipientEmail: string | null
}
