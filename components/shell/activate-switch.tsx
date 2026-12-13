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
        <span className="label-caps">{active ? "Active" : "Activate"}</span>
      ) : null}
    </div>
  )
}
