"use client"

import Link from "next/link"
import type { StatusPill } from "@/lib/run-status"
import { cn } from "@/lib/utils"

export function AgentStatusPill({ status }: { status: StatusPill }) {
  return (
    <Link
      href={status.href}
      className="hidden items-center gap-2 border border-hairline px-3 py-1.5 text-[11px] tracking-[0.08em] text-ink-2 transition-colors hover:border-ink hover:text-ink md:inline-flex"
      title={status.detail}
    >
      <span
        className={cn(
          "inline-block size-1.5 rounded-full",
          status.live ? "animate-pulse bg-ink" : "bg-ink-3",
        )}
      />
      {status.label}
    </Link>
  )
}
