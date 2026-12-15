import { desc, eq, ilike, or } from "drizzle-orm"
import { XMLParser } from "fast-xml-parser"
import { z } from "zod"
import { getDb } from "@/db"
import { articles, findings as findingsTable } from "@/db/schema"
import { env } from "@/lib/env"
import { extractArticle } from "@/lib/extract/readability"
import { contentHash, normalizeUrl } from "@/lib/extract/normalize"
import { searchWeb } from "@/lib/search"
import { collectFeed } from "@/lib/sources"
import { fetchJson, fetchText } from "@/lib/sources/helpers"
import type { AgentToolDef } from "@/lib/llm/tools"
import type { Candidate } from "../types"
import type { StageCtx } from "../stages/context"
import type { CoveredContent } from "@/lib/report/freshness"
import { classifyFreshness } from "@/lib/report/freshness"
import { bumpFunnel, discardFunnel } from "../funnel"
import { inferTopic } from "../topics"
import { computeCoverage } from "./coverage"
import { MAX_SEARCH_CREDITS_PER_RUN, MAX_WINDOW_HOURS } from "../constants"

const webSearchSchema = z.object({
  query: z.string().min(2).max(240),
  freshness: z.enum(["day", "week"]).optional(),
  sites: z.array(z.string()).max(5).optional(),
  deep: z.boolean().optional(),
})
const fetchUrlSchema = z.object({ url: z.string().url() })
const readArticleSchema = z.object({
  id: z.string().min(1),
  start: z.number().int().min(0).optional(),
  end: z.number().int().min(1).optional(),
})
const readFeedSchema = z.object({
  feedId: z.string().optional(),
  url: z.string().url().optional(),
})
const hnSearchSchema = z.object({ query: z.string().min(1).max(120) })
const githubReleasesSchema = z.object({ repo: z.string().min(2).max(120) })
const hfTrendingSchema = z.object({ org: z.string().min(1).max(80).optional() })
const arxivSearchSchema = z.object({ query: z.string().min(2).max(200) })
const recallSchema = z.object({ query: z.string().min(2).max(120) })
const coverageSchema = z.object({})
const saveCandidateSchema = z.object({
  url: z.string().url(),
  topic: z.string().max(120).optional(),
  reason: z.string().max(300).optional(),
})
const finishSchema = z.object({ reason: z.string().min(2).max(300) })

function parameters(schema: z.ZodType): Record<string, unknown> {
  try {
    const json = z.toJSONSchema(schema) as Record<string, unknown>
    delete json.$schema
    return json
  } catch {
    return { type: "object", properties: {}, additionalProperties: true }
  }
}

export const TOOL_SCHEMAS = {
  search_web: webSearchSchema,
  fetch_url: fetchUrlSchema,
  read_article: readArticleSchema,
  read_feed: readFeedSchema,
  hn_search: hnSearchSchema,
  github_releases: githubReleasesSchema,
  hf_trending: hfTrendingSchema,
  arxiv_search: arxivSearchSchema,
  recall: recallSchema,
  coverage_status: coverageSchema,
  save_candidate: saveCandidateSchema,
  finish_research: finishSchema,
} as const

export const AGENT_TOOLS: AgentToolDef[] = [
  {
    type: "function",
    function: {
      name: "search_web",
      description: "Search the web through the quota governor (48h news). Returns result URLs and snippets; call save_candidate for useful ones.",
      parameters: parameters(webSearchSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch a URL with Readability. Returns title, date, 1500-char preview and an article id for read_article.",
      parameters: parameters(fetchUrlSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "read_article",
      description: "Read more of a previously fetched article by id (character range).",
      parameters: parameters(readArticleSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "read_feed",
      description: "Read a source feed by feedId or RSS URL.",
      parameters: parameters(readFeedSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "hn_search",
      description: "Search Hacker News stories (points >= 10, last 48h).",
      parameters: parameters(hnSearchSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "github_releases",
      description: "List recent GitHub releases for a repository (owner/repo).",
      parameters: parameters(githubReleasesSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "hf_trending",
      description: "List Hugging Face trending models, optionally for one organisation.",
      parameters: parameters(hfTrendingSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "arxiv_search",
      description: "Search recent arXiv papers (last 48h).",
      parameters: parameters(arxivSearchSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "recall",
      description: "Search past findings and reports already on the desk.",
      parameters: parameters(recallSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "coverage_status",
      description: "Return the current coverage table and remaining budgets.",
      parameters: parameters(coverageSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "save_candidate",
      description: "Put a discovered URL on the research shortlist with a topic and reason.",
      parameters: parameters(saveCandidateSchema),
    },
  },
  {
    type: "function",
    function: {
      name: "finish_research",
      description: "End the research loop when targets are met or no more useful work fits the budget.",
      parameters: parameters(finishSchema),
    },
  },
]

export type ToolExecution = {
  result: unknown
  summary: string
}

type ToolRuntime = {
  ctx: StageCtx
  covered: CoveredContent
  discards: Record<string, number>
}

function compactCandidate(candidate: Candidate) {
  return {
    url: candidate.url,
    title: candidate.title.slice(0, 180),
    source: candidate.source,
    publishedAt: candidate.publishedAt ?? null,
    topic: candidate.topic,
    snippet: (candidate.excerpt ?? "").replace(/\s+/g, " ").slice(0, 120),
  }
}

function registerCandidates(cursor: StageCtx["cursor"], candidates: Candidate[]) {
  cursor.agentCandidates ??= {}
  for (const candidate of candidates) {
    const url = normalizeUrl(candidate.url)
    cursor.agentCandidates[url] = { ...candidate, url }
  }
}

function recordDiscard(runtime: ToolRuntime, reason: string) {
  runtime.discards[reason] = (runtime.discards[reason] ?? 0) + 1
  discardFunnel(runtime.ctx.cursor.funnel!, reason)
}

function autoSaveCandidates(runtime: ToolRuntime, candidates: Candidate[]) {
  const { ctx } = runtime
  const cursor = ctx.cursor
  cursor.allSites ??= []
  cursor.sites ??= []
  for (const incoming of candidates) {
    const url = normalizeUrl(incoming.url)
    if (!url) continue
    if (cursor.allSites.some((site) => normalizeUrl(site.url) === url)) continue
    const candidate: Candidate = {
      ...incoming,
      url,
      topic: inferTopic(incoming, ctx.topics),
    }
    const freshness = classifyFreshness(candidate, runtime.covered, {
      maxAgeHours: MAX_WINDOW_HOURS,
    })
    if (!freshness.fresh) {
      recordDiscard(runtime, freshness.reason)
      continue
    }
    cursor.allSites.push(candidate)
    cursor.sites.push(candidate)
    ctx.metrics.sitesFound += 1
    bumpFunnel(cursor.funnel!, "uniqueUrls", {
      source: candidate.adapter ?? candidate.source,
      topic: candidate.topic,
    })
  }
}

async function executeOne(
  runtime: ToolRuntime,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolExecution> {
  const { ctx } = runtime
  const cursor = ctx.cursor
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

  switch (name) {
    case "search_web": {
      const parsed = webSearchSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid search_web args" }
      if ((cursor.searchCredits ?? 0) >= MAX_SEARCH_CREDITS_PER_RUN) {
        return { result: { skipped: true, reason: "search credit budget hit" }, summary: "search budget hit" }
      }
      const outcome = await searchWeb(
        {
          query: parsed.data.query,
          freshness: parsed.data.freshness ?? "day",
          sites: parsed.data.sites,
          deep: parsed.data.deep,
        },
        {
          dailyBudget: ctx.settings.dailySearchBudget,
          emit: async (event) => {
            await ctx.emit(event)
          },
        },
      )
      cursor.searchCredits = (cursor.searchCredits ?? 0) + 1
      if (outcome.skippedByQuota) recordDiscard(runtime, "quota_skipped")
      const adapter = outcome.provider ? `search:${outcome.provider}` : "search:none"
      const results = outcome.results.map((result) => {
        const candidate: Candidate = {
          url: result.url,
          title: result.title,
          source: result.source,
          publishedAt: result.publishedAt,
          excerpt: result.snippet,
          rawContent: result.rawContent,
          highlights: result.highlights,
          adapter,
          via: "search",
          provider: result.provider,
        }
        candidate.topic = inferTopic(candidate, ctx.topics)
        return candidate
      })
      registerCandidates(cursor, results)
      autoSaveCandidates(runtime, results)
      bumpFunnel(cursor.funnel!, "queriesExecuted", { source: adapter, topic: "Web search" })
      for (const result of results) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: adapter, topic: result.topic })
      }
      return {
        result: { provider: outcome.provider, results: results.slice(0, 5).map(compactCandidate) },
        summary: `${outcome.provider ?? "search"} · ${results.length} result(s)`,
      }
    }
    case "fetch_url": {
      const parsed = fetchUrlSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid fetch_url args" }
      const url = normalizeUrl(parsed.data.url)
      const extracted = await extractArticle(url)
      if (!extracted.ok) {
        recordDiscard(runtime, /status (401|402|403)|paywall|forbidden/i.test(extracted.reason) ? "paywall" : "fetch_failed")
        return { result: { ok: false, reason: extracted.reason }, summary: `${url} · ${extracted.reason}` }
      }
      const db = getDb()
      const inserted = await db
        .insert(articles)
        .values({
          url,
          title: extracted.title.slice(0, 500),
          source: new URL(url).hostname.replace(/^www\./, ""),
          author: extracted.byline,
          publishedAt: null,
          excerpt: extracted.text,
          contentHash: normalizedHash(extracted.text),
          engagement: {},
        })
        .onConflictDoNothing({ target: articles.url })
        .returning({ id: articles.id })
      let id = inserted[0]?.id
      if (!id) {
        const existing = await db.select({ id: articles.id }).from(articles).where(eq(articles.url, url)).limit(1)
        id = existing[0]?.id
      }
      const fetchedCandidate: Candidate = {
        url,
        title: extracted.title,
        source: new URL(url).hostname.replace(/^www\./, ""),
        excerpt: extracted.text,
        adapter: "fetch_url",
        via: "keyless",
      }
      fetchedCandidate.topic = inferTopic(fetchedCandidate, ctx.topics)
      registerCandidates(cursor, [fetchedCandidate])
      return {
        result: {
          ok: true,
          id: id ?? url,
          url,
          title: extracted.title,
          date: null,
          preview: extracted.text.slice(0, 1500),
          length: extracted.text.length,
        },
        summary: `fetched ${extracted.title.slice(0, 100)} (${extracted.text.length} chars)`,
      }
    }
    case "read_article": {
      const parsed = readArticleSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid read_article args" }
      const db = getDb()
      const rows = await db
        .select({ id: articles.id, title: articles.title, excerpt: articles.excerpt, url: articles.url })
        .from(articles)
        .where(or(eq(articles.id, parsed.data.id), eq(articles.url, normalizeUrl(parsed.data.id))))
        .limit(1)
      const article = rows[0]
      if (!article) return { result: { error: "article not found" }, summary: "article not found" }
      const start = parsed.data.start ?? 0
      const end = Math.min(
        article.excerpt.length,
        parsed.data.end ?? Math.min(article.excerpt.length, start + 2500),
        start + 6000,
      )
      return {
        result: {
          id: article.id,
          title: article.title,
          url: article.url,
          start,
          end,
          length: article.excerpt.length,
          text: article.excerpt.slice(start, end),
        },
        summary: `read ${article.title.slice(0, 80)} [${start}:${end}]`,
      }
    }
    case "read_feed": {
      const parsed = readFeedSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid read_feed args" }
      const feed = parsed.data.feedId
        ? ctx.feeds.find((entry) => entry.id === parsed.data.feedId)
        : ctx.feeds.find((entry) => entry.url === parsed.data.url)
      const task = feed
        ? {
            feedId: feed.id,
            kind: feed.kind as "RSS" | "YOUTUBE" | "REDDIT" | "HN" | "GITHUB" | "HF" | "ARXIV",
            name: feed.name,
            url: feed.url,
          }
        : parsed.data.url
          ? { feedId: "", kind: "RSS" as const, name: parsed.data.url, url: parsed.data.url }
          : null
      if (!task) return { result: { error: "feed not found" }, summary: "feed not found" }
      const candidates = await collectFeed(task, sourceCtx)
      registerCandidates(cursor, candidates)
      autoSaveCandidates(runtime, candidates)
      for (const candidate of candidates) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: task.name, topic: candidate.topic ?? inferTopic(candidate, ctx.topics) })
      }
      return {
        result: { feed: task.name, items: candidates.slice(0, 5).map(compactCandidate) },
        summary: `${task.name} · ${candidates.length} item(s)`,
      }
    }
    case "hn_search": {
      const parsed = hnSearchSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid hn_search args" }
      const since = Math.floor((Date.now() - 48 * 3_600_000) / 1000)
      const data = await fetchJson<{
        hits?: {
          title?: string | null
          url?: string | null
          story_url?: string | null
          points?: number | null
          num_comments?: number | null
          created_at?: string | null
          author?: string | null
        }[]
      }>(
        `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(parsed.data.query)}&tags=story&hitsPerPage=15&numericFilters=created_at_i%3E${since},points%3E%3D10`,
        { timeoutMs: 12_000 },
      )
      const candidates: Candidate[] = []
      for (const hit of data.hits ?? []) {
        const link = hit.url ?? hit.story_url
        if (!link || !hit.title) continue
        const candidate: Candidate = {
          url: link,
          title: hit.title,
          source: "news.ycombinator.com",
          author: hit.author ?? null,
          publishedAt: hit.created_at ?? null,
          excerpt: "",
          engagement: { points: hit.points ?? 0, comments: hit.num_comments ?? 0 },
          adapter: "Hacker News",
          via: "keyless",
        }
        candidate.topic = inferTopic(candidate, ctx.topics)
        candidates.push(candidate)
      }
      registerCandidates(cursor, candidates)
      autoSaveCandidates(runtime, candidates)
      for (const candidate of candidates) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: "Hacker News", topic: candidate.topic })
      }
      return { result: { items: candidates.slice(0, 5).map(compactCandidate) }, summary: `HN · ${candidates.length} story(s)` }
    }
    case "github_releases": {
      const parsed = githubReleasesSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid github_releases args" }
      const repo = parsed.data.repo.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "")
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      }
      if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`
      const releases = await fetchJson<
        {
          html_url: string
          tag_name: string
          name: string | null
          body: string | null
          published_at: string | null
          prerelease: boolean
        }[]
      >(`https://api.github.com/repos/${repo}/releases?per_page=5`, { headers, timeoutMs: 12_000 })
      const candidates: Candidate[] = releases
        .filter((release) => !release.prerelease)
        .map((release) => {
          const candidate: Candidate = {
            url: release.html_url,
            title: `${repo} · ${release.name || release.tag_name}`,
            source: "github.com",
            publishedAt: release.published_at,
            excerpt: (release.body ?? "").replace(/[#*`>\[\]]/g, " ").slice(0, 1200),
            adapter: "GitHub releases",
            via: "keyless",
          }
          candidate.topic = inferTopic(candidate, ctx.topics)
          return candidate
        })
      registerCandidates(cursor, candidates)
      autoSaveCandidates(runtime, candidates)
      for (const candidate of candidates) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: "GitHub releases", topic: candidate.topic })
      }
      return { result: { repo, items: candidates.slice(0, 5).map(compactCandidate) }, summary: `${repo} · ${candidates.length} release(s)` }
    }
    case "hf_trending": {
      const parsed = hfTrendingSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid hf_trending args" }
      const url = parsed.data.org
        ? `https://huggingface.co/api/models?author=${encodeURIComponent(parsed.data.org)}&sort=createdAt&direction=-1&limit=10`
        : "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=15"
      const models = await fetchJson<
        {
          id: string
          likes?: number
          downloads?: number
          createdAt?: string
          lastModified?: string
          pipeline_tag?: string
        }[]
      >(url, { timeoutMs: 15_000 })
      const candidates: Candidate[] = models
        .filter((model) => (model.likes ?? 0) >= 5 || (model.downloads ?? 0) >= 500)
        .map((model) => {
          const candidate: Candidate = {
            url: `https://huggingface.co/${model.id}`,
            title: `${model.id} · ${model.pipeline_tag ?? "model"}`,
            source: "huggingface.co",
            publishedAt: model.createdAt ?? model.lastModified ?? null,
            excerpt: `Newly updated model ${model.id} (${model.pipeline_tag ?? "unknown task"}).`,
            engagement: { likes: model.likes ?? 0, downloads: model.downloads ?? 0 },
            adapter: "Hugging Face",
            via: "keyless",
          }
          candidate.topic = inferTopic(candidate, ctx.topics)
          return candidate
        })
      registerCandidates(cursor, candidates)
      autoSaveCandidates(runtime, candidates)
      for (const candidate of candidates) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: "Hugging Face", topic: candidate.topic })
      }
      return { result: { items: candidates.slice(0, 5).map(compactCandidate) }, summary: `HF · ${candidates.length} model(s)` }
    }
    case "arxiv_search": {
      const parsed = arxivSearchSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid arxiv_search args" }
      const xml = await fetchText(
        `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(parsed.data.query)}&sortBy=submittedDate&sortOrder=descending&max_results=12`,
        { timeoutMs: 20_000 },
      )
      const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@" })
      const parsedXml = parser.parse(xml) as Record<string, unknown>
      const feed = parsedXml.feed as Record<string, unknown> | undefined
      const entries = feed?.entry
      const list = Array.isArray(entries) ? entries : entries ? [entries] : []
      const now = Date.now()
      const candidates: Candidate[] = []
      for (const entry of list as Record<string, unknown>[]) {
        const title = String((entry.title as { "#text"?: string } | string) && typeof entry.title === "object"
          ? (entry.title as { "#text"?: string })["#text"] ?? ""
          : entry.title ?? "").replace(/\s+/g, " ").trim()
        const id = String(entry.id ?? "")
        const summary = String(entry.summary ?? "").replace(/\s+/g, " ").trim()
        const published = String(entry.published ?? entry.updated ?? "")
        if (!title || !id) continue
        const publishedAt = published ? new Date(published) : null
        if (publishedAt && now - publishedAt.getTime() > 48 * 3_600_000) continue
        const candidate: Candidate = {
          url: id,
          title,
          source: "arxiv.org",
          publishedAt: publishedAt ? publishedAt.toISOString() : null,
          excerpt: summary.slice(0, 1200),
          adapter: "arXiv",
          via: "keyless",
        }
        candidate.topic = inferTopic(candidate, ctx.topics)
        candidates.push(candidate)
      }
      registerCandidates(cursor, candidates)
      autoSaveCandidates(runtime, candidates)
      for (const candidate of candidates) {
        bumpFunnel(cursor.funnel!, "resultsReturned", { source: "arXiv", topic: candidate.topic })
      }
      return { result: { items: candidates.slice(0, 5).map(compactCandidate) }, summary: `arXiv · ${candidates.length} paper(s)` }
    }
    case "recall": {
      const parsed = recallSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid recall args" }
      const db = getDb()
      const query = `%${parsed.data.query}%`
      const rows = await db
        .select({
          title: articles.title,
          url: articles.url,
          summary: findingsTable.summary,
          createdAt: findingsTable.createdAt,
        })
        .from(findingsTable)
        .innerJoin(articles, eq(articles.id, findingsTable.articleId))
        .where(
          or(
            ilike(findingsTable.summary, query),
            ilike(findingsTable.whyItMatters, query),
            ilike(articles.title, query),
          ),
        )
        .orderBy(desc(findingsTable.createdAt))
        .limit(8)
      return {
        result: {
          items: rows.map((row) => ({
            title: row.title,
            url: row.url,
            summary: row.summary.slice(0, 220),
            at: row.createdAt?.toISOString?.() ?? null,
          })),
        },
        summary: `recall · ${rows.length} past finding(s)`,
      }
    }
    case "coverage_status": {
      const coverage = computeCoverage({
        cursor,
        topics: ctx.topics,
        run: ctx.run,
        settings: ctx.settings,
        tokens: ctx.metrics.tokens,
        phase: (cursor.reflectionRounds ?? 0) > 0 ? "critic" : "research",
      })
      return { result: coverage, summary: coverage.gaps.length ? `${coverage.gaps.length} gap(s) remaining` : "targets met" }
    }
    case "save_candidate": {
      const parsed = saveCandidateSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid save_candidate args" }
      const url = normalizeUrl(parsed.data.url)
      const pending = cursor.agentCandidates?.[url] ?? cursor.agentCandidates?.[parsed.data.url]
      if (!pending) {
        return { result: { saved: false, reason: "unknown_url · discover it with a tool first" }, summary: `unknown candidate ${url}` }
      }
      const db = getDb()
      const stored = await db.select({ excerpt: articles.excerpt, title: articles.title }).from(articles).where(eq(articles.url, url)).limit(1)
      const candidate: Candidate = {
        ...pending,
        url,
        title: stored[0]?.title ?? pending.title,
        excerpt: stored[0]?.excerpt ?? pending.excerpt,
        rawContent: stored[0]?.excerpt ?? pending.rawContent,
        topic: inferTopic(
          { ...pending, topic: parsed.data.topic ?? pending.topic },
          ctx.topics,
        ),
      }
      const freshness = classifyFreshness(candidate, runtime.covered, {
        maxAgeHours: MAX_WINDOW_HOURS,
      })
      if (!freshness.fresh) {
        recordDiscard(runtime, freshness.reason)
        return { result: { saved: false, reason: freshness.reason }, summary: `rejected ${candidate.title.slice(0, 70)} · ${freshness.reason}` }
      }
      cursor.allSites ??= []
      cursor.sites ??= []
      const allSites = cursor.allSites
      const inAll = allSites.some((site) => normalizeUrl(site.url) === url)
      const inPool = cursor.sites.some((site) => normalizeUrl(site.url) === url)
      if (!inAll) {
        allSites.push(candidate)
        ctx.metrics.sitesFound += 1
        bumpFunnel(cursor.funnel!, "uniqueUrls", {
          source: candidate.adapter ?? candidate.source,
          topic: candidate.topic,
        })
        await ctx.emit({
          kind: "SITE_FOUND",
          level: "INFO",
          message: `${candidate.source} · ${candidate.title.slice(0, 120)}`,
          meta: { url: candidate.url, title: candidate.title, topic: candidate.topic, adapter: candidate.adapter },
        })
      }
      // During reflection the extract pool may already exist; append the new URL
      // so the resumed extract stage picks it up.
      if (!inPool) cursor.sites.push(candidate)
      return {
        result: { saved: true, already: inAll, url, topic: candidate.topic },
        summary: inAll ? `queued ${candidate.title.slice(0, 80)} for extraction` : `saved ${candidate.title.slice(0, 90)}`,
      }
    }
    case "finish_research": {
      const parsed = finishSchema.safeParse(args)
      if (!parsed.success) return { result: { error: "invalid arguments" }, summary: "invalid finish_research args" }
      cursor.agentDone = true
      return { result: { ok: true, reason: parsed.data.reason }, summary: `finished: ${parsed.data.reason}` }
    }
    default:
      return { result: { error: `unknown tool ${name}` }, summary: `unknown tool ${name}` }
  }
}

function normalizedHash(text: string): string {
  return contentHash(text)
}

export async function executeTool(
  runtime: ToolRuntime,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolExecution> {
  try {
    return await executeOne(runtime, name, args)
  } catch (error) {
    const message = error instanceof Error ? error.message : "tool failed"
    return { result: { error: message.slice(0, 200) }, summary: `${name} failed: ${message.slice(0, 100)}` }
  }
}

export type { ToolRuntime }
