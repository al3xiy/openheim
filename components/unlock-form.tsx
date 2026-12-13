"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { unlockAction } from "@/app/actions/auth"

export function UnlockForm({ next }: { next: string }) {
  const router = useRouter()
  const [passcode, setPasscode] = useState("")
  const [pending, startTransition] = useTransition()

  return (
    <form
      className="w-full max-w-sm space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        startTransition(async () => {
          const result = await unlockAction(passcode)
          if (!result.ok) {
            toast.error(result.message ?? "Wrong passcode")
            return
          }
          router.push(next || "/")
          router.refresh()
        })
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="passcode">Passcode</Label>
        <Input
          id="passcode"
          type="password"
          autoFocus
          value={passcode}
          onChange={(event) => setPasscode(event.target.value)}
          autoComplete="current-password"
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending || !passcode}>
        {pending ? "Unlocking…" : "Unlock"}
      </Button>
    </form>
  )
}
