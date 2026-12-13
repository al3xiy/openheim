"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { Goal } from "@/db/schema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import {
  addAchievementAction,
  addSkillAction,
  deleteGoalAction,
  rateSkillAction,
  saveDailyLogAction,
  saveGoalAction,
  updateGoalProgressAction,
} from "@/app/actions/growth"

export function GoalForm({ goal }: { goal?: Goal }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="grid gap-3 border border-hairline p-5 md:grid-cols-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await saveGoalAction({
            id: goal?.id,
            title: String(formData.get("title") ?? ""),
            kind: (String(formData.get("kind") ?? "SHORT") === "LONG" ? "LONG" : "SHORT"),
            metricLabel: String(formData.get("metricLabel") ?? "") || undefined,
            target: formData.get("target") ? Number(formData.get("target")) : undefined,
            current: formData.get("current") ? Number(formData.get("current")) : undefined,
          })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor={`goal-title-${goal?.id ?? "new"}`}>Title</Label>
        <Input id={`goal-title-${goal?.id ?? "new"}`} name="title" defaultValue={goal?.title} required />
      </div>
      <div className="space-y-1">
        <Label>Kind</Label>
        <Select name="kind" defaultValue={goal?.kind ?? "SHORT"}>
          <option value="SHORT">Short</option>
          <option value="LONG">Long</option>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>Metric label</Label>
        <Input name="metricLabel" defaultValue={goal?.metricLabel ?? ""} placeholder="paying products" />
      </div>
      <div className="space-y-1">
        <Label>Target</Label>
        <Input name="target" type="number" step="0.1" defaultValue={goal?.target ?? ""} />
      </div>
      <div className="space-y-1">
        <Label>Current</Label>
        <Input name="current" type="number" step="0.1" defaultValue={goal?.current ?? 0} />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          {goal ? "Save goal" : "Add goal"}
        </Button>
      </div>
    </form>
  )
}

export function GoalProgress({ goal }: { goal: Goal }) {
  const router = useRouter()
  const [value, setValue] = useState(String(goal.current))
  const [pending, startTransition] = useTransition()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="number"
        step="0.1"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-8 w-24 text-xs"
      />
      <Button
        size="xs"
        onClick={() =>
          startTransition(async () => {
            const result = await updateGoalProgressAction({ id: goal.id, current: Number(value) })
            if (result.ok) toast.success(result.message ?? "Updated")
            else toast.error(result.message ?? "Could not update")
            router.refresh()
          })
        }
        disabled={pending}
      >
        Record
      </Button>
      <Button
        size="xs"
        variant="ghost"
        onClick={() =>
          startTransition(async () => {
            const result = await deleteGoalAction(goal.id)
            if (result.ok) toast.success(result.message ?? "Removed")
            else toast.error(result.message ?? "Could not remove")
            router.refresh()
          })
        }
        disabled={pending}
      >
        Remove
      </Button>
    </div>
  )
}

export function SkillRating({
  skillId,
  latest,
}: {
  skillId: string
  latest: number | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <div className="flex items-center gap-1">
      {[0, 1, 2, 3, 4, 5].map((level) => (
        <button
          key={level}
          onClick={() =>
            startTransition(async () => {
              const result = await rateSkillAction({ skillId, level })
              if (result.ok) toast.success(result.message ?? "Rated")
              else toast.error(result.message ?? "Could not rate")
              router.refresh()
            })
          }
          disabled={pending}
          className={
            latest != null && level === latest
              ? "size-7 border border-ink bg-ink font-mono text-xs text-paper"
              : "size-7 border border-hairline font-mono text-xs text-ink-3 hover:border-ink hover:text-ink"
          }
          aria-label={`Rate ${level}`}
        >
          {level}
        </button>
      ))}
    </div>
  )
}

export function AddSkillForm() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="flex flex-wrap gap-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await addSkillAction({
            name: String(formData.get("name") ?? ""),
            group: String(formData.get("group") ?? "Other"),
          })
          if (result.ok) toast.success(result.message ?? "Added")
          else toast.error(result.message ?? "Could not add")
          router.refresh()
        })
      }}
    >
      <Input name="name" placeholder="Skill name" className="w-56" required />
      <Input name="group" placeholder="Group" className="w-40" required />
      <Button type="submit" variant="outline" disabled={pending}>
        Add skill
      </Button>
    </form>
  )
}

export function DailyLogForm({
  initial,
}: {
  initial?: { hoursLearned: number; hoursBuilt: number; shipped: boolean; note: string | null } | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="grid gap-3 md:grid-cols-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await saveDailyLogAction({
            hoursLearned: Number(formData.get("hoursLearned") ?? 0),
            hoursBuilt: Number(formData.get("hoursBuilt") ?? 0),
            shipped: formData.get("shipped") === "on",
            note: String(formData.get("note") ?? ""),
          })
          if (result.ok) toast.success(result.message ?? "Saved")
          else toast.error(result.message ?? "Could not save")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="hours-learned">Hours learned</Label>
        <Input id="hours-learned" name="hoursLearned" type="number" step="0.5" min="0" max="24" defaultValue={initial?.hoursLearned ?? 0} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="hours-built">Hours built</Label>
        <Input id="hours-built" name="hoursBuilt" type="number" step="0.5" min="0" max="24" defaultValue={initial?.hoursBuilt ?? 0} />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="day-note">Note</Label>
        <Input id="day-note" name="note" defaultValue={initial?.note ?? ""} placeholder="What moved today?" />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-2">
        <input type="checkbox" name="shipped" defaultChecked={initial?.shipped} className="size-4 accent-ink" />
        Something shipped
      </label>
      <div>
        <Button type="submit" disabled={pending}>Save today</Button>
      </div>
    </form>
  )
}

export function AchievementForm() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <form
      className="grid gap-3 border border-hairline p-5 md:grid-cols-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await addAchievementAction({
            title: String(formData.get("title") ?? ""),
            detail: String(formData.get("detail") ?? "") || undefined,
            category: (String(formData.get("category") ?? "OTHER") as
              | "SHIPPED"
              | "LEARNED"
              | "PUBLISHED"
              | "INTERVIEW"
              | "REVENUE"
              | "OTHER"),
            points: Number(formData.get("points") ?? 1),
          })
          if (result.ok) toast.success(result.message ?? "Logged")
          else toast.error(result.message ?? "Could not log")
          router.refresh()
        })
      }}
    >
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="achievement-title">Achievement</Label>
        <Input id="achievement-title" name="title" required />
      </div>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="achievement-detail">Detail</Label>
        <Input id="achievement-detail" name="detail" />
      </div>
      <div className="space-y-1">
        <Label>Category</Label>
        <Select name="category" defaultValue="SHIPPED">
          {["SHIPPED", "LEARNED", "PUBLISHED", "INTERVIEW", "REVENUE", "OTHER"].map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-1">
        <Label>Points</Label>
        <Input name="points" type="number" min="1" max="20" defaultValue={1} />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>Log achievement</Button>
      </div>
    </form>
  )
}
