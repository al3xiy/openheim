"use client"

import { usePathname } from "next/navigation"
import { PanelLeft, Menu } from "lucide-react"

import type { ShellState } from "@/lib/shell-data"
import { AgentStatusPill } from "./agent-status-pill"
import { ActivateSwitch } from "./activate-switch"
import { CommandPalette } from "./command-palette"
import { SendTimeDialog } from "./send-time-dialog"

function titleFor(pathname: string): string {
  if (pathname === "/") return "Overview"
  const segment = pathname.split("/").filter(Boolean)[0]
  return segment
    ? segment.replace(/-/g, " ").replace(/^\w/, (char) => char.toUpperCase())
    : "Overview"
}

export function TopBar({
  state,
  onToggleCollapse,
  onOpenMobile,
}: {
  state: ShellState
  onToggleCollapse: () => void
  onOpenMobile: () => void
}) {
  const pathname = usePathname()
  const isLive = state.status.live

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-hairline bg-paper px-3 sm:px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          className="hidden lg:inline-flex"
          onClick={onToggleCollapse}
          aria-label="Toggle sidebar"
        >
          <PanelLeft className="size-4 text-ink-3" strokeWidth={1.25} />
        </button>
        <button className="lg:hidden" onClick={onOpenMobile} aria-label="Open menu">
          <Menu className="size-5" strokeWidth={1.25} />
        </button>
        <span className="label-caps">{titleFor(pathname)}</span>
        {state.status.live ? (
          <span className="hidden rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[9px] font-semibold tracking-[0.1em] text-blue-700 uppercase sm:inline-flex">
            live
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <AgentStatusPill status={state.status} />
        <SendTimeDialog
          settings={state.settings}
          triggerLabel={`Send time${isLive ? "" : ` · ${state.settings.deliveryTimes[0] ? `Daily ${state.settings.deliveryTimes[0]}` : "manual"}`}`}
          className="hidden sm:inline-flex"
        />
        <ActivateSwitch active={state.settings.active} />
        <CommandPalette />
      </div>
    </header>
  )
}
