import type { ReportJSON } from "./schema"

type FindingsInput = {
  title: string
  url: string
  source: string
  topic: string
  summary: string
  whyItMatters: string
  kenyaAngle?: string | null
  globalOverlap?: string | null
  sentiment: number
  hype: number
  importance: number
  kind: ReportJSON["sections"][number]["items"][number]["kind"]
  publishedAt?: string | null
  windowLabel?: "today" | "past_48h"
  excerpt?: string | null
}[]

const SECTION_ORDER: { key: ReportJSON["sections"][number]["key"]; title: string; match: RegExp }[] = [
  { key: "models", title: "Models", match: /model|release/i },
  { key: "openweights", title: "Open weights", match: /open|weights/i },
  { key: "agentic", title: "Agentic AI", match: /agent|mcp/i },
  { key: "infra", title: "Infra & self-hosting", match: /infra|gpu|serv|host/i },
  { key: "dev", title: "Dev tooling", match: /dev|next|type|python/i },
  { key: "voices", title: "Voices", match: /voice|theo|prime|karpathy|willison/i },
  { key: "business", title: "Business signal", match: /business|fund|saas|africa/i },
  { key: "kenya", title: "Kenya lens", match: /kenya|nairobi|sacco|m-pesa|sme|agri|health|education|logistics/i },
  { key: "global", title: "Global overlap", match: /global|europe|asia|america|market/i },
]

function sectionFor(finding: FindingsInput[number]): ReportJSON["sections"][number]["key"] {
  const haystack = `${finding.topic} ${finding.title}`
  for (const section of SECTION_ORDER) {
    if (section.match.test(haystack)) return section.key
  }
  return "global"
}

export function fallbackReport(input: {
  findings: FindingsInput
  localDate: string
  coverage?: string[]
}): ReportJSON {
  const findings = input.findings
  const lead = findings[0]
  const top = findings.slice(0, 20)
  const buckets = new Map<ReportJSON["sections"][number]["key"], FindingsInput>()
  for (const finding of top) {
    if (lead && finding.url === lead.url) continue
    const key = sectionFor(finding)
    const list = buckets.get(key) ?? []
    list.push(finding)
    buckets.set(key, list)
  }
  const sections: ReportJSON["sections"] = []
  for (const section of SECTION_ORDER) {
    const list = buckets.get(section.key) ?? []
    if (!list.length) continue
    sections.push({
      key: section.key,
      title: section.title,
      items: list.map((finding) => ({
        title: finding.title,
        summary: finding.summary,
        whyItMatters: finding.whyItMatters,
        sentiment: finding.sentiment,
        hype: finding.hype,
        importance: finding.importance,
        kind: finding.kind,
        source: finding.source,
        url: finding.url,
        publishedAt: finding.publishedAt ?? undefined,
        windowLabel: finding.windowLabel,
        kenyaAngle: finding.kenyaAngle ?? undefined,
        globalOverlap: finding.globalOverlap ?? undefined,
      })),
    })
  }

  const topicScores = new Map<string, { total: number; count: number }>()
  for (const finding of findings) {
    const entry = topicScores.get(finding.topic) ?? { total: 0, count: 0 }
    entry.total += finding.sentiment
    entry.count += 1
    topicScores.set(finding.topic, entry)
  }

  const leadBody = [
    lead?.summary ?? "",
    lead?.whyItMatters ?? "",
    lead?.excerpt ? lead.excerpt.slice(0, 1500) : lead?.kenyaAngle ?? lead?.globalOverlap ?? "",
  ].filter((paragraph) => paragraph.trim().length > 0)
  if (leadBody.length === 0) leadBody.push("No findings cleared the bar today.")
  if (leadBody.length === 1) leadBody.push("See the linked source for the full development.")
  if (leadBody.length === 2) leadBody.push("Treat this as a source list until the editor model is available.")

  return {
    headline: lead?.title ?? "A quiet day on the desk",
    deck: lead?.summary ?? "Evidence was thin today.",
    lead: {
      title: lead?.title ?? "No lead story",
      dek: lead?.whyItMatters ?? "No findings cleared the bar today.",
      body: leadBody.slice(0, 3),
      sourceUrls: lead ? [lead.url] : [],
      sentiment: lead?.sentiment ?? 0,
    },
    sections,
    keyTakeaways: top
      .slice(0, 5)
      .map((finding) => finding.whyItMatters)
      .filter(Boolean),
    sentimentBoard: [...topicScores.entries()].slice(0, 7).map(([topic, entry]) => ({
      topic,
      score: entry.total / entry.count,
      trend: "flat" as const,
      note: "Deterministic fallback — no trend model available.",
    })),
    realityCheck:
      "This edition was assembled deterministically because the editor model was unavailable. Treat it as a source list, not a finished judgement; no synthesised analysis was applied.",
    objectives: {
      short: [],
      long: [],
    },
    today: top.slice(0, 3).map((finding) => ({
      title: `Read: ${finding.title}`,
      detail: finding.whyItMatters,
      minutes: 10,
      sourceUrls: [finding.url],
    })),
    recommendations: [],
    buildThis: [],
    researchNext: [],
    techRadar: [],
    coverageNote: input.coverage?.join(" ") || undefined,
  }
}
