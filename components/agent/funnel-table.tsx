import {
  DISCARD_REASONS,
  FUNNEL_METRICS,
  type FunnelReport,
  type FunnelSlice,
} from "@/lib/engine/funnel"

function Table({ title, rows }: { title: string; rows: [string, FunnelSlice][] }) {
  if (!rows.length) return null
  return (
    <div className="overflow-x-auto">
      <p className="label-caps mb-2">{title}</p>
      <table className="w-full border-collapse text-left font-mono text-[10px]">
        <thead>
          <tr className="border-b border-hairline text-ink-3">
            <th className="py-1.5 pr-3 font-normal">bucket</th>
            {FUNNEL_METRICS.map((metric) => (
              <th key={metric.key} className="py-1.5 pr-3 font-normal whitespace-nowrap">
                {metric.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, slice]) => (
            <tr key={name} className="border-b border-hairline/70">
              <td className="max-w-[180px] truncate py-1.5 pr-3 text-ink" title={name}>
                {name}
              </td>
              {FUNNEL_METRICS.map((metric) => (
                <td key={metric.key} className="py-1.5 pr-3 tabular-nums text-ink-2">
                  {slice[metric.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function FunnelTable({ funnel }: { funnel?: FunnelReport | null }) {
  if (!funnel) return null
  const totals = funnel.totals
  const discards = Object.entries(funnel.discards).filter(([, count]) => count > 0)
  const sourceRows = Object.entries(funnel.bySource).sort((a, b) => b[1].uniqueUrls - a[1].uniqueUrls)
  const topicRows = Object.entries(funnel.byTopic).sort((a, b) => b[1].uniqueUrls - a[1].uniqueUrls)
  return (
    <section className="space-y-4 rounded-xl border border-hairline bg-paper p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="label-caps">Research funnel</p>
        {funnel.windowHours ? (
          <span className="font-mono text-[10px] text-ink-3">window {funnel.windowHours}h</span>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {FUNNEL_METRICS.map((metric) => (
          <div key={metric.key} className="rounded-lg border border-hairline px-3 py-2">
            <p className="font-mono text-lg leading-none text-ink">{totals[metric.key]}</p>
            <p className="mt-1 text-[9px] tracking-[0.1em] text-ink-3 uppercase">{metric.label}</p>
          </div>
        ))}
      </div>
      {discards.length ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hairline pt-3 font-mono text-[10px] text-ink-2">
          <span className="label-caps text-ink-3">Discards</span>
          {discards.map(([reason, count]) => (
            <span key={reason}>
              <span className="text-ink">{reason}</span> {count}
            </span>
          ))}
        </div>
      ) : null}
      <div className="space-y-4 border-t border-hairline pt-4">
        <Table title="By source adapter" rows={sourceRows} />
        <Table title="By topic" rows={topicRows} />
      </div>
      <p className="sr-only">
        {DISCARD_REASONS.join(", ")}
      </p>
    </section>
  )
}
