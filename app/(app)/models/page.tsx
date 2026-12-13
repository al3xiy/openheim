import { getSettings } from "@/lib/settings"
import { providerStatus } from "@/lib/env"
import { cachedModels, disabledModels, KNOWN_LIMITS } from "@/lib/llm/registry"
import { usageForDay } from "@/lib/llm/usage"
import { PageHeader } from "@/components/page-header"
import { HairlineCard } from "@/components/ui/card"
import { ModelsEditor } from "@/components/models/models-editor"

export const dynamic = "force-dynamic"

export default async function ModelsPage() {
  const settings = await getSettings()
  let usage: Awaited<ReturnType<typeof usageForDay>> = []
  try {
    usage = await usageForDay()
  } catch {
    usage = []
  }
  const live = cachedModels() ?? []

  return (
    <div className="space-y-12">
      <PageHeader
        title="Models"
        description="Groq free tiers are small and models churn. The chain, the limiter and the fallbacks live here."
      >
        <span className="text-[10px] uppercase text-ink-3">
          {providerStatus.groq ? "Groq key configured" : "GROQ_API_KEY missing"}
        </span>
      </PageHeader>

      <ModelsEditor
        initialChain={settings.modelChain}
        initialLive={live}
        disabled={disabledModels()}
      />

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-4">Today&apos;s usage</p>
        {usage.length === 0 ? (
          <p className="text-sm text-ink-3">No model calls today.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink">
                  {["Model", "Requests", "Tokens in", "Tokens out", "Rate limited", "Failures", "Daily cap"].map((header) => (
                    <th key={header} className="py-2 pr-4 font-normal uppercase tracking-[0.1em] text-ink-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {usage.map((row) => (
                  <tr key={row.id} className="border-b border-hairline">
                    <td className="py-2 pr-4 font-mono">{row.model}</td>
                    <td className="py-2 pr-4 font-mono">{row.requests}</td>
                    <td className="py-2 pr-4 font-mono">{row.tokensIn}</td>
                    <td className="py-2 pr-4 font-mono">{row.tokensOut}</td>
                    <td className="py-2 pr-4 font-mono">{row.rateLimited}</td>
                    <td className="py-2 pr-4 font-mono">{row.failures}</td>
                    <td className="py-2 pr-4 font-mono text-ink-3">
                      {KNOWN_LIMITS[row.model]?.requestsPerDay ?? "verify"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 font-serif text-xs italic text-ink-3">
          Free limits are verified at build time and kept conservative. The limiter paces tokens per minute; the chain falls
          through on 429, 400 and decommissioned models.
        </p>
      </section>

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-4">Daily cap guard</p>
        <HairlineCard>
          <p className="text-sm text-ink-2">
            Optional LLM work stops when a model passes 85% of its daily request cap. Analysis and synthesis continue on the
            next model in the chain.
          </p>
        </HairlineCard>
      </section>
    </div>
  )
}
