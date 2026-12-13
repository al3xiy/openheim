import type { Candidate, PlannedFeedTask } from "@/lib/engine/types"
import { collectArxiv } from "./arxiv"
import { collectGitHub } from "./github"
import { collectHackerNews } from "./hn"
import { collectHuggingFace } from "./huggingface"
import { collectRss } from "./rss"
import type { SourceContext } from "./helpers"

export type { SourceContext } from "./helpers"

export async function collectFeed(task: PlannedFeedTask, ctx: SourceContext): Promise<Candidate[]> {
  switch (task.kind) {
    case "HN":
      return collectHackerNews(ctx, task.feedId, task.name)
    case "GITHUB":
      return collectGitHub(ctx, task.feedId)
    case "HF":
      return collectHuggingFace(ctx, task.feedId)
    case "ARXIV":
      return collectArxiv(ctx, task.feedId)
    case "RSS":
      return collectRss(ctx, { id: task.feedId, name: task.name, kind: task.kind, url: task.url })
    case "YOUTUBE":
      return collectRss(ctx, { id: task.feedId, name: task.name, kind: task.kind, url: task.url })
    case "REDDIT":
      return collectRss(
        ctx,
        { id: task.feedId, name: task.name, kind: task.kind, url: task.url },
        { quiet: true },
      )
    default:
      return []
  }
}
