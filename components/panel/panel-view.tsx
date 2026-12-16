"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, CalendarDays, Newspaper } from "lucide-react"

import {
  entityMonogram,
  type ArchiveReport,
  type EntityStat,
  type TopicStat,
} from "@/lib/archive"
import { localParts } from "@/lib/time"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

function monthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

/**
 * Panel: every edition as a newspaper front page, with topic/company
 * statistics — or, one click away, the same editions pinned onto a
 * full-width calendar (each day carries its report titles).
 */
export function PanelView({
  reports,
  topicStats,
  entityStats,
  timezone,
}: {
  reports: ArchiveReport[]
  topicStats: TopicStat[]
  entityStats: EntityStat[]
  timezone: string
}) {
  const [view, setView] = useState<"newspaper" | "calendar">("newspaper")
  const today = useMemo(() => new Date(), [])
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() })

  const byDate = useMemo(() => {
    const map = new Map<string, ArchiveReport[]>()
    for (const report of reports) {
      const list = map.get(report.localDate) ?? []
      list.push(report)
      map.set(report.localDate, list)
    }
    return map
  }, [reports])

  const human = (date: string) =>
    localParts(new Date(`${date}T12:00:00Z`), timezone).humanShort

  const shiftMonth = (delta: number) =>
    setCursor((current) => {
      const next = new Date(current.year, current.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })

  const maxTopicCount = topicStats[0]?.count ?? 1
  const maxEntityCount = entityStats[0]?.count ?? 1
  const monthName = new Date(cursor.year, cursor.month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  })
  const firstWeekday = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7 // Monday-first
  const monthDays = daysInMonth(cursor.year, cursor.month)
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Panel view">
        <Button
          size="sm"
          variant={view === "newspaper" ? "default" : "outline"}
          onClick={() => setView("newspaper")}
        >
          <Newspaper className="size-3.5" strokeWidth={1.5} /> Newspapers
        </Button>
        <Button
          size="sm"
          variant={view === "calendar" ? "default" : "outline"}
          onClick={() => setView("calendar")}
        >
          <CalendarDays className="size-3.5" strokeWidth={1.5} /> Calendar
        </Button>
      </div>

      {view === "newspaper" ? (
        <>
          <section className="grid gap-6 lg:grid-cols-2" aria-label="Statistics">
            <div className="rounded-xl border border-hairline bg-paper p-5">
              <p className="label-caps">Most common topics</p>
              <div className="mt-4 space-y-3">
                {topicStats.slice(0, 10).map((stat, index) => (
                  <div key={stat.topic}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-ink">
                        <span className="mr-2 font-mono text-[10px] text-ink-3">{index + 1}</span>
                        {stat.topic}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-3">
                        {stat.count}× · {stat.days}d · last {human(stat.lastDate)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-muted">
                      <div
                        className="h-1.5 rounded-full bg-primary"
                        style={{ width: `${Math.max(4, Math.round((stat.count / maxTopicCount) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
                {!topicStats.length ? <p className="text-sm text-ink-3">No findings filed yet.</p> : null}
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-paper p-5">
              <p className="label-caps">Most featured companies & people</p>
              <div className="mt-4 space-y-3">
                {entityStats.slice(0, 10).map((stat, index) => (
                  <div key={stat.key} className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary font-serif text-sm text-primary-foreground"
                    >
                      {entityMonogram(stat.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{stat.name}</span>
                      <span className="block font-mono text-[10px] text-ink-3">
                        {stat.count} mentions · {stat.days} days · last {human(stat.lastDate)}
                      </span>
                    </span>
                    {stat.xHandle ? (
                      <a
                        href={`https://x.com/${stat.xHandle}`}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-xs text-primary hover:underline"
                      >
                        @{stat.xHandle}
                      </a>
                    ) : null}
                    <span className="shrink-0 font-mono text-[10px] text-ink-3">#{index + 1}</span>
                    <span className="sr-only">({Math.round((stat.count / maxEntityCount) * 100)}% of top)</span>
                  </div>
                ))}
                {!entityStats.length ? <p className="text-sm text-ink-3">No entities filed yet.</p> : null}
              </div>
            </div>
          </section>

          <section aria-label="All editions" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {reports.map((report) => (
              <article
                key={report.id}
                className="flex flex-col rounded-xl border border-hairline bg-paper p-5"
              >
                <div className="border-t-2 border-ink" aria-hidden />
                <div className="mt-0.5 border-t border-ink" aria-hidden />
                <p className="mt-3 text-center font-serif text-sm tracking-[0.3em] text-ink">
                  OPENHEIM
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] tracking-[0.08em] text-ink-3 uppercase">
                    Issue No. {report.number} · {human(report.localDate)}
                  </p>
                  <Badge variant={report.emailStatus === "SENT" ? "success" : "outline"}>
                    {report.emailStatus === "SENT" ? "Emailed" : "Not sent"}
                  </Badge>
                </div>
                <Link href={`/reports/${report.id}`} className="mt-3 block">
                  <h3 className="font-serif text-2xl leading-snug text-ink hover:text-primary">
                    {report.headline}
                  </h3>
                </Link>
                {report.deck ? (
                  <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-ink-2">{report.deck}</p>
                ) : null}
                {report.leadTitle && report.leadTitle !== report.headline ? (
                  <p className="mt-3 font-serif text-sm text-ink-2 italic">Lead: {report.leadTitle}</p>
                ) : null}
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-4">
                  <p className="font-mono text-[10px] tracking-[0.08em] text-ink-3 uppercase">
                    {human(report.localDate)}
                  </p>
                  <Button asChild size="sm">
                    <Link href={`/reports/${report.id}`}>Read report →</Link>
                  </Button>
                </div>
              </article>
            ))}
          </section>
        </>
      ) : (
        <section aria-label="Calendar" className="w-full">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="display-title text-3xl">{monthName}</h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ArrowLeft className="size-3.5" /> Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCursor({ year: today.getFullYear(), month: today.getMonth() })}
              >
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={() => shiftMonth(1)} aria-label="Next month">
                Next <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-xl border border-hairline bg-paper">
            <div className="grid grid-cols-7 border-b border-hairline">
              {WEEKDAYS.map((day) => (
                <p key={day} className="label-caps py-2 text-center">
                  {day}
                </p>
              ))}
            </div>
            <div className="grid w-full grid-cols-7">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`blank-${i}`} className="min-h-28 border-r border-b border-hairline bg-muted/30 lg:min-h-36" />
              ))}
              {Array.from({ length: monthDays }).map((_, i) => {
                const dayNumber = i + 1
                const key = `${monthKey(cursor.year, cursor.month)}-${String(dayNumber).padStart(2, "0")}`
                const dayReports = byDate.get(key) ?? []
                const isToday = key === todayKey
                return (
                  <div
                    key={key}
                    className={cn(
                      "flex min-h-28 flex-col gap-1 border-r border-b border-hairline bg-paper p-2 lg:min-h-36",
                      isToday && "bg-accent/40",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center font-mono text-[11px]",
                        isToday ? "rounded-full bg-primary font-semibold text-primary-foreground" : "text-ink-2",
                      )}
                    >
                      {dayNumber}
                    </span>
                    {dayReports.slice(0, 3).map((report) => (
                      <Link
                        key={report.id}
                        href={`/reports/${report.id}`}
                        className="block rounded-md bg-accent/70 px-1.5 py-1 transition-colors hover:bg-accent"
                        title={report.headline}
                      >
                        <span className="block font-mono text-[8px] tracking-[0.08em] text-primary uppercase">
                          No. {report.number}
                        </span>
                        <span className="line-clamp-3 text-[11px] leading-tight text-ink">
                          {report.headline}
                        </span>
                      </Link>
                    ))}
                    {dayReports.length > 3 ? (
                      <span className="text-[10px] text-ink-3">+{dayReports.length - 3} more</span>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-3">
            Each date carries that day’s edition — click a headline to open the full report.
          </p>
        </section>
      )}
    </div>
  )
}
