import type { Settings, Topic, Run } from "@/db/schema"
import type { RunCursor } from "../types"
import {
  MAX_AGENT_STEPS,
  MAX_LLM_CALLS_PER_RUN,
  MAX_LLM_TOKENS_PER_RUN,
  MAX_RUN_WALL_MS,
  MAX_SEARCH_CREDITS_PER_RUN,
  MAX_WINDOW_HOURS,
  MIN_ANALYZED,
  MIN_CANDIDATES,
  MIN_FINDINGS,
  MIN_SECTIONS,
  REPORT_MIN_ITEMS,
  TOPIC_QUOTA_MIN,
} from "../constants"

export type TopicCoverage = {
  topic: string
  weight: number
  candidates: number
  findings: number
  target: number
  ok: boolean
}

export type CoverageSnapshot = {
  candidates: number
  analyzed: number
  findings: number
  reportItems: number
  reportSections: number
  windowHours: number
  topics: TopicCoverage[]
  budgets: {
    stepsRemaining: number
    searchesRemaining: number
    llmCallsRemaining: number
    tokensRemaining: number
    wallMinutesRemaining: number
  }
  gaps: string[]
  table: string
}

type CoverageInput = {
  cursor: RunCursor
  topics: (Pick<Topic, "name" | "weight"> & { enabled?: boolean })[]
  run: Pick<Run, "startedAt">
  settings: Pick<Settings, "timezone">
  tokens?: number
  phase?: "research" | "critic"
  now?: Date
}

export function computeCoverage(input: CoverageInput): CoverageSnapshot {
  const { cursor, topics, run } = input
  const now = input.now ?? new Date()
  const phase = input.phase ?? "research"
  const sites = cursor.allSites ?? cursor.sites ?? []
  const candidateByTopic = new Map<string, number>()
  for (const site of sites) {
    const topic = site.topic || "General"
    candidateByTopic.set(topic, (candidateByTopic.get(topic) ?? 0) + 1)
  }
  const findingByTopic = cursor.topicFindings ?? {}
  const weighted = topics.filter((topic) => topic.weight >= 3)
  const topicRows: TopicCoverage[] = weighted.map((topic) => {
    const candidates = candidateByTopic.get(topic.name) ?? 0
    const findings = findingByTopic[topic.name] ?? 0
    const ok =
      phase === "critic"
        ? findings > 0 || candidates < TOPIC_QUOTA_MIN
        : candidates >= TOPIC_QUOTA_MIN
    return {
      topic: topic.name,
      weight: topic.weight,
      candidates,
      findings,
      target: phase === "critic" ? 1 : TOPIC_QUOTA_MIN,
      ok,
    }
  })

  const analyzed = cursor.analyzedUrls?.length ?? 0
  const findings = cursor.findings ?? 0
  const reportItems = cursor.reportItemCount ?? 0
  const reportSections = cursor.reportSectionCount ?? 0
  const windowHours = cursor.windowHours ?? MAX_WINDOW_HOURS
  const stepsRemaining = Math.max(0, MAX_AGENT_STEPS - (cursor.agentStep ?? 0))
  const searchesRemaining = Math.max(0, MAX_SEARCH_CREDITS_PER_RUN - (cursor.searchCredits ?? 0))
  const llmCallsRemaining = Math.max(0, MAX_LLM_CALLS_PER_RUN - (cursor.llmCalls ?? 0))
  const tokensRemaining = Math.max(0, MAX_LLM_TOKENS_PER_RUN - (input.tokens ?? 0))
  const wallMs = now.getTime() - new Date(run.startedAt).getTime()
  const wallMinutesRemaining = Math.max(0, Math.ceil((MAX_RUN_WALL_MS - wallMs) / 60_000))

  const gaps: string[] = []
  if (sites.length < MIN_CANDIDATES) gaps.push(`candidate URLs ${sites.length}/${MIN_CANDIDATES}`)
  if (phase === "research") {
    for (const row of topicRows) {
      if (!row.ok) gaps.push(`topic "${row.topic}" candidates ${row.candidates}/${row.target}`)
    }
  } else {
    for (const row of topicRows) {
      if (!row.ok) gaps.push(`topic "${row.topic}" has no finding`)
    }
    if (analyzed < MIN_ANALYZED) gaps.push(`analysed ${analyzed}/${MIN_ANALYZED}`)
    if (findings < MIN_FINDINGS) gaps.push(`findings ${findings}/${MIN_FINDINGS}`)
    if (reportItems < REPORT_MIN_ITEMS) gaps.push(`report items ${reportItems}/${REPORT_MIN_ITEMS}`)
    if (reportSections < MIN_SECTIONS) gaps.push(`report sections ${reportSections}/${MIN_SECTIONS}`)
  }
  for (const gap of cursor.agentGaps ?? []) {
    if (!gaps.includes(gap)) gaps.push(gap)
  }

  const topicSummary = topicRows
    .map(
      (row) =>
        `${row.topic} c${row.candidates} f${row.findings} /${row.target}${row.ok ? "" : " MISSING"}`,
    )
    .join(" · ")
  const table = [
    `candidates ${sites.length}/${MIN_CANDIDATES} · analysed ${analyzed}/${MIN_ANALYZED} · findings ${findings}/${MIN_FINDINGS} · report ${reportItems} items/${reportSections} sections · window ${windowHours}h`,
    `topics: ${topicSummary || "none"}`,
    `budget left: steps ${stepsRemaining}/${MAX_AGENT_STEPS} · searches ${searchesRemaining}/${MAX_SEARCH_CREDITS_PER_RUN} · llm calls ${llmCallsRemaining}/${MAX_LLM_CALLS_PER_RUN} · tokens ${tokensRemaining}/${MAX_LLM_TOKENS_PER_RUN} · wall ${wallMinutesRemaining}m/${Math.round(MAX_RUN_WALL_MS / 60_000)}m`,
    gaps.length ? `gaps: ${gaps.join("; ")}` : "targets met",
  ].join("\n")

  return {
    candidates: sites.length,
    analyzed,
    findings,
    reportItems,
    reportSections,
    windowHours,
    topics: topicRows,
    budgets: {
      stepsRemaining,
      searchesRemaining,
      llmCallsRemaining,
      tokensRemaining,
      wallMinutesRemaining,
    },
    gaps,
    table,
  }
}
