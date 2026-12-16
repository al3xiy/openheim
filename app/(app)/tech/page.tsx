import { ChevronDown } from "lucide-react"

import { getFindingsByDay } from "@/lib/archive"
import { getSettings } from "@/lib/settings"
import { localDateString, localParts } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { FindingRow } from "@/components/archive/finding-row"
import { EmptyState } from "@/components/ui/card"

export const dynamic = "force-dynamic"

/**
 * Tech — the raw results the desk filed, by day. Today (or the latest
 * filed day) is open at the top under its date; every earlier day sits
 * below in its own collapsed section. This is the evidence under the
 * reports, not the reports themselves (those live on /panel + /reports).
 */
export default async function TechPage() {
  const settings = await getSettings()
  const byDay = await getFindingsByDay(31)
  const days = [...byDay.entries()]
  const today = localDateString(new Date(), settings.timezone)
  const [leadDay, ...previousDays] = days
  const leadIsToday = leadDay?.[0] === today

  const human = (date: string) =>
    localParts(new Date(`${date}T12:00:00Z`), settings.timezone).humanShort

  return (
    <div className="space-y-10">
      <PageHeader
        title="Tech"
        description="Everything the desk found, filed by day — the evidence under each edition, before the writing."
      />

      {days.length === 0 ? (
        <EmptyState
          title="Nothing filed yet."
          detail="Run the agent and today's results will land here, newest day first."
        />
      ) : (
        <>
          <section aria-label={leadIsToday ? "Today's results" : "Latest results"}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="display-title text-3xl">
                {leadIsToday ? "Today — " : ""}
                <span className="text-primary">{human(leadDay[0])}</span>
              </h2>
              <p className="font-mono text-xs text-ink-3">
                {leadDay[1].length} result{leadDay[1].length === 1 ? "" : "s"}
                {leadIsToday ? "" : " · latest filed day"}
              </p>
            </div>
            <div className="mt-4 rounded-xl border border-hairline bg-paper px-5">
              {leadDay[1].map((finding) => (
                <FindingRow key={finding.id} finding={finding} />
              ))}
            </div>
          </section>

          {previousDays.length ? (
            <section aria-label="Previous days" className="space-y-3">
              <p className="label-caps">Previous days</p>
              {previousDays.map(([date, list]) => (
                <details
                  key={date}
                  className="group overflow-hidden rounded-xl border border-hairline bg-paper"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
                    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-serif text-xl text-ink">{human(date)}</span>
                      <span className="font-mono text-[11px] text-ink-3">
                        {list.length} result{list.length === 1 ? "" : "s"}
                      </span>
                      <span className="max-w-md truncate text-xs text-ink-3 italic">
                        {list[0]?.summary}
                      </span>
                    </span>
                    <ChevronDown
                      className="size-4 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180"
                      strokeWidth={1.5}
                    />
                  </summary>
                  <div className="border-t border-hairline px-5">
                    {list.map((finding) => (
                      <FindingRow key={finding.id} finding={finding} />
                    ))}
                  </div>
                </details>
              ))}
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
