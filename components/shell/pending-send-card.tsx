"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SendTimeDialog } from "@/components/shell/send-time-dialog"
import { localParts } from "@/lib/time"
import { cancelSendAction, sendNowAction } from "@/app/actions/run"

export function PendingSendCard({
  runId,
  sendAt,
  timezone,
  settings,
  email,
}: {
  runId: string
  sendAt: Date | null
  timezone: string
  settings: { deliveryTimes: string[]; leadMinutes: number; holdUntilDeliveryTime: boolean }
  email?: string | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function sendNow() {
    startTransition(async () => {
      const result = await sendNowAction(runId)
      if (result.ok) toast.success(result.message ?? "Sent")
      else toast.error(result.message ?? "Could not send")
      router.refresh()
    })
  }

  function cancelSend() {
    startTransition(async () => {
      const result = await cancelSendAction(runId)
      if (result.ok) toast.success(result.message ?? "Send cancelled")
      else toast.error(result.message ?? "Could not cancel")
      router.refresh()
    })
  }

  return (
    <div className="rounded-xl border border-primary/30 bg-accent/60 p-5">
      <Badge variant="info">Pending send</Badge>
      <p className="mt-2 display-title text-2xl">
        {sendAt ? `Sending at ${localParts(sendAt, timezone).timeLabel}` : "Sending as soon as the report is ready"}
      </p>
      {email ? <p className="mt-1 text-xs text-ink-3">to {email}</p> : null}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SendTimeDialog
          settings={{ ...settings, timezone }}
          triggerLabel="Change time"
          triggerVariant="outline"
          targetRunId={runId}
        />
        <Button onClick={sendNow} disabled={pending} variant="default">
          Send now
        </Button>
        <Button onClick={cancelSend} disabled={pending} variant="ghost">
          Cancel send
        </Button>
      </div>
    </div>
  )
}
