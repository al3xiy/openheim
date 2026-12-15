"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { AgentEvent } from "./types"

const FILTERS = [
  { key: "all", label: "All" },
  { key: "reasoning", label: "Reasoning" },
  { key: "found", label: "Found" },
  { key: "failed", label: "Failed" },
  { key: "empty", label: "Empty" },
] as const

type FilterKey = (typeof FILTERS)[number]["key"]

const FOUND_KINDS = new Set([
  "SITE_FOUND",
  "SEARCH_OK",
  "FEED_OK",
  "FINDING",
  "FETCH_OK",
  "EDITION_READY",
  "EMAIL_SENT",
])
const FAILED_KINDS = new Set([
  "SEARCH_FAIL",
  "FEED_FAIL",
  "FETCH_FAIL",
  "FINDING_FAIL",
  "MODEL_FALLBACK",
  "MODEL_DISABLED",
  "RATE_LIMITED",
  "VALIDATION_REPAIR",
  "EMAIL_FAIL",
  "RUN_FAIL",
])
const EMPTY_KINDS = new Set(["SEARCH_EMPTY", "FEED_EMPTY"])
const REASONING_KINDS = new Set([
  "AGENT_THOUGHT",
  "TOOL_CALL",
  "TOOL_RESULT",
  "COVERAGE_UPDATE",
  "CRITIC_VERDICT",
  "REFLECTION_START",
  "DISCARDED",
])

function glyph(event: AgentEvent): string {
  if (event.kind === "FINDING") return "◆"
  if (event.kind === "AGENT_THOUGHT") return "…"
  if (event.kind === "TOOL_CALL") return "→"
  if (event.kind === "TOOL_RESULT") return "←"
  if (event.kind === "CRITIC_VERDICT") return "⚖"
  if (event.kind === "REFLECTION_START") return "↻"
  if (event.kind === "COVERAGE_UPDATE") return "▦"
  if (event.kind === "DISCARDED") return "⊘"
  if (event.level === "SUCCESS") return "✓"
  if (event.level === "FAIL") return "✗"
  if (event.level === "EMPTY") return "○"
  if (event.level === "WARN") return "⚠"
  return "◇"
}

function glyphColor(event: AgentEvent): string {
  if (event.level === "SUCCESS") return "text-emerald-600"
  if (event.level === "FAIL") return "text-rose-600"
  if (event.level === "EMPTY") return "text-slate-400"
  if (event.level === "WARN") return "text-amber-600"
  if (event.kind === "FINDING") return "text-violet-600"
  return "text-blue-600"
}

function matches(event: AgentEvent, filter: FilterKey): boolean {
  if (filter === "all") return true
  if (filter === "reasoning") return REASONING_KINDS.has(event.kind)
  if (filter === "found") return FOUND_KINDS.has(event.kind)
  if (filter === "empty") return EMPTY_KINDS.has(event.kind) || event.level === "EMPTY"
  return FAILED_KINDS.has(event.kind) || event.level === "FAIL"
}

export function ActivityStream({ events }: { events: AgentEvent[] }) {
  const [filter, setFilter] = useState<FilterKey>("all")
  const [pinned, setPinned] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => events.filter((event) => matches(event, filter)), [events, filter])

  useEffect(() => {
    if (pinned && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [filtered.length, pinned])

  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((entry) => (
            <button
              key={entry.key}
              onClick={() => setFilter(entry.key)}
              className={cn(
                "rounded-xl border px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase transition-colors",
                filter === entry.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-transparent text-ink-3 hover:bg-muted hover:text-ink",
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setPinned((value) => !value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase",
            pinned
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-hairline text-ink-3",
          )}
        >
          <span className={cn("size-1.5 rounded-full", pinned ? "animate-pulse bg-emerald-500" : "bg-ink-3")} />
          {pinned ? "Live" : "Paused"}
        </button>
      </div>

      <div ref={scrollRef} className="max-h-[600px] min-h-[420px] overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-4 py-12 text-sm text-ink-3">Nothing yet in this filter.</p>
        ) : (
          <ol className="divide-y divide-hairline/70">
            {filtered.map((event) => {
              const failed = FAILED_KINDS.has(event.kind)
              const empty = EMPTY_KINDS.has(event.kind)
              const dimmed = event.kind === "SEARCH_SKIPPED_QUOTA"
              return (
                <li
                  key={`${event.seq}-${event.kind}`}
                  className={cn(
                    "grid grid-cols-[54px_18px_112px_minmax(0,1fr)] items-start gap-3 px-4 py-2.5 font-mono text-[11px] leading-relaxed",
                    dimmed && "opacity-45",
                  )}
                >
                  <span className="pt-0.5 text-[10px] text-ink-3 tabular-nums">
                    {new Date(event.at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hour12: false,
                    })}
                  </span>
                  <span className={cn("pt-0.5", glyphColor(event))}>{glyph(event)}</span>
                  <span className="truncate pt-0.5 text-[10px] tracking-[0.02em] text-ink-2" title={event.kind}>
                    {event.kind}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 break-words text-ink-2",
                      empty && "italic text-ink-3",
                      failed && "font-semibold text-rose-700",
                      event.kind === "SEARCH_FAIL" && "line-through decoration-rose-300",
                    )}
                  >
                    {event.message}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}
