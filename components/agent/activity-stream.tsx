"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { AgentEvent } from "./types"

const FILTERS = [
  { key: "all", label: "All" },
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

function glyph(event: AgentEvent): string {
  if (event.kind === "FINDING") return "◆"
  if (event.level === "SUCCESS") return "✓"
  if (event.level === "FAIL") return "✗"
  if (event.level === "EMPTY") return "○"
  if (event.level === "WARN") return "⚠"
  return "◇"
}

function matches(event: AgentEvent, filter: FilterKey): boolean {
  if (filter === "all") return true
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
    <div className="flex min-h-0 flex-col">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((entry) => (
            <button
              key={entry.key}
              onClick={() => setFilter(entry.key)}
              className={cn(
                "border px-2.5 py-1 text-[10px] tracking-[0.12em] uppercase transition-colors",
                filter === entry.key ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink",
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setPinned((value) => !value)}
          className={cn("text-[10px] tracking-[0.1em] uppercase", pinned ? "text-ink" : "text-ink-3")}
        >
          {pinned ? "Pinned to live" : "Pin to live"}
        </button>
      </div>
      <div
        ref={scrollRef}
        onScroll={(event) => {
          const element = event.currentTarget
          const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 40
          setPinned(nearBottom)
        }}
        className="max-h-[560px] min-h-[360px] overflow-y-auto border-t border-hairline"
      >
        {filtered.length === 0 ? (
          <p className="py-10 text-sm text-ink-3">Nothing yet in this filter.</p>
        ) : (
          <ol className="divide-y divide-hairline/60">
            {filtered.map((event) => {
              const failed = FAILED_KINDS.has(event.kind)
              const empty = EMPTY_KINDS.has(event.kind)
              const dimmed = event.kind === "SEARCH_SKIPPED_QUOTA"
              return (
                <li
                  key={`${event.seq}-${event.kind}`}
                  className={cn(
                    "grid grid-cols-[52px_16px_92px_1fr] items-start gap-2 py-1.5 font-mono text-[11px] leading-relaxed",
                    dimmed && "opacity-45",
                  )}
                >
                  <span className="text-ink-3">
                    {new Date(event.at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hour12: false,
                    })}
                  </span>
                  <span className={cn(failed && "font-bold")}>{glyph(event)}</span>
                  <span className="text-ink-2">{event.kind}</span>
                  <span
                    className={cn(
                      "text-ink-2",
                      empty && "italic",
                      failed && "font-semibold",
                      event.kind === "SEARCH_FAIL" && "line-through decoration-1",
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
