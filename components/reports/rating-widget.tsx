"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { rateReportAction } from "@/app/actions/work"
import { cn } from "@/lib/utils"

export function RatingWidget({
  reportId,
  initialScore,
  initialActedOn,
  initialNote,
}: {
  reportId: string
  initialScore?: number
  initialActedOn?: boolean
  initialNote?: string | null
}) {
  const router = useRouter()
  const [score, setScore] = useState(initialScore ?? 0)
  const [actedOn, setActedOn] = useState(Boolean(initialActedOn))
  const [note, setNote] = useState(initialNote ?? "")
  const [pending, startTransition] = useTransition()

  function save() {
    if (!score) {
      toast.error("Choose 1-5 first")
      return
    }
    startTransition(async () => {
      const result = await rateReportAction({ reportId, usefulness: score, actedOn, note })
      if (result.ok) toast.success(result.message ?? "Saved")
      else toast.error(result.message ?? "Could not save")
      router.refresh()
    })
  }

  return (
    <div className="border border-hairline p-5">
      <p className="label-caps mb-3">Was this useful?</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            onClick={() => setScore(value)}
            className={cn(
              "size-9 border font-mono text-sm transition-colors",
              score === value ? "border-ink bg-ink text-paper" : "border-hairline hover:border-ink",
            )}
            aria-label={`Rate ${value} out of 5`}
          >
            {value}
          </button>
        ))}
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-ink-2">
        <input
          type="checkbox"
          checked={actedOn}
          onChange={(event) => setActedOn(event.target.checked)}
          className="size-4 accent-ink"
        />
        I acted on something from this edition
      </label>
      <div className="mt-3">
        <Input
          placeholder="Optional note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <Button className="mt-4" onClick={save} disabled={pending}>
        Save rating
      </Button>
    </div>
  )
}
