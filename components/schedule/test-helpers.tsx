"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { researchOnlyAction } from "@/app/actions/run"

export function TestHelpers({
  testRunsToday,
  maxTestRuns,
}: {
  testRunsToday: number
  maxTestRuns: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function sendTest() {
    startTransition(async () => {
      try {
        const response = await fetch("/api/email/test", { method: "POST" })
        const data = (await response.json()) as { ok: boolean; error?: string }
        if (data.ok) toast.success("Test email sent")
        else toast.error(data.error ?? "Test email failed")
      } catch {
        toast.error("Test email failed")
      }
    })
  }

  function research() {
    startTransition(async () => {
      const result = await researchOnlyAction()
      if (result.ok) {
        toast.success(result.message ?? "Research started")
        router.push("/agent")
      } else {
        toast.error(result.message ?? "Could not start")
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={sendTest} disabled={pending}>
        Send test email
      </Button>
      <Button variant="outline" onClick={research} disabled={pending}>
        Research only
      </Button>
      <span className="font-mono text-xs text-ink-3">
        {testRunsToday} / {maxTestRuns} test runs today
      </span>
    </div>
  )
}
