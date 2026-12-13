"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { moveTechRingAction } from "@/app/actions/work"
import type { ActionItem } from "@/db/schema"

const RINGS = ["ADOPT", "TRIAL", "ASSESS", "HOLD"] as const

export function RadarBoard({ entries }: { entries: ActionItem[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function move(id: string, ring: (typeof RINGS)[number]) {
    startTransition(async () => {
      const result = await moveTechRingAction(id, ring)
      if (result.ok) toast.success(result.message ?? "Moved")
      else toast.error(result.message ?? "Could not move")
      router.refresh()
    })
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
      {RINGS.map((ring) => {
        const items = entries.filter((entry) => entry.ring === ring)
        return (
          <section key={ring} className="border-t border-ink pt-4">
            <div className="mb-4 flex items-baseline justify-between">
              <p className="label-caps">{ring}</p>
              <span className="font-mono text-xs text-ink-3">{items.length}</span>
            </div>
            <div className="space-y-3">
              {items.length === 0 ? (
                <p className="text-xs text-ink-3">Quiet.</p>
              ) : (
                items.map((entry) => (
                  <article key={entry.id} className="border border-hairline p-4">
                    <p className="text-sm">{entry.title}</p>
                    <p className="mt-1 line-clamp-3 text-xs text-ink-2">{entry.detail}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {RINGS.filter((target) => target !== ring).map((target) => (
                        <button
                          key={target}
                          onClick={() => move(entry.id, target)}
                          disabled={pending}
                          className="border border-hairline px-2 py-0.5 text-[9px] tracking-[0.1em] uppercase text-ink-3 hover:border-ink hover:text-ink"
                        >
                          {target}
                        </button>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
