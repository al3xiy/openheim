"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { KeyRound, Lock, ShieldOff } from "lucide-react"
import { toast } from "sonner"

import { lockAction, removePasscodeAction, setPasscodeAction } from "@/app/actions/auth"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function PasscodeForm({
  state,
}: {
  state: {
    enabled: boolean
    source: "db" | "env" | "none"
    hasRecovery: boolean
    updatedAt: string | null
  }
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [current, setCurrent] = useState("")
  const [passcode, setPasscode] = useState("")
  const [confirm, setConfirm] = useState("")
  const [recoveryOut, setRecoveryOut] = useState<string | null>(null)

  function save() {
    startTransition(async () => {
      const result = await setPasscodeAction({ passcode, confirm, current })
      if (!result.ok) {
        toast.error(result.message ?? "Could not save")
        return
      }
      setRecoveryOut(result.recoveryCode ?? null)
      setCurrent("")
      setPasscode("")
      setConfirm("")
      toast.success(result.message ?? "Passcode saved")
      router.refresh()
    })
  }

  function remove() {
    startTransition(async () => {
      const result = await removePasscodeAction(current)
      if (!result.ok) {
        toast.error(result.message ?? "Could not remove")
        return
      }
      setCurrent("")
      toast.success(result.message ?? "Passcode removed")
      router.refresh()
    })
  }

  if (state.source === "env") {
    return (
      <div className="space-y-4 border border-ink p-5">
        <div className="flex items-center gap-2">
          <Lock className="size-4" />
          <p className="text-sm">Locked by environment</p>
          <Badge variant="outline">env</Badge>
        </div>
        <p className="text-xs text-ink-3">
          The desk is protected by <code className="font-mono">APP_PASSCODE</code>. Remove that variable and
          deploy to manage the passcode here.
        </p>
        <LockButton />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm">{state.source === "db" ? "Passcode protection is on" : "No passcode set"}</p>
          <p className="text-xs text-ink-3">
            {state.source === "db"
              ? `Last changed ${state.updatedAt?.slice(0, 10) ?? "recently"}. Recovery ${state.hasRecovery ? "saved" : "missing"}.`
              : "Set one before sharing the app URL."}
          </p>
        </div>
        <Badge variant={state.source === "db" ? "success" : "outline"}>
          {state.source === "db" ? "protected" : "open"}
        </Badge>
      </div>

      {recoveryOut ? (
        <div className="border border-ink p-4">
          <p className="text-sm">New recovery code</p>
          <p className="mt-1 text-xs text-ink-3">Save this now. It is shown once.</p>
          <p className="mt-2 border border-hairline bg-muted px-3 py-2 font-mono text-sm">{recoveryOut}</p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {state.source === "db" ? (
          <div className="space-y-1">
            <Label htmlFor="current-passcode">Current passcode</Label>
            <Input
              id="current-passcode"
              type="password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              autoComplete="current-password"
            />
          </div>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="new-passcode-settings">New passcode</Label>
          <Input
            id="new-passcode-settings"
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoComplete="new-password"
            placeholder="At least 6 characters"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="confirm-passcode-settings">Confirm</Label>
          <Input
            id="confirm-passcode-settings"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save} disabled={pending || !passcode || !confirm}>
          <KeyRound className="size-3.5" /> {state.source === "db" ? "Change passcode" : "Set passcode"}
        </Button>
        {state.source === "db" ? (
          <Button variant="outline" onClick={remove} disabled={pending || !current}>
            <ShieldOff className="size-3.5" /> Remove passcode
          </Button>
        ) : null}
        <LockButton />
        {state.source === "db" ? (
          <a href="/unlock" className="text-xs text-ink-3 hover:text-ink">
            Forgot it? Reset with your recovery code →
          </a>
        ) : null}
      </div>
    </div>
  )
}

export function LockButton() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await lockAction()
          router.push("/unlock")
          router.refresh()
        })
      }
    >
      <Lock className="size-3.5" /> Lock the desk
    </Button>
  )
}
