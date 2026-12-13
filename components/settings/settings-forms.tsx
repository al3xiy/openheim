"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  updateBudgetsAction,
  updateEmailAction,
  updateProfileAction,
  updateTimezoneAction,
} from "@/app/actions/settings"
import { lockAction } from "@/app/actions/auth"

export function ProfileForm({
  profile,
}: {
  profile: { bio: string; stack: string[]; goals: string[]; location: string }
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="space-y-4"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateProfileAction({
            bio: String(formData.get("bio") ?? ""),
            stack: String(formData.get("stack") ?? "")
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            goals: String(formData.get("goals") ?? "")
              .split("\n")
              .map((item) => item.trim())
              .filter(Boolean),
            location: String(formData.get("location") ?? ""),
          })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="profile-bio">Profile context (injected into every prompt)</Label>
        <Textarea id="profile-bio" name="bio" defaultValue={profile.bio} rows={4} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="profile-stack">Stack (comma separated)</Label>
          <Input id="profile-stack" name="stack" defaultValue={profile.stack.join(", ")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="profile-location">Location</Label>
          <Input id="profile-location" name="location" defaultValue={profile.location} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="profile-goals">Goals (one per line)</Label>
        <Textarea id="profile-goals" name="goals" defaultValue={profile.goals.join("\n")} rows={4} />
      </div>
      <Button type="submit" disabled={pending}>Save profile</Button>
    </form>
  )
}

export function EmailForm({
  recipientEmail,
  senderLabel,
}: {
  recipientEmail: string | null
  senderLabel: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateEmailAction({
            recipientEmail: String(formData.get("recipientEmail") ?? ""),
            senderLabel: String(formData.get("senderLabel") ?? "Openheim"),
          })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="recipient-email">Recipient email</Label>
        <Input
          id="recipient-email"
          name="recipientEmail"
          type="email"
          defaultValue={recipientEmail ?? ""}
          placeholder="you@example.com"
        />
        <p className="text-xs text-ink-3">With onboarding@resend.dev this must be the Resend account email.</p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="sender-label">Sender label</Label>
        <Input id="sender-label" name="senderLabel" defaultValue={senderLabel} />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>Save email settings</Button>
      </div>
    </form>
  )
}

export function BudgetForm({
  budgets,
}: {
  budgets: { dailySearchBudget: number; maxArticlesPerReport: number; maxTestRunsPerDay: number }
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="grid gap-4 md:grid-cols-3"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateBudgetsAction({
            dailySearchBudget: Number(formData.get("dailySearchBudget") ?? 20),
            maxArticlesPerReport: Number(formData.get("maxArticlesPerReport") ?? 30),
            maxTestRunsPerDay: Number(formData.get("maxTestRunsPerDay") ?? 10),
          })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="daily-search">Search queries per day</Label>
        <Input id="daily-search" name="dailySearchBudget" type="number" min={0} max={200} defaultValue={budgets.dailySearchBudget} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="max-articles">Max articles per report</Label>
        <Input id="max-articles" name="maxArticlesPerReport" type="number" min={5} max={120} defaultValue={budgets.maxArticlesPerReport} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="max-test">Max test runs per day</Label>
        <Input id="max-test" name="maxTestRunsPerDay" type="number" min={1} max={100} defaultValue={budgets.maxTestRunsPerDay} />
      </div>
      <div className="md:col-span-3">
        <Button type="submit" disabled={pending}>Save budgets</Button>
      </div>
    </form>
  )
}

export function TimezoneForm({ timezone }: { timezone: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateTimezoneAction(String(formData.get("timezone") ?? ""))
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="timezone">Timezone</Label>
        <Input id="timezone" name="timezone" defaultValue={timezone} className="w-64" />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>Save</Button>
    </form>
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
      Lock the desk
    </Button>
  )
}
