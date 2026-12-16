import { z } from "zod"

import type { Thread, ThreadInsights } from "./threads"

/**
 * On-demand AI briefing for /threads. The prompt is built only from the
 * deterministic thread aggregates (counts, timelines, insights) — the
 * model reads between the lines of what was already collected; it is not
 * given the web or asked for new facts.
 */
export const briefingSchema = z.object({
  whereAiIsHeading: z.string().min(1).max(1200),
  decisionMakers: z.string().min(1).max(1200),
  marketNiches: z.string().min(1).max(1200),
  watchNext: z.array(z.string().min(1).max(240)).min(1).max(5),
})

export type ThreadsBriefing = z.infer<typeof briefingSchema>

export function buildBriefingPrompt(input: {
  entities: Thread[]
  topics: Thread[]
  insights: ThreadInsights
}): string {
  const { entities, topics, insights } = input
  const threadLine = (t: Thread) =>
    `- ${t.name} (${t.kind}): ${t.findingCount} findings across ${t.dayCount} days, ${t.firstDate} → ${t.lastDate}; latest: "${t.latest.summary}" [${t.latest.date}, ${t.latest.source}]`

  return [
    `As of ${insights.asOf ?? "unknown date"}, built from ${entities.length + topics.length} recurring threads.`,
    "",
    "COMPANY / PEOPLE THREADS:",
    ...entities.slice(0, 14).map(threadLine),
    "",
    "TOPIC THREADS:",
    ...topics.slice(0, 14).map(threadLine),
    "",
    "RISING (recent 7 days vs prior 7):",
    ...insights.rising.map((r) => `- ${r.name} (${r.kind}): ${r.prior} → ${r.recent} mentions`),
    "",
    "KENYA-ANGLE FINDINGS (potential niches):",
    ...insights.niches.map((n) => `- [${n.date}] ${n.summary} — Kenya angle: ${n.kenyaAngle}`),
  ].join("\n")
}

export const BRIEFING_SYSTEM = `You are the editor of a private daily research desk in Nairobi. You are given aggregated threads built from the desk's own collected reports and findings — counts, timelines and latest occurrences only. Read between the lines: connect recurring names and topics across days, say where AI/software seems to be heading, what the decision makers (labs, big tech, founders) are actually doing, and where market niches (especially Kenyan/East African ones) keep surfacing. Use ONLY the supplied aggregates — never invent stories, numbers, dates or URLs not present in them. Be specific and skeptical; if the data is thin, say so plainly. Output JSON matching the schema exactly.`
