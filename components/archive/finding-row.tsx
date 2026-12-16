import { hasKenyaAngle, type ArchiveFinding } from "@/lib/archive"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

function importanceDots(importance: number): string {
  const filled = Math.max(0, Math.min(5, importance))
  return "●".repeat(filled) + "○".repeat(5 - filled)
}

/** One filed result: what was found, why it matters, and where it came from. */
export function FindingRow({ finding }: { finding: ArchiveFinding }) {
  return (
    <article className="border-b border-hairline py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-caps text-primary">{finding.topic}</span>
        <Badge variant="muted">{finding.kind}</Badge>
        {finding.entities.slice(0, 4).map((entity) => (
          <Badge key={entity} variant="outline">
            {entity}
          </Badge>
        ))}
        <span
          className="ml-auto font-mono text-[10px] tracking-[0.08em] text-ink-3"
          aria-label={`Importance ${finding.importance} of 5`}
          title={`Importance ${finding.importance}/5`}
        >
          <span className="text-primary">{importanceDots(finding.importance)}</span>
        </span>
      </div>

      <p className="mt-2 text-[15px] leading-relaxed font-medium text-ink">{finding.summary}</p>
      {finding.whyItMatters ? (
        <p className="mt-1 font-serif text-[15px] text-ink-2 italic">{finding.whyItMatters}</p>
      ) : null}

      {hasKenyaAngle(finding.kenyaAngle) ? (
        <p className="mt-3 rounded-lg border border-primary/30 bg-accent/50 px-3 py-2 text-xs leading-relaxed text-ink-2">
          <span className="font-semibold tracking-[0.1em] text-primary uppercase">Kenya angle · </span>
          {finding.kenyaAngle}
        </p>
      ) : null}

      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
        <a
          href={finding.url}
          target="_blank"
          rel="noreferrer"
          className={cn("font-medium text-ink underline decoration-hairline underline-offset-4 hover:text-primary")}
        >
          {finding.articleTitle}
        </a>
        <span className="font-mono text-[10px] text-ink-3">{finding.source}</span>
        <span className="font-mono text-[10px] text-ink-3">
          sentiment {finding.sentiment.toFixed(1)} · hype {finding.hype.toFixed(1)}
        </span>
      </p>
    </article>
  )
}
