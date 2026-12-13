import { format } from "date-fns"
import { localDateString } from "./time"

export type CalendarDay = {
  date: string
  day: number
  inMonth: boolean
  isToday: boolean
}

export type TickRef = {
  kind: "SKILL" | "GOAL"
  refId: string
  name: string
  tone: TickTone
}

export type TickTone = {
  dot: string
  soft: string
  text: string
  border: string
}

export const TICK_TONES: TickTone[] = [
  { dot: "bg-ink", soft: "bg-muted", text: "text-ink", border: "border-ink" },
  { dot: "bg-ink-2", soft: "bg-muted", text: "text-ink-2", border: "border-ink-2" },
  { dot: "bg-ink-3", soft: "bg-muted", text: "text-ink-3", border: "border-ink-3" },
  { dot: "bg-ink/70", soft: "bg-muted", text: "text-ink", border: "border-ink/40" },
  { dot: "bg-ink/50", soft: "bg-muted", text: "text-ink-2", border: "border-ink/30" },
  { dot: "bg-ink/35", soft: "bg-muted", text: "text-ink-3", border: "border-ink/20" },
  { dot: "bg-hairline-strong", soft: "bg-muted", text: "text-ink-2", border: "border-hairline-strong" },
  { dot: "bg-ink-3/70", soft: "bg-muted", text: "text-ink-3", border: "border-ink-3/50" },
]

export function toneAt(index: number): TickTone {
  return TICK_TONES[index % TICK_TONES.length]!
}

export function monthKey(date = new Date(), timezone?: string): string {
  return localDateString(date, timezone).slice(0, 7)
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year!, (monthNumber ?? 1) - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number)
  return format(new Date(Date.UTC(year!, (monthNumber ?? 1) - 1, 1)), "MMMM yyyy")
}

export function monthGrid(month: string, now = new Date(), timezone?: string): CalendarDay[] {
  const [year, monthNumber] = month.split("-").map(Number)
  const first = new Date(Date.UTC(year!, (monthNumber ?? 1) - 1, 1))
  const start = new Date(first)
  // Monday-first grid.
  const offset = (first.getUTCDay() + 6) % 7
  start.setUTCDate(start.getUTCDate() - offset)
  const today = localDateString(now, timezone)
  const days: CalendarDay[] = []
  for (let i = 0; i < 42; i++) {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + i)
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`
    days.push({
      date: key,
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === first.getUTCMonth() && date.getUTCFullYear() === first.getUTCFullYear(),
      isToday: key === today,
    })
  }
  return days
}

export function monthBounds(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split("-").map(Number)
  const start = new Date(Date.UTC(year!, (monthNumber ?? 1) - 1, 1))
  const end = new Date(Date.UTC(year!, (monthNumber ?? 1), 0))
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  }
}

export function streakFromDates(dates: string[], now = new Date(), timezone?: string): number {
  const active = new Set(dates)
  const cursor = new Date(now.getTime())
  if (!active.has(localDateString(cursor, timezone))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  let streak = 0
  for (let i = 0; i < 3660; i++) {
    if (!active.has(localDateString(cursor, timezone))) break
    streak += 1
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return streak
}
