"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import { ArrowLeft, ArrowRight, Check, Flame, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { clearDayAction, toggleTickAction } from "@/app/actions/progress"
import type { CalendarDay } from "@/lib/calendar"
import { monthLabel, shiftMonth, type TickRef } from "@/lib/calendar"
import type { ProgressSnapshot } from "@/lib/progress"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HairlineCard } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

type Tick = { localDate: string; kind: string; refId: string }

export function CalendarBoard({
  month,
  today,
  days,
  refs,
  ticks,
  snapshot,
}: {
  month: string
  today: string
  days: CalendarDay[]
  refs: TickRef[]
  ticks: Tick[]
  snapshot: ProgressSnapshot
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [selected, setSelected] = useState(() =>
    days.some((day) => day.date === today) ? today : (days.find((day) => day.inMonth)?.date ?? today),
  )

  const byDay = useMemo(() => {
    const map = new Map<string, Tick[]>()
    for (const tick of ticks) {
      const list = map.get(tick.localDate) ?? []
      list.push(tick)
      map.set(tick.localDate, list)
    }
    return map
  }, [ticks])

  const dayTicks = byDay.get(selected) ?? []
  const tickedKeys = new Set(dayTicks.map((tick) => `${tick.kind}:${tick.refId}`))
  const monthTicks = ticks.length
  const perfectDays = useMemo(() => {
    let count = 0
    for (const day of days) {
      if (!day.inMonth) continue
      const list = byDay.get(day.date) ?? []
      if (refs.length > 0 && list.length >= refs.length) count += 1
    }
    return count
  }, [byDay, days, refs.length])

  function toggle(ref: TickRef) {
    startTransition(async () => {
      const result = await toggleTickAction({
        kind: ref.kind,
        refId: ref.refId,
        localDate: selected,
      })
      if (result.ok) toast.success(result.message ?? "Updated")
      else toast.error(result.message ?? "Could not update")
      router.refresh()
    })
  }

  function clearDay() {
    startTransition(async () => {
      const result = await clearDayAction(selected)
      if (result.ok) toast.success(result.message ?? "Day cleared")
      else toast.error(result.message ?? "Could not clear the day")
      router.refresh()
    })
  }

  return (
    <div className="grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 border border-hairline bg-paper p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-caps text-primary">Monthly momentum</p>
            <p className="display-title mt-1 text-3xl">{monthLabel(month)}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon-sm" aria-label="Previous month">
              <Link href={`/calendar?month=${shiftMonth(month, -1)}`}>
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/calendar?month=${today.slice(0, 7)}`}>Today</Link>
            </Button>
            <Button asChild variant="outline" size="icon-sm" aria-label="Next month">
              <Link href={`/calendar?month=${shiftMonth(month, 1)}`}>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <div key={day} className="pb-2 text-center text-[10px] font-semibold tracking-[0.12em] text-primary uppercase">
              {day}
            </div>
          ))}
          {days.map((day) => {
            const dayItems = byDay.get(day.date) ?? []
            const isSelected = day.date === selected
            const leadTone = dayItems
              .map((tick) => refs.find((entry) => entry.kind === tick.kind && entry.refId === tick.refId)?.tone)
              .find(Boolean)
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelected(day.date)}
                className={cn(
                  "relative flex min-h-[68px] min-w-0 flex-col border p-2 text-left transition-colors",
                  day.inMonth ? (leadTone?.soft ?? "bg-paper") : "bg-muted/30 text-ink-3",
                  isSelected
                    ? "border-primary bg-accent/70 ring-2 ring-primary/25"
                    : (leadTone?.border ?? "border-hairline hover:border-primary/40"),
                  day.isToday && !isSelected && "border-primary",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center text-[11px] font-medium",
                    day.isToday ? "bg-primary text-primary-foreground" : "",
                  )}
                >
                  {day.day}
                </span>
                <div className="mt-auto flex flex-wrap gap-1 pt-2">
                  {dayItems.slice(0, 5).map((tick) => {
                    const ref = refs.find((entry) => entry.kind === tick.kind && entry.refId === tick.refId)
                    if (!ref) return null
                    return (
                      <span
                        key={`${tick.kind}-${tick.refId}`}
                        className={cn("size-1.5", ref.tone.dot)}
                        title={ref.name}
                      />
                    )
                  })}
                  {dayItems.length > 5 ? (
                    <span className="text-[8px] text-ink-3">+{dayItems.length - 5}</span>
                  ) : null}
                </div>
              </button>
            )
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline pt-4">
          {refs.slice(0, 8).map((ref) => (
            <span key={`${ref.kind}-${ref.refId}`} className="inline-flex items-center gap-1.5 text-[10px] text-ink-2">
              <span className={cn("size-2 rounded-full", ref.tone.dot)} />
              {ref.name}
            </span>
          ))}
          {refs.length > 8 ? <span className="text-[10px] text-ink-3">+{refs.length - 8} more</span> : null}
          {refs.length === 0 ? (
            <span className="text-xs text-ink-3">Add skills and goals to start tracking.</span>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <HairlineCard className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="label-caps text-primary">Selected day</p>
              <p className="display-title mt-1 text-2xl">{selected === today ? "Today" : selected}</p>
              <p className="text-xs text-ink-3">
                {dayTicks.length} tick{dayTicks.length === 1 ? "" : "s"} · {dayTicks.length * 10} XP
              </p>
            </div>
            <Badge variant={dayTicks.length > 0 ? "success" : "outline"}>
              {dayTicks.length}/{refs.length}
            </Badge>
          </div>

          <div className="mt-5 space-y-2">
            {refs.length === 0 ? (
              <p className="text-sm text-ink-3">
                No skills or goals yet.{" "}
                <Link href="/growth/skills" className="border-b border-ink">
                  Add a skill
                </Link>{" "}
                or{" "}
                <Link href="/growth/goals" className="border-b border-ink">
                  a goal
                </Link>
                .
              </p>
            ) : (
              <>
                <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                  <p className="label-caps">Skills</p>
                  {refs
                    .filter((ref) => ref.kind === "SKILL")
                    .map((ref) => (
                      <TickRow
                        key={ref.refId}
                        refItem={ref}
                        checked={tickedKeys.has(`${ref.kind}:${ref.refId}`)}
                        disabled={pending}
                        onToggle={() => toggle(ref)}
                      />
                    ))}
                  <p className="label-caps pt-2">Goals</p>
                  {refs
                    .filter((ref) => ref.kind === "GOAL")
                    .map((ref) => (
                      <TickRow
                        key={ref.refId}
                        refItem={ref}
                        checked={tickedKeys.has(`${ref.kind}:${ref.refId}`)}
                        disabled={pending}
                        onToggle={() => toggle(ref)}
                      />
                    ))}
                </div>
                {dayTicks.length > 0 ? (
                  <Button variant="ghost" size="sm" className="text-ink-3" onClick={clearDay} disabled={pending}>
                    <Trash2 className="size-3.5" /> Clear day
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </HairlineCard>

        <div className="rounded-xl border border-primary bg-primary p-6 text-primary-foreground">
          <div className="flex items-center gap-2">
            <Flame className="size-4" />
            <p className="text-[10px] tracking-[0.14em] uppercase">Streak & altitude</p>
          </div>
          <p className="display-title mt-2 text-3xl">{snapshot.streakDays} day streak</p>
          <p className="mt-1 text-xs text-paper/70">
            Level {snapshot.level} · {snapshot.altitude.toLocaleString()} m · {snapshot.xp.toLocaleString()} XP
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-paper/20 pt-4 text-center">
            <Mini label="Month" value={monthTicks} />
            <Mini label="Perfect" value={perfectDays} />
            <Mini label="Actions" value={snapshot.actionsDone} />
          </div>
          <div className="mt-4 h-px bg-paper/20">
            <div className="h-px bg-paper" style={{ width: `${snapshot.levelProgress}%` }} />
          </div>
          <p className="mt-2 text-[10px] text-paper/60">{snapshot.xpToNextLevel.toLocaleString()} XP to next camp</p>
          <Button asChild variant="outline" size="sm" className="mt-4 w-full border-primary-foreground/40 text-primary-foreground hover:border-primary-foreground hover:text-primary-foreground">
            <Link href="/progress">See the mountain</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

function TickRow({
  refItem,
  checked,
  disabled,
  onToggle,
}: {
  refItem: TickRef
  checked: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={checked}
      className={cn(
        "flex w-full items-center gap-3 border px-3 py-2 text-left transition-colors disabled:opacity-50",
        checked
          ? `${refItem.tone.border} ${refItem.tone.soft}`
          : "border-hairline hover:border-primary/40 hover:bg-accent/50",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center border",
          checked
            ? `${refItem.tone.dot} border-transparent text-white`
            : "border-hairline text-transparent",
        )}
      >
        <Check className="size-3" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-xs", checked && refItem.tone.text)}>{refItem.name}</span>
        <span className="text-[10px] text-ink-3">
          {refItem.kind === "SKILL" ? "Skill practice" : "Goal move"}
        </span>
      </span>
    </button>
  )
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-lg font-medium">{value}</p>
      <p className="text-[9px] tracking-[0.12em] text-paper/60 uppercase">{label}</p>
    </div>
  )
}
