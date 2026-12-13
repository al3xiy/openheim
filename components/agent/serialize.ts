import type { Run, RunEvent, Settings } from "@/db/schema"
import type { AgentEvent, AgentRun, ConsoleSettings } from "./types"

export function serializeRun(run: Run): AgentRun {
  return {
    id: run.id,
    status: run.status,
    trigger: run.trigger,
    sendRequested: run.sendRequested,
    sendAt: run.sendAt ? run.sendAt.toISOString() : null,
    reportId: run.reportId,
    error: run.error,
    stats: run.stats,
    cursor: run.cursor as { stage?: string; stagesDone?: string[] } | null,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
  }
}

export type SerializedEvents = AgentEvent[]

export function serializeEvents(events: RunEvent[]): SerializedEvents {
  return events.map((event) => ({
    seq: event.seq,
    at: event.at.toISOString(),
    stage: event.stage,
    kind: event.kind,
    level: event.level,
    message: event.message,
    meta: (event.meta as Record<string, unknown> | null) ?? null,
  }))
}

export function consoleSettings(settings: Settings): ConsoleSettings {
  return {
    deliveryTimes: settings.deliveryTimes,
    leadMinutes: settings.leadMinutes,
    holdUntilDeliveryTime: settings.holdUntilDeliveryTime,
    timezone: settings.timezone,
    recipientEmail: settings.recipientEmail,
  }
}
