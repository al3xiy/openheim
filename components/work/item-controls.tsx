"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  expandToPlanAction,
  promoteToProjectAction,
  updateActionItemAction,
} from "@/app/actions/work"

const STATUSES = ["SUGGESTED", "ACCEPTED", "IN_PROGRESS", "DONE", "DISMISSED"] as const

export function ItemControls({
  id,
  status,
  type,
  planId,
  productId,
}: {
  id: string
  status: string
  type: string
  planId: string | null
  productId: string | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [outcome, setOutcome] = useState("")

  function setStatus(next: string) {
    startTransition(async () => {
      const result = await updateActionItemAction({
        id,
        status: next as (typeof STATUSES)[number],
        outcomeNote: next === "DONE" && outcome ? outcome : undefined,
      })
      if (result.ok) toast.success(result.message ?? "Updated")
      else toast.error(result.message ?? "Could not update")
      router.refresh()
    })
  }

  function expand() {
    startTransition(async () => {
      const result = await expandToPlanAction(id)
      if (result.ok) {
        toast.success(result.message ?? "Plan drafted")
        if (result.planId) router.push(`/plans/${result.planId}`)
      } else {
        toast.error(result.message ?? "Could not expand")
      }
      router.refresh()
    })
  }

  function promote() {
    startTransition(async () => {
      const result = await promoteToProjectAction(id)
      if (result.ok) toast.success(result.message ?? "Promoted")
      else toast.error(result.message ?? "Could not promote")
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={status}
        onChange={(event) => setStatus(event.target.value)}
        disabled={pending}
        className="h-8 w-36 text-xs"
        aria-label="Item status"
      >
        {STATUSES.map((entry) => (
          <option key={entry} value={entry}>
            {entry.replace("_", " ")}
          </option>
        ))}
      </Select>
      {type !== "TECH" && !planId ? (
        <Button size="xs" variant="outline" onClick={expand} disabled={pending}>
          Expand to plan
        </Button>
      ) : null}
      {planId ? (
        <a href={`/plans/${planId}`} className="border-b border-ink text-[11px]">
          Plan →
        </a>
      ) : null}
      {type === "PROJECT" && !productId ? (
        <Button size="xs" variant="outline" onClick={promote} disabled={pending}>
          Promote
        </Button>
      ) : null}
      {status !== "DONE" ? (
        <div className="flex items-center gap-2">
          <Input
            value={outcome}
            onChange={(event) => setOutcome(event.target.value)}
            placeholder="Outcome note (optional)"
            className="h-8 w-48 text-xs"
          />
          <Button size="xs" onClick={() => setStatus("DONE")} disabled={pending}>
            Done
          </Button>
        </div>
      ) : null}
    </div>
  )
}
