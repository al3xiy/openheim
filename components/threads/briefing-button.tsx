"use client"

import { useState, useTransition } from "react"
import { Sparkles } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { ThreadsBriefing } from "@/lib/threads-briefing"

type BriefingState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; briefing: ThreadsBriefing; model: string }
  | { status: "error"; message: string }

/**
 * One on-demand AI read across everything filed. The server builds the
 * deterministic threads first and the model interprets only those
 * aggregates (see /api/threads/briefing) — nothing new is invented.
 */
export function BriefingButton() {
  const [state, setState] = useState<BriefingState>({ status: "idle" })
  const [pending, startTransition] = useTransition()
  const busy = pending || state.status === "loading"

  function generate() {
    setState({ status: "loading" })
    startTransition(async () => {
      try {
        const response = await fetch("/api/threads/briefing", { method: "POST" })
        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean
          error?: string
          briefing?: ThreadsBriefing
          model?: string
        }
        if (!response.ok || !data.ok || !data.briefing) {
          throw new Error(data.error ?? "The briefing could not be generated")
        }
        setState({ status: "done", briefing: data.briefing, model: data.model ?? "" })
        toast.success("Thread briefing ready")
      } catch (error) {
        const message = error instanceof Error ? error.message : "The briefing could not be generated"
        setState({ status: "error", message })
        toast.error(message)
      }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={busy}>
          <Sparkles className="size-3.5" strokeWidth={1.5} />
          {busy ? "Reading between the lines…" : "Generate AI briefing"}
        </Button>
        <p className="text-xs text-ink-3">
          Reads across all filed reports and findings. One smart-model call, nothing is sent or saved.
        </p>
      </div>

      {state.status === "error" ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {state.message}
        </p>
      ) : null}

      {state.status === "done" ? (
        <div className="space-y-5 rounded-xl border border-primary/30 bg-accent/50 p-5">
          <p className="label-caps text-primary">
            Thread briefing{state.model ? ` · ${state.model}` : ""}
          </p>
          <div>
            <h3 className="font-serif text-lg text-ink">Where AI is heading</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{state.briefing.whereAiIsHeading}</p>
          </div>
          <div>
            <h3 className="font-serif text-lg text-ink">What the decision makers are doing</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{state.briefing.decisionMakers}</p>
          </div>
          <div>
            <h3 className="font-serif text-lg text-ink">Market niches surfacing</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-2">{state.briefing.marketNiches}</p>
          </div>
          <div>
            <h3 className="font-serif text-lg text-ink">Watch next</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-2">
              {state.briefing.watchNext.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}
