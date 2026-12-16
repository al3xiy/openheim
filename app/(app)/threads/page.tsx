import { ChevronDown, TrendingUp } from "lucide-react"

import { entityMonogram, getFindingsByDay } from "@/lib/archive"
import { getSettings } from "@/lib/settings"
import { buildThreads, computeInsights, type Thread, type ThreadEvent } from "@/lib/threads"
import { localParts } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { BriefingButton } from "@/components/threads/briefing-button"
import { Badge } from "@/components/ui/badge"
import { EmptyState, HairlineCard } from "@/components/ui/card"

export const dynamic = "force-dynamic"

/**
 * Threads — patterns across days, not stories of the day. Recurring
 * companies, people and topics become threads with timelines; the
 * insight panels read direction (rising), decision makers (recent
 * movers) and niches (repeated Kenya angles) from the whole archive.
 */
export default async function ThreadsPage() {
  const settings = await getSettings()
  const byDay = await getFindingsByDay(366)
  const findings = [...byDay.values()].flat()
  const threads = buildThreads(findings)
  const insights = computeInsights(findings)

  const human = (date: string) =>
    localParts(new Date(`${date}T12:00:00Z`), settings.timezone).humanShort

  return (
    <div className="space-y-12">
      <PageHeader
        title="Threads"
        description="Reading between the lines: recurring themes, who is moving, and where the niches keep surfacing — across every report filed, not just today."
      />
      <BriefingButton />

      {findings.length === 0 ? (
        <EmptyState
          title="No threads yet."
          detail="Threads form as editions accumulate. After a few days of reports, recurring names and themes will connect here."
        />
      ) : (
        <>
          <section aria-label="Insights" className="grid gap-5 lg:grid-cols-3">
            <HairlineCard className="space-y-3">
              <p className="label-caps flex items-center gap-2">
                <TrendingUp className="size-3.5 text-primary" strokeWidth={1.5} /> Where AI is heading
              </p>
              {insights.rising.length ? (
                <ul className="space-y-2">
                  {insights.rising.map((entry) => (
                    <li key={`${entry.kind}-${entry.name}`} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-ink">{entry.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-3">
                        {insights.hasBaseline ? (
                          <>
                            {entry.prior} → <span className="font-semibold text-primary">{entry.recent}</span> mentions
                          </>
                        ) : (
                          <>
                            <span className="font-semibold text-primary">{entry.recent}</span> mentions · new
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-3">Not enough history yet — rising signals need a prior week to compare against.</p>
              )}
              <p className="text-[11px] text-ink-3">
                {insights.hasBaseline
                  ? "Recent 7 days vs the prior 7"
                  : "No prior-week baseline yet — showing mentions over the last 7 days"}
                {insights.asOf ? ` · as of ${human(insights.asOf)}` : ""}.
              </p>
            </HairlineCard>

            <HairlineCard className="space-y-3">
              <p className="label-caps">Decision makers moving now</p>
              {insights.decisionMakers.length ? (
                <ul className="space-y-3">
                  {insights.decisionMakers.map((entry) => (
                    <li key={entry.name}>
                      <p className="text-sm font-medium text-ink">
                        {entry.name}{" "}
                        <span className="font-mono text-[10px] text-ink-3">×{entry.recentCount} in 7 days</span>
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-2">
                        <span className="text-primary">{human(entry.latest.date)}:</span> {entry.latest.summary}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-3">No recurring decision makers in the recent window yet.</p>
              )}
            </HairlineCard>

            <HairlineCard className="space-y-3">
              <p className="label-caps">Market niches surfacing</p>
              {insights.niches.length ? (
                <ul className="space-y-3">
                  {insights.niches.map((event, i) => (
                    <li key={`${event.date}-${i}`}>
                      <p className="text-xs leading-relaxed text-ink-2">
                        <span className="font-mono text-[10px] text-primary">{human(event.date)}</span>{" "}
                        {event.kenyaAngle}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-3">No Kenya-angle niches filed yet.</p>
              )}
            </HairlineCard>
          </section>

          <ThreadSection
            title="Company & people threads"
            threads={threads.entities}
            human={human}
          />
          <ThreadSection title="Topic threads" threads={threads.topics} human={human} />
        </>
      )}
    </div>
  )
}

function ThreadSection({
  title,
  threads,
  human,
}: {
  title: string
  threads: Thread[]
  human: (date: string) => string
}) {
  if (!threads.length) return null
  return (
    <section aria-label={title} className="space-y-4">
      <p className="label-caps">{title}</p>
      <div className="space-y-4">
        {threads.map((thread) => (
          <ThreadCard key={`${thread.kind}-${thread.name}`} thread={thread} human={human} />
        ))}
      </div>
    </section>
  )
}

function ThreadCard({ thread, human }: { thread: Thread; human: (d: string) => string }) {
  const maxCount = Math.max(...thread.perDay.map((d) => d.count), 1)
  return (
    <article className="rounded-xl border border-hairline bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary font-serif text-lg text-primary-foreground"
          >
            {entityMonogram(thread.name)}
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-serif text-2xl text-ink">{thread.name}</h3>
            <p className="font-mono text-[11px] text-ink-3">
              {thread.findingCount} findings · {thread.dayCount} days · {human(thread.firstDate)} →{" "}
              {human(thread.lastDate)}
            </p>
          </div>
        </div>
        <div className="flex items-end gap-0.5" aria-hidden title="Mentions per day">
          {thread.perDay.map((day) => (
            <span
              key={day.date}
              className="w-1.5 rounded-sm bg-primary/80"
              style={{ height: `${Math.max(12, Math.round((day.count / maxCount) * 32))}px` }}
            />
          ))}
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-2">
        <span className="font-medium text-primary">Latest ({human(thread.latest.date)}):</span>{" "}
        {thread.latest.summary}
      </p>

      <details className="group mt-4 border-t border-hairline pt-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] font-semibold tracking-[0.12em] text-ink-3 uppercase transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
          Timeline · {thread.timeline.length} occurrence{thread.timeline.length === 1 ? "" : "s"}
          <ChevronDown className="size-3.5 transition-transform duration-200 group-open:rotate-180" strokeWidth={1.5} />
        </summary>
        <ol className="mt-4 ml-2 space-y-4 border-l-2 border-hairline pl-5">
          {thread.timeline.map((event, i) => (
            <TimelineEvent key={`${event.date}-${i}`} event={event} human={human} />
          ))}
        </ol>
      </details>
    </article>
  )
}

function TimelineEvent({ event, human }: { event: ThreadEvent; human: (d: string) => string }) {
  return (
    <li className="relative">
      <span aria-hidden className="absolute top-1.5 -left-[27px] size-2.5 rounded-full border-2 border-primary bg-paper" />
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] font-semibold text-primary">{human(event.date)}</span>
        <Badge variant="muted">{event.kind}</Badge>
        <span className="text-[11px] text-ink-3">{event.topic}</span>
      </p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{event.summary}</p>
      {event.kenyaAngle ? (
        <p className="mt-1 text-xs text-ink-2 italic">Kenya angle: {event.kenyaAngle}</p>
      ) : null}
      <p className="mt-1 text-xs">
        <a href={event.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
          {event.articleTitle}
        </a>{" "}
        <span className="font-mono text-[10px] text-ink-3">· {event.source}</span>
      </p>
    </li>
  )
}
