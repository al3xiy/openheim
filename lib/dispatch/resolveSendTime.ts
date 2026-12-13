import type { Run } from "@/db/schema"

export type SendDecision = "never" | "wait" | "send now"

export type SendTimeRun = Pick<Run, "sendRequested" | "status" | "sendAt">

/**
 * Single source of truth for whether a prepared report should be emailed.
 * Blueprint 8.2.
 */
export function resolveSendTime(run: SendTimeRun, now: Date = new Date()): SendDecision {
  if (!run.sendRequested) return "never"
  if (run.status !== "READY") return "wait"
  if (run.sendAt == null) return "send now"
  if (run.sendAt.getTime() <= now.getTime()) return "send now"
  return "wait"
}
