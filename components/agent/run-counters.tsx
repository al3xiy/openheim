import type { AgentRun } from "./types"

export function RunCounters({ run }: { run: AgentRun }) {
  const stats = run.stats ?? {
    queries: 0,
    sitesFound: 0,
    failures: 0,
    empties: 0,
    llmCalls: 0,
    tokens: 0,
  }
  const items = [
    { label: "queries", value: stats.queries },
    { label: "sites found", value: stats.sitesFound },
    { label: "failures", value: stats.failures },
    { label: "empty", value: stats.empties },
    { label: "llm calls", value: stats.llmCalls },
  ]
  return (
    <div className="grid grid-cols-5 gap-2 border-y border-hairline py-3">
      {items.map((item) => (
        <div key={item.label}>
          <p className="font-mono text-base leading-none">{item.value}</p>
          <p className="mt-1 text-[9px] tracking-[0.12em] text-ink-3 uppercase">{item.label}</p>
        </div>
      ))}
    </div>
  )
}
