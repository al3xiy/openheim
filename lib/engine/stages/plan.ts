import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { queryExpansionSchema } from "@/lib/llm/schemas"
import { queryExpansionUser, editorSystem } from "@/lib/llm/prompts"
import { hasSearchProvider } from "@/lib/search"
import { bumpFunnel, createFunnel } from "../funnel"
import type { PlannedFeedTask, PlannedQuery, RunCursor } from "../types"
import type { StageFn } from "./context"

export const planStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  const queries: PlannedQuery[] = []

  for (const seed of cursor.seedQueries ?? []) {
    queries.push({ q: seed, topic: "Focused research" })
  }

  const topicQueryCap = Math.max(12, Math.min(ctx.settings.dailySearchBudget, 30))
  // First query per topic, then watchlist movers, then second topic queries:
  // interleaving keeps the cap from starving either topics or entities now
  // that the watchlist is large (entities are weight-ordered by getDeskData
  // callers passing them sorted; slice keeps the highest-signal subset).
  for (const topic of ctx.topics) {
    const first = topic.queries[0]
    if (first) queries.push({ q: first, topic: topic.name })
  }
  for (const entity of [...ctx.entities].sort((a, b) => b.weight - a.weight).slice(0, 12)) {
    if (entity.handles?.x) {
      queries.push({ q: `site:x.com "${entity.handles.x}"`, topic: "Watchlist", prefer: "serper" })
    } else {
      queries.push({ q: `${entity.name} announcement`, topic: "Watchlist" })
    }
  }
  for (const topic of ctx.topics) {
    const second = topic.queries[1]
    if (second) queries.push({ q: second, topic: topic.name })
  }

  if (haveGroq() && (cursor.llmCalls ?? 0) < 4) {
    const expansion = await chatJSON({
      role: "fast",
      chain: ctx.settings.modelChain,
      system: editorSystem(ctx.settings.profileContext),
      user: queryExpansionUser({
        topics: ctx.topics.map((topic) => ({ name: topic.name, queries: topic.queries })),
        entities: ctx.entities.map((entity) => ({ name: entity.name, aliases: entity.aliases })),
      }),
      schema: queryExpansionSchema,
      maxTokens: 400,
      temperature: 0.6,
      onEvent: async (event) => {
        if (event.kind === "LLM_CALL") cursor.llmCalls = (cursor.llmCalls ?? 0) + 1
        await ctx.emit(event)
      },
    })
    if (expansion) {
      for (const query of expansion.data.queries) {
        queries.push({ q: query, topic: "Editor's expansion" })
      }
    }
  }

  const unique: PlannedQuery[] = []
  const seen = new Set<string>()
  for (const query of queries) {
    const key = query.q.toLowerCase().trim()
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(query)
    if (unique.length >= topicQueryCap) break
  }

  const feeds: PlannedFeedTask[] = ctx.feeds
    .filter((feed) => feed.enabled)
    .map((feed) => ({
      feedId: feed.id,
      kind: feed.kind as PlannedFeedTask["kind"],
      name: feed.name,
      url: feed.url,
    }))

  const offline = !hasSearchProvider()
  cursor.funnel ??= createFunnel()
  for (const query of unique) bumpFunnel(cursor.funnel, "queriesPlanned", { topic: query.topic })
  if (offline) {
    await ctx.emit({
      kind: "SEARCH_FAIL",
      level: "EMPTY",
      message: "web search offline today · keyless sources only",
      meta: { offline: true },
    })
  }

  cursor.plan = {
    queries: unique,
    feeds,
    generatedAt: new Date().toISOString(),
    offline,
  }
  cursor.collectQueue = { searches: unique, feeds }
  cursor.searchOffline = offline
  cursor.coverage = offline ? ["Web search offline today; keyless sources only."] : []
  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `plan ready · ${unique.length} queries · ${feeds.length} keyless sources`,
  })
  await ctx.persist(cursor)
  return true
}
