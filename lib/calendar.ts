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
  { dot: "bg-blue-500", soft: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  { dot: "bg-emerald-500", soft: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  { dot: "bg-amber-500", soft: "bg-amber-50", text: "text-amber-800", border: "border-amber-200" },
  { dot: "bg-rose-500", soft: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  { dot: "bg-sky-500", soft: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
  { dot: "bg-violet-500", soft: "bg-violet-50", text: "text-violet-700", border: "border-violet-200" },
  { dot: "bg-teal-500", soft: "bg-teal-50", text: "text-teal-700", border: "border-teal-200" },
  { dot: "bg-orange-500", soft: "bg-orange-50", text: "text-orange-800", border: "border-orange-200" },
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
