import { normalizeUrl } from "@/lib/extract/normalize"
import { isRunCancelled } from "../cancelled"
import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import { inferTopic } from "../topics"
import { searchWeb } from "@/lib/search"
import { collectFeed } from "@/lib/sources"
import { updateFeedHealth } from "@/lib/sources/helpers"
import type { Candidate, PlannedFeedTask, PlannedQuery, RunCursor } from "../types"
import type { StageFn } from "./context"

type TaskOutcome = {
  candidates: Candidate[]
  adapter: string
  topic: string
  queriesExecuted: number
  resultsReturned: number
}

const MAX_SITE_EVENTS = 80
const CONCURRENCY = 4

type CollectTask =
  | { kind: "feed"; feed: PlannedFeedTask }
  | { kind: "search"; search: PlannedQuery }

export const collectStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  if (!cursor.collectQueue) {
    cursor.collectQueue = { searches: cursor.plan?.queries ?? [], feeds: cursor.plan?.feeds ?? [] }
  }
  cursor.sites ??= []
  cursor.funnel ??= createFunnel()

  const sourceCtx = {
    emit: async (event: {
      kind: string
      level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
      message: string
      meta?: Record<string, unknown>
    }) => {
      await ctx.emit(event)
    },
    topics: ctx.topics.map((topic) => ({ name: topic.name, weight: topic.weight })),
    entities: ctx.entities.map((entity) => ({
      name: entity.name,
      aliases: entity.aliases,
      handles: entity.handles,
    })),
  }

  const addCandidates = async (candidates: Candidate[], adapter: string, topic: string) => {
    for (const candidate of candidates) {
      const normalized: Candidate = {
        ...candidate,
        url: normalizeUrl(candidate.url),
        adapter,
        topic: inferTopic({ ...candidate, topic: candidate.topic ?? topic }, ctx.topics),
      }
      if (cursor.sites!.some((site) => site.url === normalized.url)) {
        discardFunnel(cursor.funnel!, "duplicate_url")
        continue
      }
      cursor.sites!.push(normalized)
      if (
        cursor.allSites &&
        !cursor.allSites.some((site) => site.url === normalized.url)
      ) {
        cursor.allSites.push(normalized)
      }
      ctx.metrics.sitesFound += 1
      bumpFunnel(cursor.funnel!, "uniqueUrls", {
        source: normalized.adapter,
        topic: normalized.topic,
      })
      if (cursor.sites!.length <= MAX_SITE_EVENTS) {
        await ctx.emit({
          kind: "SITE_FOUND",
          level: "INFO",
          message: `${normalized.source} · ${normalized.title.slice(0, 120)}`,
          meta: {
            url: normalized.url,
            title: normalized.title,
            domain: normalized.source,
            adapter: normalized.adapter,
            topic: normalized.topic,
          },
        })
      }
    }
  }

  const runTask = async (task: CollectTask): Promise<TaskOutcome> => {
    if (task.kind === "feed") {
      let candidates = await collectFeed(task.feed, sourceCtx)
      if (task.feed.kind === "REDDIT" && candidates.length === 0) {
        // r/LocalLLaMA RSS is often blocked; fall back to web search for the subreddit.
        const query = `site:reddit.com/${task.feed.name} (LLM OR AI OR model OR inference)`
        const outcome = await searchWeb(
          { query, freshness: "day", prefer: "serper" },
          {
            dailyBudget: ctx.settings.dailySearchBudget,
            emit: async (event) => {
              await ctx.emit(event)
            },
          },
        )
        if (outcome.results.length) {
          candidates = outcome.results.map((result) => ({
            url: result.url,
            title: result.title,
            source: "reddit.com",
            publishedAt: result.publishedAt,
            excerpt: result.snippet,
            rawContent: result.rawContent,
            highlights: result.highlights,
            via: "search" as const,
            provider: result.provider,
          }))
          void updateFeedHealth(task.feed.feedId, true, `${candidates.length} search items`)
          await ctx.emit({
            kind: "FEED_OK",
            level: "SUCCESS",
            message: `${task.feed.name} · ${candidates.length} search fallback items`,
            meta: { feed: task.feed.name, fallback: "search" },
          })
        } else if (outcome.skippedByQuota) {
          discardFunnel(cursor.funnel!, "quota_skipped")
        }
      }
      return {
        candidates,
        adapter: task.feed.name,
        topic: "General",
        queriesExecuted: 0,
        resultsReturned: candidates.length,
      }
    }
    const outcome = await searchWeb(
      { query: task.search.q, freshness: "day", prefer: task.search.prefer },
      {
        dailyBudget: ctx.settings.dailySearchBudget,
        emit: async (event) => {
          await ctx.emit(event)
        },
      },
    )
    if (outcome.skippedByQuota) discardFunnel(cursor.funnel!, "quota_skipped")
    const adapter = outcome.provider ? `search:${outcome.provider}` : "search:none"
    return {
      candidates: outcome.results.map((result) => ({
        url: result.url,
        title: result.title,
        source: result.source,
        publishedAt: result.publishedAt,
        excerpt: result.snippet,
        rawContent: result.rawContent,
        highlights: result.highlights,
        topic: task.search.topic,
        adapter,
        via: "search" as const,
        provider: result.provider,
      })),
      adapter,
      topic: task.search.topic,
      queriesExecuted: 1,
      resultsReturned: outcome.results.length,
    }
  }

  while (ctx.timeLeft() > 0) {
    if (await isRunCancelled(ctx.run.id)) {
      cursor.cancelled = true
      await ctx.persist(cursor)
      return true
    }
    const queue = cursor.collectQueue!
    const tasks: CollectTask[] = []
    while (tasks.length < CONCURRENCY) {
      const feed = queue.feeds.shift()
      if (feed) {
        tasks.push({ kind: "feed", feed })
        continue
      }
      const search = queue.searches.shift()
      if (search) {
        tasks.push({ kind: "search", search })
        continue
      }
      break
    }
    if (tasks.length === 0) {
      cursor.coverage = [
        ...(cursor.coverage ?? []),
        ...(cursor.sites.length === 0 ? ["No sources were reachable today."] : []),
      ]
      await ctx.emit({
        kind: "STAGE_DONE",
        level: "SUCCESS",
        message: `collection done · ${cursor.sites.length} candidate sites`,
      })
      await ctx.persist(cursor)
      return true
    }
    const results = await Promise.all(tasks.map((task) => runTask(task)))
    for (const result of results) {
      const scope = { source: result.adapter, topic: result.topic }
      bumpFunnel(cursor.funnel!, "queriesExecuted", scope, result.queriesExecuted)
      bumpFunnel(cursor.funnel!, "resultsReturned", scope, result.resultsReturned)
      await addCandidates(result.candidates, result.adapter, result.topic)
    }
    await ctx.persist(cursor)
  }
  return false
}
