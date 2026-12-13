"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/card"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { cancelSendAction, dispatchNowAction, researchOnlyAction, sendNowAction, stopRunAction } from "@/app/actions/run"
import { localParts } from "@/lib/time"
import { ActivityStream } from "./activity-stream"
import { FindingCard, type FindingPayload } from "./finding-card"
import { RunCounters } from "./run-counters"
import { StageRail } from "./stage-rail"
import type { AgentEvent, AgentRun, ConsoleSettings } from "./types"

const ACTIVE = new Set(["QUEUED", "RUNNING", "SENDING"])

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
  const [logOpen, setLogOpen] = useState(true)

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

  const stage = run.cursor?.stage ?? "PLAN"
  const prepared = Boolean(run.reportId) && ["READY", "SENDING", "SENT"].includes(run.status)
  const wasActivation = run.trigger === "ACTIVATION"

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => runAction(researchOnlyAction)} disabled={pending || active}>
            Research only
          </Button>
          <Button onClick={() => runAction(dispatchNowAction)} disabled={pending || active}>
            Run &amp; send
          </Button>
          {ACTIVE.has(run.status) ? (
            <Button variant="ghost" onClick={() => runAction(() => stopRunAction(run.id))} disabled={pending}>
              Stop
            </Button>
          ) : null}
          {run.reportId && run.status !== "SENT" ? (
            <SendTimeDialog
              settings={settings}
              triggerLabel="Change send time"
              targetRunId={run.id}
            />
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <span className="label-caps">{run.status.toLowerCase()}</span>
          <button onClick={downloadLog} className="text-[10px] tracking-[0.1em] text-ink-3 uppercase hover:text-ink">
            Download log (JSON)
          </button>
        </div>
      </div>

      <StageRail current={stage} status={run.status} stagesDone={run.cursor?.stagesDone ?? []} />

      {wasActivation && events.length ? (
        <p className="border-l border-ink pl-4 font-serif text-sm italic text-ink-2">
          Search started automatically at{" "}
          {localParts(new Date(run.startedAt), settings.timezone).timeLabel}.
        </p>
      ) : null}

      {run.error ? (
        <p className="border border-hairline p-4 text-sm text-ink-2">
          {run.error}
          {run.status === "FAILED" ? (
            <button
              className="ml-3 border-b border-ink text-xs"
              onClick={() => runAction(dispatchNowAction)}
              disabled={pending}
            >
              Start another run
            </button>
          ) : null}
        </p>
      ) : null}

      {prepared ? (
        <div className="border border-ink p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label-caps">
                {run.status === "SENT" ? "Sent" : run.status === "SENDING" ? "Sending" : "Report prepared"}
              </p>
              <p className="mt-1 display-title text-2xl">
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
                <Button asChild variant="outline">
                  <Link href={`/reports/${run.reportId}`}>Open report</Link>
                </Button>
              ) : null}
              {run.status === "READY" && run.sendRequested ? (
                <>
                  <Button onClick={() => runAction(() => sendNowAction(run.id))} disabled={pending}>
                    Send now
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => runAction(() => cancelSendAction(run.id))}
                    disabled={pending}
                  >
                    Cancel send
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <p className="label-caps">Activity</p>
            {replay ? <span className="text-[10px] text-ink-3 uppercase">Replay</span> : null}
          </div>
          <ActivityStream events={events} />
        </section>

        <section className="min-w-0 space-y-5">
          <RunCounters run={run} />
          <div className="flex items-center justify-between">
            <p className="label-caps">Findings arriving</p>
            <button
              onClick={() => setLogOpen((value) => !value)}
              className="text-[10px] tracking-[0.1em] text-ink-3 uppercase hover:text-ink"
            >
              {logOpen ? "Collapse" : "Expand"}
            </button>
          </div>
          {logOpen ? (
            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {findings.length === 0 ? (
                <p className="py-6 text-sm text-ink-3">Findings appear here as the analyst files them.</p>
              ) : (
                findings.map((finding, index) => (
                  <FindingCard key={`${finding.url ?? "finding"}-${index}`} finding={finding} />
                ))
              )}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
