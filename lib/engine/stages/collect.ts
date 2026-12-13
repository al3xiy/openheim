import { normalizeUrl } from "@/lib/extract/normalize"
import { isRunCancelled } from "../cancelled"
import { searchWeb } from "@/lib/search"
import { collectFeed } from "@/lib/sources"
import type { Candidate, PlannedFeedTask, PlannedQuery, RunCursor } from "../types"
import type { StageFn } from "./context"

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

  const addCandidates = async (candidates: Candidate[]) => {
    for (const candidate of candidates) {
      const normalized = { ...candidate, url: normalizeUrl(candidate.url) }
      if (cursor.sites!.some((site) => site.url === normalized.url)) continue
      cursor.sites!.push(normalized)
      ctx.metrics.sitesFound += 1
      if (cursor.sites!.length <= MAX_SITE_EVENTS) {
        await ctx.emit({
          kind: "SITE_FOUND",
          level: "INFO",
          message: `${normalized.source} · ${normalized.title.slice(0, 120)}`,
          meta: { url: normalized.url, title: normalized.title, domain: normalized.source },
        })
      }
    }
  }

  const runTask = async (task: CollectTask): Promise<Candidate[]> => {
    if (task.kind === "feed") return collectFeed(task.feed, sourceCtx)
    const outcome = await searchWeb(
      { query: task.search.q, freshness: "day", prefer: task.search.prefer },
      {
        dailyBudget: ctx.settings.dailySearchBudget,
        emit: async (event) => {
          await ctx.emit(event)
        },
      },
    )
    return outcome.results.map((result) => ({
      url: result.url,
      title: result.title,
      source: result.source,
      publishedAt: result.publishedAt,
      excerpt: result.snippet,
      topic: task.search.topic,
      via: "search" as const,
      provider: result.provider,
    }))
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
    for (const candidates of results) await addCandidates(candidates)
    await ctx.persist(cursor)
  }
  return false
}
