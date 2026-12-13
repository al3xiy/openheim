import { desc } from "drizzle-orm"

import { getDb } from "@/db"
import { sourceFeeds, topics, watchEntities } from "@/db/schema"
import { providerStatus } from "@/lib/env"
import { quotaSnapshot } from "@/lib/search/governor"
import { PageHeader } from "@/components/page-header"
import { HairlineCard } from "@/components/ui/card"
import {
  AddEntityForm,
  AddFeedForm,
  AddTopicForm,
  RemoveEntity,
  RemoveFeed,
  RemoveTopic,
  ToggleEntity,
  ToggleFeed,
  ToggleTopic,
} from "@/components/sources/source-manager"

export const dynamic = "force-dynamic"

export default async function SourcesPage() {
  let topicRows: (typeof topics.$inferSelect)[] = []
  let entityRows: (typeof watchEntities.$inferSelect)[] = []
  let feedRows: (typeof sourceFeeds.$inferSelect)[] = []
  let quotas: { provider: string; used: number; cap: number; scope: string }[] = []
  try {
    const db = getDb()
    topicRows = await db.select().from(topics).orderBy(desc(topics.weight))
    entityRows = await db.select().from(watchEntities).orderBy(desc(watchEntities.weight))
    feedRows = await db.select().from(sourceFeeds).orderBy(sourceFeeds.name)
    quotas = await quotaSnapshot()
  } catch {
    quotas = []
  }

  return (
    <div className="space-y-14">
      <PageHeader
        title="Sources"
        description="What the desk reads: topics, the watchlist, feeds with health, and the search quotas that protect the free tiers."
      />

      <section className="space-y-5">
        <div className="flex items-baseline justify-between">
          <p className="label-caps">Search providers</p>
          <span className="text-[10px] uppercase text-ink-3">
            {providerStatus.tavily ? "Tavily on" : "Tavily off"} · {providerStatus.exa ? "Exa on" : "Exa off"} ·{" "}
            {providerStatus.serper ? "Serper on" : "Serper off"}
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {quotas.map((quota) => (
            <HairlineCard key={quota.provider} className="space-y-2">
              <p className="text-sm">{quota.provider}</p>
              <p className="font-mono text-xs text-ink-3">
                {quota.used} / {quota.cap} {quota.scope === "all" ? "one-time" : "month"}
              </p>
              <div className="h-px bg-hairline">
                <div className="h-px bg-ink" style={{ width: `${Math.min(100, (quota.used / quota.cap) * 100)}%` }} />
              </div>
            </HairlineCard>
          ))}
          {quotas.length === 0 ? <p className="text-sm text-ink-3">Quota data unavailable.</p> : null}
        </div>
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Topics</p>
        <AddTopicForm />
        <div className="mt-4 space-y-2">
          {topicRows.map((topic) => (
            <div key={topic.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline py-3">
              <div className="max-w-2xl">
                <p className="text-sm">{topic.name}</p>
                <p className="text-xs text-ink-3">
                  weight {topic.weight} · {topic.queries.join(" · ") || "no queries"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <ToggleTopic id={topic.id} enabled={topic.enabled} />
                <RemoveTopic id={topic.id} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Watchlist</p>
        <AddEntityForm />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {entityRows.map((entity) => (
            <div key={entity.id} className="flex items-start justify-between gap-3 border border-hairline p-3">
              <div>
                <p className="text-sm">{entity.name}</p>
                <p className="text-[10px] uppercase text-ink-3">
                  {entity.kind}
                  {entity.handles?.x ? ` · x/${entity.handles.x}` : ""}
                  {entity.handles?.github ? ` · ${entity.handles.github}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <ToggleEntity id={entity.id} enabled={entity.enabled} />
                <RemoveEntity id={entity.id} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Feeds & health</p>
        <AddFeedForm />
        <div className="mt-4 space-y-2">
          {feedRows.map((feed) => (
            <div key={feed.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline py-3">
              <div>
                <p className="text-sm">
                  {feed.name} <span className="ml-2 font-mono text-[10px] text-ink-3">{feed.kind}</span>
                </p>
                <p className="text-xs text-ink-3">
                  {feed.lastStatus ?? "never checked"}
                  {feed.failStreak ? ` · fail streak ${feed.failStreak}` : ""}
                  {feed.url ? ` · ${feed.url}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-ink-3">{feed.enabled ? "enabled" : "disabled"}</span>
                <ToggleFeed id={feed.id} enabled={feed.enabled} />
                <RemoveFeed id={feed.id} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
