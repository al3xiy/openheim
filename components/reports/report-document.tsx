import Link from "next/link"
import Image from "next/image"
import type { ReportJSON } from "@/lib/report/schema"
import { localParts } from "@/lib/time"
import { RatingWidget } from "./rating-widget"

function glyph(sentiment: number) {
  return sentiment > 0.15 ? "▲" : sentiment < -0.15 ? "▼" : "■"
}

function bar(score: number) {
  const filled = Math.max(0, Math.min(10, Math.round(((score + 1) / 2) * 10)))
  return "█".repeat(filled) + "░".repeat(10 - filled)
}

export function ReportDocument({
  report,
  reportId,
  number,
  localDate,
  timezone,
  feedback,
}: {
  report: ReportJSON
  reportId: string
  number: number
  localDate: string
  timezone: string
  feedback?: { usefulness: number; actedOn: boolean; note: string | null } | null
}) {
  const date = localParts(new Date(`${localDate}T12:00:00Z`), timezone)
  return (
    <article className="space-y-12">
      <header className="space-y-4 border-y border-ink py-8 text-center">
        <Image
          src="/android-chrome-512x512.png"
          alt="Openheim"
          width={48}
          height={48}
          className="mx-auto size-12 rounded-xl"
        />
        <p className="font-serif text-3xl tracking-[0.3em] text-ink">OPENHEIM</p>
        <p className="label-caps">
          Issue No. {number} · {date.human} · Nairobi
        </p>
      </header>

      <section className="space-y-5">
        <p className="label-caps">Lead</p>
        <h1 className="display-title text-4xl lg:text-5xl">{report.headline}</h1>
        <p className="max-w-3xl font-serif text-lg italic text-ink-2">{report.deck}</p>
        <h2 className="display-title pt-4 text-2xl">{report.lead.title}</h2>
        <p className="font-serif italic text-ink-2">{report.lead.dek}</p>
        {report.lead.body.map((paragraph, index) => (
          <p key={index} className="max-w-3xl font-serif text-[15px] leading-relaxed">
            {paragraph}
          </p>
        ))}
        <div className="flex flex-wrap gap-4 text-xs">
          {report.lead.sourceUrls.map((url, index) => (
            <Link key={url} href={url} target="_blank" rel="noreferrer" className="border-b border-ink">
              Read at source {index + 1} →
            </Link>
          ))}
        </div>
      </section>

      {report.sections.map((section) => (
        <section key={section.key} className="space-y-6 border-t border-hairline pt-8">
          <p className="label-caps">{section.title}</p>
          <div className="grid gap-8 md:grid-cols-2">
            {section.items.map((item) => (
              <article key={`${section.key}-${item.url}`} className="space-y-2">
                <h3 className="display-title text-xl leading-snug">
                  <Link href={item.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {item.title}
                  </Link>
                </h3>
                <p className="text-sm text-ink-2">{item.summary}</p>
                <p className="font-serif text-sm italic text-ink-3">{item.whyItMatters}</p>
                <p className="text-[10px] tracking-[0.1em] text-ink-3 uppercase">
                  {glyph(item.sentiment)} {item.kind.toLowerCase()} · {item.source}
                  {item.windowLabel
                    ? ` · ${item.windowLabel === "today" ? "today" : "past 48h"}`
                    : ""}
                </p>
              </article>
            ))}
          </div>
        </section>
      ))}

      {report.sentimentBoard.length ? (
        <section className="space-y-4 border-t border-hairline pt-8">
          <p className="label-caps">Sentiment board</p>
          <div className="space-y-2">
            {report.sentimentBoard.map((entry) => (
              <div key={entry.topic} className="grid grid-cols-[1fr_70px_150px_1.4fr] items-center gap-3 text-xs">
                <span>{entry.topic}</span>
                <span className="font-mono">
                  {entry.trend === "up" ? "▲" : entry.trend === "down" ? "▼" : "■"} {entry.score.toFixed(2)}
                </span>
                <span className="font-mono text-[10px]">{bar(entry.score)}</span>
                <span className="font-serif italic text-ink-3">{entry.note}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="border border-ink p-6">
        <p className="label-caps mb-3">Reality check</p>
        <p className="font-serif text-sm leading-relaxed">{report.realityCheck}</p>
      </section>

      {report.today.length ? (
        <section className="space-y-3 border-t border-hairline pt-8">
          <p className="label-caps">Do today</p>
          {report.today.map((action) => (
            <div key={action.title} className="space-y-1">
              <p className="text-sm">
                ☐ {action.title} <span className="text-xs text-ink-3">({action.minutes} min)</span>
              </p>
              <p className="text-sm text-ink-2">{action.detail}</p>
              <div className="flex gap-3">
                {action.sourceUrls.map((url) => (
                  <Link key={url} href={url} target="_blank" rel="noreferrer" className="text-[10px] uppercase text-ink-3">
                    source →
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {report.objectives.short.length || report.objectives.long.length ? (
        <section className="grid gap-8 border-t border-hairline pt-8 md:grid-cols-2">
          <div className="space-y-3">
            <p className="label-caps">Next 30 days</p>
            {report.objectives.short.map((objective) => (
              <div key={objective.title}>
                <p className="text-sm">{objective.title}</p>
                <p className="text-xs text-ink-3">
                  {objective.metric} · due in {objective.dueInDays} days
                </p>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <p className="label-caps">Long game</p>
            {report.objectives.long.map((objective) => (
              <div key={objective.title}>
                <p className="text-sm">{objective.title}</p>
                <p className="text-xs text-ink-3">
                  {objective.metric} · {objective.horizonMonths} months
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {report.buildThis.length ? (
        <section className="space-y-4 border-t border-hairline pt-8">
          <p className="label-caps">Build this</p>
          {report.buildThis.map((build) => (
            <div key={build.name} className="space-y-1">
              <p className="display-title text-xl">{build.name}</p>
              <p className="text-sm text-ink-2">{build.pitch}</p>
              <p className="font-serif text-sm italic text-ink-3">
                Customer: {build.customer} · Why now: {build.whyNow} · Effort {build.effort}/5 · First step:{" "}
                {build.firstStep}
              </p>
            </div>
          ))}
        </section>
      ) : null}

      {report.researchNext.length ? (
        <section className="space-y-3 border-t border-hairline pt-8">
          <p className="label-caps">Research next</p>
          {report.researchNext.map((research) => (
            <p key={research.question} className="text-sm">
              {research.question} <span className="font-serif italic text-ink-3">— {research.why}</span>
            </p>
          ))}
        </section>
      ) : null}

      {report.techRadar.length ? (
        <section className="space-y-3 border-t border-hairline pt-8">
          <p className="label-caps">Tech radar</p>
          <div className="flex flex-wrap gap-2">
            {report.techRadar.map((tech) => (
              <span key={tech.name} className="border border-hairline px-3 py-1.5 text-xs">
                <span className="mr-2 font-mono text-[10px] uppercase">{tech.ring}</span>
                {tech.name}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {report.coverageNote ? (
        <p className="font-serif text-xs italic text-ink-3">{report.coverageNote}</p>
      ) : null}

      <RatingWidget
        reportId={reportId}
        initialScore={feedback?.usefulness}
        initialActedOn={feedback?.actedOn}
        initialNote={feedback?.note}
      />
    </article>
  )
}
