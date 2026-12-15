import { classifyFreshness, getCoveredContent } from "@/lib/report/freshness"
import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import { scoreAndRank } from "../scoring"
import type { Candidate, RunCursor } from "../types"
import type { StageFn } from "./context"

export const scoreStage: StageFn = async (ctx) => {
  const cursor: RunCursor = ctx.cursor
  const candidates = cursor.candidates ?? []
  cursor.funnel ??= createFunnel()
  const topicWeights: Record<string, number> = {}
  for (const topic of ctx.topics) topicWeights[topic.name] = 1 + topic.weight / 10

  const keywords = [
    ...ctx.topics.map((topic) => topic.name),
    ...ctx.entities.map((entity) => entity.name),
    ...ctx.entities.flatMap((entity) => entity.aliases ?? []),
  ]
  const before = candidates.length
  const discards: Record<string, number> = {}
  for (const candidate of candidates) {
    bumpFunnel(cursor.funnel, "afterFreshness", {
      source: candidate.adapter ?? candidate.source,
      topic: candidate.topic,
    })
  }
  let fresh = candidates
  let stale = 0
  try {
    const covered = await getCoveredContent(cursor.reportId)
    const kept: Candidate[] = []
    for (const candidate of candidates) {
      const verdict = classifyFreshness(candidate, covered)
      if (verdict.fresh) {
        kept.push(candidate)
        bumpFunnel(cursor.funnel, "afterPrevious", {
          source: candidate.adapter ?? candidate.source,
          topic: candidate.topic,
        })
      } else {
        discards[verdict.reason] = (discards[verdict.reason] ?? 0) + 1
        discardFunnel(cursor.funnel, verdict.reason)
      }
    }
    fresh = kept
    stale = before - fresh.length
  } catch {
    // Freshness is best-effort; a failed query must not stop the run.
    for (const candidate of fresh) {
      bumpFunnel(cursor.funnel, "afterPrevious", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    }
  }
  const shortlist = scoreAndRank(fresh, {
    topicWeights,
    keywords,
    limit: ctx.settings.maxArticlesPerReport,
  })
  const shortlistUrls = new Set(shortlist.map((candidate) => candidate.url))
  for (const candidate of fresh) {
    if (shortlistUrls.has(candidate.url)) {
      bumpFunnel(cursor.funnel, "shortlisted", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    } else {
      discards.below_score = (discards.below_score ?? 0) + 1
      discardFunnel(cursor.funnel, "below_score")
    }
  }
  cursor.shortlist = shortlist
  const dropped = before - shortlist.length
  if (Object.keys(discards).length) {
    await ctx.emit({
      kind: "DISCARDED",
      level: "INFO",
      message: `discarded before shortlist · ${Object.entries(discards).map(([reason, count]) => `${reason} ${count}`).join(" · ")}`,
      meta: { stage: "SCORE", reasons: discards },
    })
  }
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
