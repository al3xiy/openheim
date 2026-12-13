import Link from "next/link"

export type FindingPayload = {
  title?: string
  summary?: string
  whyItMatters?: string
  sentiment?: number
  source?: string
  url?: string
  kind?: string
}

function glyph(sentiment?: number) {
  if (sentiment == null) return "■"
  if (sentiment > 0.15) return "▲"
  if (sentiment < -0.15) return "▼"
  return "■"
}

export function FindingCard({ finding }: { finding: FindingPayload }) {
  return (
    <article className="border border-hairline p-4 transition-colors hover:border-ink">
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="text-sm leading-snug">{finding.title ?? "Finding"}</p>
        <span className="font-mono text-xs text-ink-3" title={finding.kind}>
          {glyph(finding.sentiment)}
        </span>
      </div>
      {finding.summary ? <p className="text-xs leading-relaxed text-ink-2">{finding.summary}</p> : null}
      {finding.whyItMatters ? (
        <p className="mt-2 font-serif text-xs italic text-ink-3">{finding.whyItMatters}</p>
      ) : null}
      {finding.url ? (
        <Link
          href={finding.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-[10px] tracking-[0.1em] text-ink-3 uppercase hover:text-ink"
        >
          {finding.source ?? "source"} →
        </Link>
      ) : null}
    </article>
  )
}
