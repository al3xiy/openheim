import { getCoveredContent, isFresh } from "@/lib/report/freshness"
import { scoreAndRank } from "../scoring"
import type { RunCursor } from "../types"
import type { StageFn } from "./context"

export const scoreStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  const candidates = cursor.candidates ?? []
  const topicWeights: Record<string, number> = {}
  for (const topic of ctx.topics) topicWeights[topic.name] = 1 + topic.weight / 10

  const keywords = [
    ...ctx.topics.map((topic) => topic.name),
    ...ctx.entities.map((entity) => entity.name),
    ...ctx.entities.flatMap((entity) => entity.aliases ?? []),
  ]
  const before = candidates.length
  let fresh = candidates
  let stale = 0
  try {
    const covered = await getCoveredContent(cursor.reportId)
    fresh = candidates.filter((candidate) => isFresh(candidate, covered))
    stale = before - fresh.length
  } catch {
    // Freshness is best-effort; a failed query must not stop the run.
  }
  const shortlist = scoreAndRank(fresh, {
    topicWeights,
    keywords,
    limit: ctx.settings.maxArticlesPerReport,
  })
  cursor.shortlist = shortlist
  const dropped = before - shortlist.length
  await ctx.emit({
    kind: "DEDUPED",
    level: "INFO",
    message: `ranked ${before} articles · kept ${shortlist.length}${dropped > 0 ? ` · dropped ${dropped}` : ""}${stale > 0 ? ` · ${stale} already covered` : ""}`,
  })
  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `shortlist ready · ${shortlist.length} articles`,
  })
  await ctx.persist(cursor)
  return true
}
