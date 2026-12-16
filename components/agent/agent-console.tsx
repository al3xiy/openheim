"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState, HairlineCard } from "@/components/ui/card"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { cancelSendAction, dispatchNowAction, researchOnlyAction, sendNowAction, stopRunAction } from "@/app/actions/run"
import { localParts } from "@/lib/time"
import { ActivityStream } from "./activity-stream"
import { FindingCard, type FindingPayload } from "./finding-card"
import { FunnelBreakdowns, FunnelTable } from "./funnel-table"
import { StageRail } from "./stage-rail"
import type { AgentEvent, AgentRun, ConsoleSettings } from "./types"

const ACTIVE = new Set(["QUEUED", "RUNNING", "SENDING"])

function statusVariant(status: string): "default" | "success" | "warning" | "danger" | "info" | "muted" {
  if (status === "FAILED") return "danger"
  if (status === "SENT") return "success"
  if (status === "READY") return "info"
  if (status === "SENDING") return "warning"
  if (status === "RUNNING" || status === "QUEUED") return "default"
  return "muted"
}

export function AgentConsole({
  initialRun,
  initialEvents,
  settings,
  replay = false,
}: {
  initialRun: AgentRun | null
  initialEvents: AgentEvent[]
  settings: ConsoleSettings
  replay?: boolean
}) {
  const router = useRouter()
  const [run, setRun] = useState<AgentRun | null>(initialRun)
  const [events, setEvents] = useState<AgentEvent[]>(initialEvents)
  const [pending, startTransition] = useTransition()
  const seqRef = useRef(initialEvents.at(-1)?.seq ?? 0)
  const pokingRef = useRef(false)
  const [findingsOpen, setFindingsOpen] = useState(true)

  const active = run ? ACTIVE.has(run.status) : false
  const runId = run?.id

  useEffect(() => {
    if (!runId || replay) return
    let cancelled = false
    let ticks = 0

    const interval = setInterval(async () => {
      if (cancelled) return
      ticks += 1
      try {
        const response = await fetch(`/api/runs/${runId}/events?after=${seqRef.current}`, {
          cache: "no-store",
        })
        if (response.ok) {
          const data = (await response.json()) as { run: AgentRun; events: AgentEvent[] }
          if (cancelled) return
          setRun(data.run)
          if (data.events.length) {
            seqRef.current = data.events.at(-1)!.seq
            setEvents((current) => [...current, ...data.events])
          }
        }
      } catch {
        // Offline or restarting; the next tick retries.
      }
      if (ticks % 3 === 0 && !pokingRef.current) {
        pokingRef.current = true
        try {
          await fetch(`/api/runs/${runId}/advance`, { method: "POST", cache: "no-store" })
        } catch {
          // ticker fallback
        } finally {
          pokingRef.current = false
        }
      }
    }, active ? 1_500 : 5_000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [runId, active, replay])

  const findings = useMemo(() => {
    return events
      .filter((event) => event.kind === "FINDING")
      .map((event) => event.meta as FindingPayload)
      .filter((finding) => Boolean(finding?.title))
  }, [events])

  function runAction(action: () => Promise<{ ok: boolean; message?: string }>) {
    startTransition(async () => {
      const result = await action()
      if (result.ok) toast.success(result.message ?? "Done")
      else toast.error(result.message ?? "Could not complete")
      router.refresh()
    })
  }

  function downloadLog() {
    if (!run) return
    const payload = { run, events }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `openheim-run-${run.id}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (!run) {
    return (
      <EmptyState
        title="The desk is quiet."
        detail="There is no run yet. Start a research run, or turn Activate on to let the schedule take over."
        action={
          <div className="flex gap-2">
            <Button onClick={() => runAction(researchOnlyAction)} disabled={pending} variant="outline">
              Research only
            </Button>
            <Button onClick={() => runAction(dispatchNowAction)} disabled={pending}>
              Run &amp; send
            </Button>
          </div>
        }
      />
    )
  }

  const stage = run.cursor?.stage ?? "AGENT"
  const prepared = Boolean(run.reportId) && ["READY", "SENDING", "SENT"].includes(run.status)
  const wasActivation = run.trigger === "ACTIVATION"
  const started = localParts(new Date(run.startedAt), settings.timezone)
  const stats = run.stats

  return (
    <div className="space-y-6">
      <FunnelTable funnel={stats?.funnel} />

      <HairlineCard className="overflow-hidden p-0">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusVariant(run.status)}>{run.status.toLowerCase()}</Badge>
              <Badge variant="outline">{run.trigger.toLowerCase()}</Badge>
              <span className="font-mono text-[10px] text-ink-3">#{run.id.slice(0, 8)}</span>
              {replay ? <Badge variant="muted">replay</Badge> : null}
            </div>
            <p className="display-title mt-3 text-3xl sm:text-4xl">
              {run.status === "SENT" ? (
                <>
                  Edition <span className="text-primary">delivered.</span>
                </>
              ) : run.status === "READY" ? (
                <>
                  Report <span className="text-primary">prepared.</span>
                </>
              ) : active ? (
                <>
                  The desk is <span className="text-primary">working.</span>
                </>
              ) : (
                "Run complete."
              )}
            </p>
            <p className="mt-1 text-xs text-ink-3">
              Started {started.humanShort} at {started.timeLabel} ·{" "}
              <span className="font-medium text-primary">stage {stage.toLowerCase()}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => runAction(researchOnlyAction)} disabled={pending || active}>
              Research only
            </Button>
            <Button size="sm" onClick={() => runAction(dispatchNowAction)} disabled={pending || active}>
              Run &amp; send
            </Button>
            {ACTIVE.has(run.status) ? (
              <Button variant="destructive" size="sm" onClick={() => runAction(() => stopRunAction(run.id))} disabled={pending}>
                Stop
              </Button>
            ) : null}
            {run.reportId && run.status !== "SENT" && run.sendRequested ? (
              <SendTimeDialog settings={settings} triggerLabel="Change send time" targetRunId={run.id} />
            ) : null}
            <Button variant="ghost" size="sm" onClick={downloadLog}>
              Download log
            </Button>
          </div>
        </div>

        <div className="space-y-5 p-5">
          <StageRail current={stage} status={run.status} stagesDone={run.cursor?.stagesDone ?? []} />
          <div className="grid grid-cols-2 gap-4 border-t border-hairline pt-4 sm:grid-cols-4">
            <MiniStat label="Sites found" value={stats?.sitesFound ?? 0} />
            <MiniStat label="Queries" value={stats?.queries ?? 0} />
            <MiniStat label="LLM calls" value={stats?.llmCalls ?? 0} />
            <MiniStat label="Failures" value={stats?.failures ?? 0} tone={(stats?.failures ?? 0) > 0 ? "danger" : "muted"} />
          </div>
        </div>
      </HairlineCard>

      {wasActivation && events.length ? (
        <p className="border-l-2 border-primary pl-3 text-sm italic text-ink-2">
          Search started automatically at {started.timeLabel}. No click was needed.
        </p>
      ) : null}

      {run.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <span>{run.error}</span>
          {run.status === "FAILED" ? (
            <Button variant="outline" size="sm" onClick={() => runAction(dispatchNowAction)} disabled={pending}>
              Start another run
            </Button>
          ) : null}
        </div>
      ) : null}

      {prepared ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-accent/60 p-4">
          <div>
            <Badge variant={run.status === "SENT" ? "success" : "info"}>
              {run.status === "SENT" ? "Sent" : run.status === "SENDING" ? "Sending" : "Report prepared"}
            </Badge>
            <p className="mt-2 font-serif text-lg">
              {run.status === "SENT"
                ? `Sent to ${settings.recipientEmail ?? "your inbox"}${
                    run.finishedAt ? ` · ${localParts(new Date(run.finishedAt), settings.timezone).timeLabel}` : ""
                  }`
                : run.sendAt
                  ? `Sending at ${localParts(new Date(run.sendAt), settings.timezone).timeLabel}`
                  : "Sending now"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {run.reportId ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/reports/${run.reportId}`}>Open report</Link>
              </Button>
            ) : null}
            {run.status === "READY" && run.sendRequested ? (
              <>
                <Button size="sm" onClick={() => runAction(() => sendNowAction(run.id))} disabled={pending}>
                  Send now
                </Button>
                <Button variant="ghost" size="sm" onClick={() => runAction(() => cancelSendAction(run.id))} disabled={pending}>
                  Cancel send
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <p className="label-caps">Live activity</p>
            <span className="font-mono text-[10px] text-ink-3">{events.length} events</span>
          </div>
          <ActivityStream events={events} />
        </section>

        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <p className="label-caps">Findings</p>
            <button
              onClick={() => setFindingsOpen((value) => !value)}
              className="text-[10px] tracking-[0.1em] text-ink-3 uppercase hover:text-primary"
            >
              {findingsOpen ? "Collapse" : "Expand"}
            </button>
          </div>
          {findingsOpen ? (
            <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
              {findings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-hairline p-6 text-center">
                  <p className="text-sm text-ink-3">Findings appear here as the analyst files them.</p>
                </div>
              ) : (
                findings.map((finding, index) => (
                  <FindingCard key={`${finding.url ?? "finding"}-${index}`} finding={finding} />
                ))
              )}
            </div>
          ) : null}
        </section>
      </div>

      <FunnelBreakdowns funnel={stats?.funnel} />
    </div>
  )
}

function MiniStat({ label, value, tone = "muted" }: { label: string; value: number; tone?: "muted" | "danger" }) {
  return (
    <div>
      <p className={`font-mono text-xl leading-none ${tone === "danger" ? "text-rose-600" : "text-ink"}`}>{value}</p>
      <p className="mt-1 text-[9px] tracking-[0.12em] text-ink-3 uppercase">{label}</p>
    </div>
  )
}
