import type { Run, Settings } from "@/db/schema"
import { localParts } from "./time"

export type StatusPill = {
  label: string
  detail?: string
  href: string
  live: boolean
}

export function describeRun(run: Run | null, settings: Settings): StatusPill {
  if (!run) {
    const next = settings.deliveryTimes[0]
    return {
      label: "Idle",
      detail: next ? `next report at ${next}` : undefined,
      href: "/agent",
      live: false,
    }
  }
  switch (run.status) {
    case "QUEUED":
      return { label: "Queued", detail: "waiting for the desk", href: `/agent`, live: true }
    case "RUNNING": {
      const stage = String((run.cursor as { stage?: string } | null)?.stage ?? "AGENT")
      const found = run.stats?.sitesFound ?? 0
      const label =
        stage === "AGENT" || stage === "COLLECT"
          ? `Researching · ${found} sources`
          : stage === "ANALYZE"
            ? "Analysing"
            : stage === "SYNTHESIZE"
              ? "Writing"
              : stage === "CRITIC"
                ? "Critiquing"
                : stage === "EXTRACT"
                  ? "Reading"
                  : "Working"
      return { label, detail: stage, href: "/agent", live: true }
    }
    case "READY":
      if (run.sendRequested && run.sendAt) {
        return {
          label: `Sending at ${localParts(run.sendAt, settings.timezone).timeLabel}`,
          href: "/agent",
          live: false,
        }
      }
      if (run.sendRequested) return { label: "Report ready", href: "/agent", live: false }
      return { label: "Research ready", href: "/agent", live: false }
    case "SENDING":
      return { label: "Sending", href: "/agent", live: true }
    case "SENT":
      return {
        label: `Sent ${run.finishedAt ? localParts(run.finishedAt, settings.timezone).timeLabel : ""}`.trim(),
        href: run.reportId ? `/reports/${run.reportId}` : "/agent",
        live: false,
      }
    case "FAILED":
      return { label: "Failed", detail: run.error ?? undefined, href: "/agent", live: false }
    case "CANCELLED":
      return { label: "Stopped", href: "/agent", live: false }
    default:
      return { label: "Idle", href: "/agent", live: false }
  }
}
