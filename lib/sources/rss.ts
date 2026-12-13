import type { Candidate } from "@/lib/engine/types"
import {
  feedFailure,
  feedSuccess,
  fetchText,
  parseFeed,
  updateFeedHealth,
  type SourceContext,
} from "./helpers"

export async function collectRss(
  ctx: SourceContext,
  feed: { id: string; name: string; kind: string; url: string | null },
  options: { quiet?: boolean } = {},
): Promise<Candidate[]> {
  if (!feed.url) return feedFailure(ctx, feed.name, feed.id, new Error("missing url"))
  const url =
    feed.kind === "YOUTUBE" && !feed.url.startsWith("http")
      ? `https://www.youtube.com/feeds/videos.xml?channel_id=${feed.url}`
      : feed.url
  try {
    const xml = await fetchText(url, { timeoutMs: 15_000 })
    const items = parseFeed(xml, 10)
    const candidates: Candidate[] = items.map((item) => ({
      url: item.url,
      title: item.title,
      source: feed.kind === "YOUTUBE" ? "youtube.com" : feed.name,
      publishedAt: item.publishedAt,
      excerpt: item.excerpt,
      engagement: {},
      via: "feed",
    }))
    if (candidates.length === 0) {
      void updateFeedHealth(feed.id, true, "0 items")
      if (!options.quiet) {
        await ctx.emit({
          kind: "FEED_EMPTY",
          level: "EMPTY",
          message: `${feed.name} · no items`,
          meta: { feed: feed.name },
        })
      }
      return []
    }
    return feedSuccess(ctx, feed.name, feed.id, candidates)
  } catch (error) {
    void updateFeedHealth(feed.id, false, error instanceof Error ? error.message : "failed")
    return feedFailure(ctx, feed.name, feed.id, error, options.quiet)
  }
}
