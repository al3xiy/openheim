import { normalizeUrl, titleSimilarity } from "@/lib/extract/normalize"
import { sectionKeyForTopic } from "@/lib/engine/topics"
import type { ReportJSON, SectionKey } from "./schema"
import { REPORT_MAX_ITEMS, REPORT_MIN_ITEMS, MIN_SECTIONS } from "@/lib/engine/constants"

export type BackfillFinding = {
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
}

const SECTION_TITLES: Record<SectionKey, string> = {
  models: "Models",
  openweights: "Open weights",
  agentic: "Agentic AI",
  infra: "Infra & self-hosting",
  dev: "Dev tooling",
  voices: "Voices",
  business: "Business signal",
  kenya: "Kenya lens",
  global: "Global overlap",
}

function sectionForTopic(topic: string): SectionKey {
  return sectionKeyForTopic(topic) as SectionKey
}

/**
 * Deterministically guarantees the report meets its minimum item/section targets
 * from stored findings when the model draft is incomplete. Existing LLM-written
 * items stay first; missing findings are appended into their topic section.
 */
export function ensureReportCoverage(
  report: ReportJSON,
  findings: BackfillFinding[],
  options: { minItems?: number; maxItems?: number; minSections?: number } = {},
): ReportJSON {
  const minItems = options.minItems ?? REPORT_MIN_ITEMS
  const maxItems = options.maxItems ?? REPORT_MAX_ITEMS
  const minSections = options.minSections ?? MIN_SECTIONS

  const leadUrls = new Set(report.lead.sourceUrls.map(normalizeUrl))
  const usedUrls = new Set<string>(leadUrls)
  const usedTitles = [report.lead.title]
  const sections = report.sections.map((section) => ({ ...section, items: [...section.items] }))
  for (const section of sections) {
    for (const item of section.items) {
      usedUrls.add(normalizeUrl(item.url))
      usedTitles.push(item.title)
    }
  }

  let itemCount = sections.reduce((sum, section) => sum + section.items.length, 0)

  const sorted = [...findings].sort((a, b) => b.importance - a.importance)
  for (const finding of sorted) {
    if (itemCount >= Math.max(minItems, Math.min(maxItems, findings.length))) break
    if (itemCount >= maxItems) break
    const url = normalizeUrl(finding.url)
    if (!url || usedUrls.has(url)) continue
    if (usedTitles.some((title) => titleSimilarity(title, finding.title) >= 0.88)) continue
    const key = sectionForTopic(finding.topic)
    let section = sections.find((entry) => entry.key === key)
    if (!section) {
      section = { key, title: SECTION_TITLES[key] ?? "More signal", items: [] }
      sections.push(section)
    }
    section.items.push({
      title: finding.title,
      summary: finding.summary,
      whyItMatters: finding.whyItMatters,
      kenyaAngle: finding.kenyaAngle ?? undefined,
      globalOverlap: finding.globalOverlap ?? undefined,
      sentiment: finding.sentiment,
      hype: finding.hype,
      importance: finding.importance,
      kind: finding.kind,
      source: finding.source,
      url: finding.url,
      publishedAt: finding.publishedAt ?? undefined,
      windowLabel: finding.windowLabel,
    })
    usedUrls.add(url)
    usedTitles.push(finding.title)
    itemCount += 1
  }

  // If the draft somehow has fewer sections than target but enough items, split
  // overflow items into deterministic topic sections.
  if (sections.length < minSections) {
    const overflow = sections.flatMap((section) => section.items.slice(2).map((item) => ({ section, item })))
    for (const { section, item } of overflow) {
      if (sections.length >= minSections) break
      const key = sectionForKeyCandidate(item.kind, item.title)
      if (section.key === key || sections.some((entry) => entry.key === key)) continue
      sections.push({
        key,
        title: SECTION_TITLES[key],
        items: [item, ...(section.items.length > 2 ? [] : [])],
      })
      section.items = section.items.slice(0, 2)
    }
    for (let i = sections.length - 1; i >= 0; i--) {
      const entry = sections[i]!
      if (entry.items.length === 0) sections.splice(i, 1)
    }
  }

  const leadBody = report.lead.body.filter((paragraph) => paragraph.trim().length > 0)
  if (leadBody.length < 3) {
    const leadFinding =
      findings.find((finding) => leadUrls.has(normalizeUrl(finding.url))) ?? sorted[0]
    if (leadFinding?.summary) leadBody.push(leadFinding.summary)
    if (leadBody.length < 3 && leadFinding?.whyItMatters) leadBody.push(leadFinding.whyItMatters)
    if (leadBody.length < 3) leadBody.push("See the linked source for the full details behind this story.")
  }

  return {
    ...report,
    lead: { ...report.lead, body: leadBody.slice(0, 3) },
    sections,
  }
}

function sectionForKeyCandidate(
  kind: ReportJSON["sections"][number]["items"][number]["kind"],
  title: string,
): SectionKey {
  const text = `${title} ${kind}`.toLowerCase()
  if (/agent|mcp/.test(text)) return "agentic"
  if (/open|weight/.test(text)) return "openweights"
  if (/gpu|infra|serve|host|inference/.test(text)) return "infra"
  if (/dev|tool|next|python|typescript/.test(text)) return "dev"
  if (/kenya|africa|nairobi|m-pesa/.test(text)) return "kenya"
  if (/global|europe|asia|america/.test(text)) return "global"
  if (/business|saas|fund|market/.test(text)) return "business"
  if (/voice/.test(text)) return "voices"
  return "models"
}
