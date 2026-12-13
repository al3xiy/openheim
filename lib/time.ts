import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz"

export const DEFAULT_TIMEZONE = "Africa/Nairobi"

export function localDateString(at: Date, timeZone = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(at, timeZone, "yyyy-MM-dd")
}

export function localTimeString(at: Date, timeZone = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(at, timeZone, "HH:mm")
}

export function zonedNow(timeZone = DEFAULT_TIMEZONE): Date {
  return toZonedTime(new Date(), timeZone)
}

/** Build a UTC instant from a local date ("YYYY-MM-DD") and wall time ("HH:mm"). */
export function zonedInstant(localDate: string, hhmm: string, timeZone = DEFAULT_TIMEZONE): Date {
  return fromZonedTime(`${localDate}T${hhmm}:00`, timeZone)
}

/** The UTC instant for today's wall time in the given timezone. */
export function todayAt(hhmm: string, timeZone = DEFAULT_TIMEZONE, now = new Date()): Date {
  return zonedInstant(localDateString(now, timeZone), hhmm, timeZone)
}

/** Local wall-clock parts for display. */
export function localParts(at: Date, timeZone = DEFAULT_TIMEZONE) {
  return {
    date: localDateString(at, timeZone),
    time: localTimeString(at, timeZone),
    weekday: formatInTimeZone(at, timeZone, "EEEE"),
    weekdayShort: formatInTimeZone(at, timeZone, "EEE"),
    day: formatInTimeZone(at, timeZone, "d"),
    monthShort: formatInTimeZone(at, timeZone, "MMM"),
    monthLong: formatInTimeZone(at, timeZone, "MMMM"),
    year: formatInTimeZone(at, timeZone, "yyyy"),
    human: formatInTimeZone(at, timeZone, "EEEE, MMMM d, yyyy"),
    humanShort: formatInTimeZone(at, timeZone, "EEE d MMM"),
    timeLabel: formatInTimeZone(at, timeZone, "HH:mm"),
  }
}

/** Add minutes to a date. */
export function addMinutes(at: Date, minutes: number): Date {
  return new Date(at.getTime() + minutes * 60_000)
}

/** All dates (local "YYYY-MM-DD") between two instants inclusive. */
export function localDatesBetween(from: Date, to: Date, timeZone = DEFAULT_TIMEZONE): string[] {
  const dates: string[] = []
  const cursor = new Date(from.getTime())
  const guard = 400
  for (let i = 0; i < guard && cursor <= to; i++) {
    const d = localDateString(cursor, timeZone)
    if (dates[dates.length - 1] !== d) dates.push(d)
    cursor.setTime(cursor.getTime() + 12 * 60 * 60 * 1000)
  }
  const last = localDateString(to, timeZone)
  if (dates[dates.length - 1] !== last) dates.push(last)
  return dates
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

export function isValidHHmm(value: string): boolean {
  return HHMM.test(value)
}

export function humanDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}
