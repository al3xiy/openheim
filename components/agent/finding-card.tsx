import Link from "next/link"

import { Badge } from "@/components/ui/badge"

export type FindingPayload = {
  title?: string
  summary?: string
  whyItMatters?: string
  sentiment?: number
  source?: string
  url?: string
  kind?: string
}

const KIND_VARIANTS: Record<string, "success" | "info" | "warning" | "danger" | "violet" | "pink" | "muted"> = {
  RELEASE: "success",
  RESEARCH: "info",
  OPINION: "muted",
  TUTORIAL: "violet",
  RUMOUR: "warning",
  FUNDING: "pink",
  OTHER: "muted",
}

function sentimentLabel(sentiment?: number) {
  if (sentiment == null) return { glyph: "■", className: "text-ink-3" }
  if (sentiment > 0.15) return { glyph: "▲", className: "text-emerald-600" }
  if (sentiment < -0.15) return { glyph: "▼", className: "text-rose-600" }
  return { glyph: "■", className: "text-ink-3" }
}

export function FindingCard({ finding }: { finding: FindingPayload }) {
  const sentiment = sentimentLabel(finding.sentiment)
  return (
    <article className="rounded-xl border border-hairline bg-paper p-4 transition-colors hover:border-primary/50">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Badge variant={KIND_VARIANTS[finding.kind ?? ""] ?? "muted"}>
          {finding.kind?.toLowerCase() ?? "signal"}
        </Badge>
        <span className={`font-mono text-[10px] ${sentiment.className}`}>{sentiment.glyph}</span>
      </div>
      <p className="mt-2 text-sm leading-snug">{finding.title ?? "Finding"}</p>
      {finding.summary ? <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{finding.summary}</p> : null}
      {finding.whyItMatters ? (
        <p className="mt-2 font-serif text-xs italic text-ink-3">{finding.whyItMatters}</p>
      ) : null}
      {finding.url ? (
        <Link
          href={finding.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-[10px] tracking-[0.1em] text-primary uppercase hover:underline"
        >
          {finding.source ?? "source"} →
        </Link>
      ) : null}
    </article>
  )
}
