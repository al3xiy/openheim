import { bumpFunnel, createFunnel, discardFunnel } from "../funnel"
import { scoreAndRankWithQuotas } from "../scoring"
import { TOPIC_QUOTA_MIN } from "../constants"
import type { RunCursor } from "../types"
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
  const shortlistLimit = Math.max(ctx.settings.maxArticlesPerReport, 44)
  const { shortlist, quotaMisses } = scoreAndRankWithQuotas(candidates, {
    topicWeights,
    keywords,
    limit: shortlistLimit,
    topics: ctx.topics.map((topic) => ({ name: topic.name, weight: topic.weight })),
    minPerTopic: TOPIC_QUOTA_MIN,
  })
  const shortlistUrls = new Set(shortlist.map((candidate) => candidate.url))
  let belowScore = 0
  for (const candidate of candidates) {
    if (shortlistUrls.has(candidate.url)) {
      bumpFunnel(cursor.funnel, "shortlisted", {
        source: candidate.adapter ?? candidate.source,
        topic: candidate.topic,
      })
    } else {
      belowScore += 1
      discardFunnel(cursor.funnel, "below_score")
    }
  }
  if (quotaMisses.length) {
    cursor.coverage = [
      ...new Set([
        ...(cursor.coverage ?? []),
        ...quotaMisses.map((miss) => `${miss.topic}: only ${miss.have}/${TOPIC_QUOTA_MIN} candidates`),
      ]),
    ]
    await ctx.emit({
      kind: "COVERAGE_UPDATE",
      level: "WARN",
      message: `topic quota gaps · ${quotaMisses.map((miss) => `${miss.topic} ${miss.have}/${TOPIC_QUOTA_MIN}`).join(" · ")}`,
      meta: { quotaMisses },
    })
  }
  cursor.shortlist = shortlist
  const dropped = before - shortlist.length
  if (belowScore > 0) {
    await ctx.emit({
      kind: "DISCARDED",
      level: "INFO",
      message: `discarded before shortlist · below_score ${belowScore}`,
      meta: { stage: "SCORE", reasons: { below_score: belowScore } },
    })
  }
  await ctx.emit({
    kind: "DEDUPED",
    level: "INFO",
    message: `ranked ${before} articles · kept ${shortlist.length}${dropped > 0 ? ` · dropped ${dropped}` : ""}`,
  })
  await ctx.emit({
    kind: "STAGE_DONE",
    level: "SUCCESS",
    message: `shortlist ready · ${shortlist.length} articles`,
  })
  await ctx.persist(cursor)
  return true
}
