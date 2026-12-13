"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { togglePlanStepAction, updatePlanAction } from "@/app/actions/work"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export function PlanChecklist({
  steps,
}: {
  steps: { id: string; text: string; done: boolean }[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function toggle(stepId: string, done: boolean) {
    startTransition(async () => {
      const result = await togglePlanStepAction(stepId, done)
      if (!result.ok) toast.error(result.message ?? "Could not update")
      router.refresh()
    })
  }

  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={step.id} className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={step.done}
            onChange={(event) => toggle(step.id, event.target.checked)}
            disabled={pending}
            className="mt-1 size-4 accent-ink"
          />
          <span className={step.done ? "text-sm text-ink-3 line-through" : "text-sm"}>
            <span className="mr-2 font-mono text-xs text-ink-3">{String(index + 1).padStart(2, "0")}</span>
            {step.text}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function PlanActions({ planId, status }: { planId: string; status: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function setStatus(next: "ACTIVE" | "EXECUTED" | "ABANDONED", retrospective?: string) {
    startTransition(async () => {
      const result = await updatePlanAction({ id: planId, status: next, retrospective })
      if (result.ok) toast.success(result.message ?? "Plan updated")
      else toast.error(result.message ?? "Could not update")
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === "DRAFT" ? (
        <Button onClick={() => setStatus("ACTIVE")} disabled={pending}>
          Activate plan
        </Button>
      ) : null}
      {status !== "EXECUTED" && status !== "ABANDONED" ? (
        <Button
          variant="outline"
          onClick={() => {
            const retrospective =
              typeof window !== "undefined"
                ? window.prompt("Short retrospective: what happened, what to keep?") ?? ""
                : ""
            setStatus("EXECUTED", retrospective)
          }}
          disabled={pending}
        >
          Mark executed
        </Button>
      ) : null}
      {status !== "ABANDONED" && status !== "EXECUTED" ? (
        <Button variant="ghost" onClick={() => setStatus("ABANDONED")} disabled={pending}>
          Abandon
        </Button>
      ) : null}
    </div>
  )
}

export function PlanRetrospective({ planId, initial }: { planId: string; initial: string | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <form
      action={(formData) => {
        const retrospective = String(formData.get("retrospective") ?? "")
        startTransition(async () => {
          const result = await updatePlanAction({ id: planId, retrospective })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
      className="space-y-3"
    >
      <Textarea name="retrospective" defaultValue={initial ?? ""} placeholder="What happened? What will you keep?" />
      <Button type="submit" variant="outline" disabled={pending}>
        Save retrospective
      </Button>
    </form>
  )
}
