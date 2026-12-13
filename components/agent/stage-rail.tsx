"use client"

import { STAGES, STAGE_LABELS } from "@/lib/engine/constants"
import { cn } from "@/lib/utils"

export function StageRail({
  current,
  status,
  stagesDone,
}: {
  current: string
  status: string
  stagesDone: string[]
}) {
  const currentIndex = STAGES.indexOf(current as (typeof STAGES)[number])
  const doneIndex = status === "SENT" ? STAGES.length - 1 : status === "READY" ? STAGES.length - 2 : currentIndex

  return (
    <div className="space-y-3">
      <div className="flex w-full items-end gap-1" aria-label="Run progress">
        {STAGES.map((stage, index) => {
          const complete = stagesDone.includes(stage) || index < doneIndex
          const active = index === doneIndex && status !== "READY" && status !== "SENT"
          return (
            <div key={stage} className="flex-1">
              <div
                className={cn(
                  "h-1 w-full rounded-full",
                  complete || active ? "bg-primary" : "bg-hairline",
                  active && "animate-pulse",
                )}
              />
              <p
                className={cn(
                  "mt-2 hidden text-[9px] tracking-[0.12em] uppercase md:block",
                  active ? "text-primary" : "text-ink-3",
                )}
              >
                {STAGE_LABELS[stage]}
              </p>
            </div>
          )
        })}
      </div>
      <div className="flex items-center justify-between text-[10px] text-ink-3 md:hidden">
        <span>{current}</span>
        <span>{Math.min(doneIndex + 1, STAGES.length)} / {STAGES.length}</span>
      </div>
    </div>
  )
}
