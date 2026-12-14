"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { Switch } from "@/components/ui/switch"
import { activateAgentAction, deactivateAgentAction } from "@/app/actions/run"
import { cn } from "@/lib/utils"

export function ActivateSwitch({
  active,
  className,
  label = true,
}: {
  active: boolean
  className?: string
  label?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function onChange(next: boolean) {
    startTransition(async () => {
      const result = next ? await activateAgentAction() : await deactivateAgentAction()
      if (result.ok) {
        toast.success(result.message ?? (next ? "Activated" : "Deactivated"))
        if (next && result.runId) router.push("/agent")
      } else {
        toast.error(result.message ?? "Could not update")
      }
      router.refresh()
    })
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Switch
        checked={active}
        onCheckedChange={onChange}
        disabled={pending}
        aria-label="Activate the research agent"
      />
      {label ? (
        <span
          className={cn(
            "hidden rounded-lg border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase sm:inline-flex",
            active
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-hairline bg-muted text-ink-3",
          )}
        >
          {active ? "Active" : "Activate"}
        </span>
      ) : null}
    </div>
  )
}
