"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { forgotPasscodeAction, setPasscodeAction, unlockAction } from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { Label } from "@/components/ui/label"

type Mode = "unlock" | "forgot" | "set"

export function UnlockForm({
  next,
  enabled,
  source,
  hasRecovery,
}: {
  next: string
  enabled: boolean
  source: "db" | "env" | "none"
  hasRecovery: boolean
}) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(enabled ? "unlock" : "set")
  const [passcode, setPasscode] = useState("")
  const [confirm, setConfirm] = useState("")
  const [recovery, setRecovery] = useState("")
  const [recoveryOut, setRecoveryOut] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function enterDesk() {
    router.push(next || "/")
    router.refresh()
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      if (mode === "unlock") {
        const result = await unlockAction(passcode)
        if (!result.ok) {
          toast.error(result.message ?? "Wrong passcode")
          return
        }
        enterDesk()
        return
      }
      if (mode === "forgot") {
        const result = await forgotPasscodeAction({ recoveryCode: recovery, passcode, confirm })
        if (!result.ok) {
          toast.error(result.message ?? "Could not reset the passcode")
          return
        }
        setRecoveryOut(result.recoveryCode ?? null)
        toast.success(result.message ?? "Passcode reset")
        return
      }
      const result = await setPasscodeAction({ passcode, confirm })
      if (!result.ok) {
        toast.error(result.message ?? "Could not set the passcode")
        return
      }
      setRecoveryOut(result.recoveryCode ?? null)
      toast.success(result.message ?? "Passcode set")
    })
  }

  if (recoveryOut) {
    return (
      <div className="space-y-4 rounded-xl border border-primary/30 bg-accent/60 p-5">
        <p className="text-sm font-medium text-ink">Save this recovery code</p>
        <p className="text-xs text-ink-3">
          If you forget the passcode, this is the only way back in. It is shown once.
        </p>
        <p className="rounded-lg border border-primary/30 bg-paper px-3 py-2 font-mono text-sm text-primary">{recoveryOut}</p>
        <Button className="w-full" onClick={enterDesk}>
          I saved it — enter the desk
        </Button>
      </div>
    )
  }

  return (
    <form className="space-y-5" onSubmit={submit}>
      {mode === "unlock" ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="passcode">Passcode</Label>
            <PasswordInput
              id="passcode"
              autoFocus
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              autoComplete="current-password"
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending || !passcode}>
            {pending ? "Unlocking…" : "Unlock the desk"}
          </Button>
          {source === "db" && hasRecovery ? (
            <button
              type="button"
              className="w-full text-center text-xs text-ink-3 hover:text-ink"
              onClick={() => {
                setMode("forgot")
                setPasscode("")
              }}
            >
              Forgot the passcode?
            </button>
          ) : null}
        </>
      ) : null}

      {mode === "forgot" ? (
        <>
          <p className="rounded-lg border border-hairline bg-muted/60 p-3 text-xs text-ink-2">
            Enter the recovery code you saved when you set the passcode, then choose a new passcode.
          </p>
          <div className="space-y-2">
            <Label htmlFor="recovery-code">Recovery code</Label>
            <Input
              id="recovery-code"
              autoFocus
              value={recovery}
              onChange={(event) => setRecovery(event.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              className="font-mono uppercase"
            />
          </div>
          <PasswordFields
            passcode={passcode}
            setPasscode={setPasscode}
            confirm={confirm}
            setConfirm={setConfirm}
            label="New passcode"
          />
          <Button type="submit" className="w-full" disabled={pending || !recovery || !passcode}>
            {pending ? "Resetting…" : "Reset passcode"}
          </Button>
          <button
            type="button"
            className="w-full text-center text-xs text-ink-3 hover:text-ink"
            onClick={() => setMode("unlock")}
          >
            Back to unlock
          </button>
        </>
      ) : null}

      {mode === "set" ? (
        <>
          <div className="rounded-lg border border-hairline bg-muted/60 p-4">
            <p className="text-sm font-medium text-ink">Set a passcode</p>
            <p className="mt-1 text-xs text-ink-3">
              Anyone with the link should not be able to trigger runs or spend free quotas. Set a passcode
              now, and save the recovery code it gives you.
            </p>
          </div>
          <PasswordFields
            passcode={passcode}
            setPasscode={setPasscode}
            confirm={confirm}
            setConfirm={setConfirm}
            label="Passcode"
          />
          <Button type="submit" className="w-full" disabled={pending || !passcode}>
            {pending ? "Setting…" : "Set passcode & enter"}
          </Button>
          <p className="text-center text-[11px] text-ink-3">
            Use at least 6 characters. This is a single-user desk, not a multi-tenant login.
          </p>
        </>
      ) : null}
    </form>
  )
}

function PasswordFields({
  passcode,
  setPasscode,
  confirm,
  setConfirm,
  label,
}: {
  passcode: string
  setPasscode: (value: string) => void
  confirm: string
  setConfirm: (value: string) => void
  label: string
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="new-passcode">{label}</Label>
        <PasswordInput
          id="new-passcode"
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          autoComplete="new-password"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-passcode">Confirm</Label>
        <PasswordInput
          id="confirm-passcode"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="new-password"
        />
      </div>
    </div>
  )
}
