"use client"

import Link from "next/link"
import type { StatusPill } from "@/lib/run-status"
import { cn } from "@/lib/utils"

function toneFor(status: StatusPill) {
  if (status.label.startsWith("Failed")) {
    return { badge: "border-rose-200 bg-rose-50 text-rose-700", dot: "bg-rose-500" }
  }
  if (status.label.startsWith("Sending") || status.label.startsWith("Queued")) {
    return { badge: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-500" }
  }
  if (status.label.startsWith("Sent") || status.label === "Research ready") {
    return { badge: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" }
  }
  if (status.live || status.label.startsWith("Searching") || status.label.startsWith("Analysing")) {
    return { badge: "border-primary/30 bg-accent text-primary", dot: "bg-primary" }
  }
  if (status.label === "Report ready") {
    return { badge: "border-primary/30 bg-accent text-primary", dot: "bg-primary" }
  }
  return { badge: "border-hairline bg-muted text-ink-3", dot: "bg-ink-3" }
}

export function AgentStatusPill({ status }: { status: StatusPill }) {
  const tone = toneFor(status)

  return (
    <Link
      href={status.href}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase transition-colors hover:brightness-[0.98] sm:px-3",
        tone.badge,
      )}
      title={status.detail}
    >
      <span className={cn("inline-block size-1.5 rounded-full", tone.dot, status.live && "animate-pulse")} />
      <span className="hidden max-w-[160px] truncate sm:inline">{status.label}</span>
    </Link>
  )
}
