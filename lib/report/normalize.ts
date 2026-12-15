import { reportJSONSchema, type ReportJSON } from "./schema"

const SECTION_KEYS: { key: ReportJSON["sections"][number]["key"]; match: RegExp }[] = [
  { key: "models", match: /model/i },
  { key: "openweights", match: /open|weight/i },
  { key: "agentic", match: /agent|mcp/i },
  { key: "infra", match: /infra|gpu|self|host/i },
  { key: "dev", match: /dev|tool|next|python|typescript/i },
  { key: "voices", match: /voice|people|theo|prime/i },
  { key: "business", match: /business|fund|saas|africa|market/i },
  { key: "kenya", match: /kenya|nairobi|east africa|m-pesa|sacco/i },
  { key: "global", match: /global|europe|america|asia|world/i },
]

const KINDS = ["RELEASE", "RESEARCH", "OPINION", "TUTORIAL", "RUMOUR", "FUNDING", "OTHER"] as const
const RINGS = ["ADOPT", "TRIAL", "ASSESS", "HOLD"] as const
const HORIZONS = ["TODAY", "WEEK", "MONTH", "QUARTER", "YEAR"] as const

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function str(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.trim()
  if (typeof value === "number") return String(value)
  if (Array.isArray(value)) return value.map((entry) => str(entry)).filter(Boolean).join(" ")
  const record = asRecord(value)
  if (record) return str(record.text ?? record.title ?? record.name ?? record.content ?? "")
  return fallback
}

function num(value: unknown, fallback: number, min?: number, max?: number): number {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  let result = parsed
  if (min !== undefined) result = Math.max(min, result)
  if (max !== undefined) result = Math.min(max, result)
  return result
}

function arr(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (value == null || value === "") return []
  return [value]
}

function urls(value: unknown): string[] {
  return arr(value)
    .map((entry) => str(entry))
    .filter((entry) => /^https?:\/\//i.test(entry))
}

function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return "source"
  }
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const text = str(value).toUpperCase().replace(/[\s-]+/g, "_")
  return (allowed as readonly string[]).includes(text) ? (text as T) : fallback
}

function sectionKey(value: unknown, title: string): ReportJSON["sections"][number]["key"] {
  const text = str(value)
  if (text) {
    const direct = SECTION_KEYS.find((entry) => entry.key === text.toLowerCase())
    if (direct) return direct.key
  }
  const byTitle = SECTION_KEYS.find((entry) => entry.match.test(title))
  return byTitle?.key ?? "models"
}

/** Older stored editions predate new fields; fill defaults before rendering. */
export function normalizeStoredReport(raw: unknown): ReportJSON | null {
  const parsed = reportJSONSchema.safeParse(raw)
  if (parsed.success) return parsed.data
  return normalizeReportDraft(raw)
}

export function normalizeReportDraft(raw: unknown): ReportJSON | null {
  const record = asRecord(raw)
  if (!record) return null
  const leadRecord = asRecord(record.lead) ?? {}
  const headline = str(record.headline ?? leadRecord.title)
  if (!headline) return null
  const deck = str(record.deck ?? leadRecord.dek ?? leadRecord.title ?? headline)

  const leadUrlList = urls(leadRecord.sourceUrls ?? leadRecord.urls ?? leadRecord.url)
  const bodyRaw = arr(leadRecord.body ?? leadRecord.paragraphs)
  const body = bodyRaw.map((entry) => str(entry)).filter(Boolean).slice(0, 3)
  if (body.length === 0) body.push(str(leadRecord.dek ?? record.deck ?? headline))

  const sections: ReportJSON["sections"] = []
  const seenStories = new Set<string>()
  for (const rawSection of arr(record.sections)) {
    const sectionRecord = asRecord(rawSection)
    if (!sectionRecord) continue
    const title = str(sectionRecord.title ?? sectionRecord.key ?? "Section")
    const items: ReportJSON["sections"][number]["items"] = []
    for (const rawItem of arr(sectionRecord.items)) {
      const itemRecord = asRecord(rawItem)
      if (!itemRecord) continue
      const itemTitle = str(itemRecord.title ?? itemRecord.headline ?? itemRecord.name)
      if (!itemTitle) continue
      const itemUrl = urls(itemRecord.url ?? itemRecord.sourceUrls ?? itemRecord.link)[0] ?? ""
      const storyKey = itemUrl || itemTitle.toLowerCase()
      if (seenStories.has(storyKey)) continue
      seenStories.add(storyKey)
      items.push({
        title: itemTitle,
        summary: str(itemRecord.summary ?? itemRecord.description ?? itemRecord.detail),
        whyItMatters: str(itemRecord.whyItMatters ?? itemRecord.why ?? itemRecord.importance_note),
        sentiment: num(itemRecord.sentiment, 0, -1, 1),
        hype: num(itemRecord.hype, 0.3, 0, 1),
        importance: Math.round(num(itemRecord.importance, 3, 1, 5)),
        kind: pickEnum(itemRecord.kind, KINDS, "OTHER"),
        source: str(itemRecord.source ?? itemRecord.domain) || domain(itemUrl),
        url: itemUrl,
        publishedAt: str(itemRecord.publishedAt ?? itemRecord.published_at) || undefined,
        windowLabel: (() => {
          const label = str(itemRecord.windowLabel ?? itemRecord.window_label).toLowerCase()
          return label === "today" || label === "past_48h" ? label : undefined
        })(),
        kenyaAngle: str(itemRecord.kenyaAngle ?? itemRecord.kenya_angle) || undefined,
        globalOverlap: str(itemRecord.globalOverlap ?? itemRecord.global_overlap) || undefined,
      })
    }
    if (items.length) sections.push({ key: sectionKey(sectionRecord.key, title), title, items })
  }

  const sentimentBoard: ReportJSON["sentimentBoard"] = []
  for (const rawEntry of arr(record.sentimentBoard)) {
    const entry = asRecord(rawEntry)
    if (!entry) continue
    const topic = str(entry.topic ?? entry.name)
    if (!topic) continue
    sentimentBoard.push({
      topic,
      score: num(entry.score ?? entry.sentiment, 0, -1, 1),
      trend: pickEnum(entry.trend, ["up", "flat", "down"] as const, "flat"),
      note: str(entry.note ?? entry.why),
    })
  }

  const objectivesRecord = asRecord(record.objectives) ?? {}
  const short = arr(objectivesRecord.short ?? objectivesRecord["30days"] ?? objectivesRecord.near)
    .map((entry) => {
      const objective = asRecord(entry)
      const title = str(objective?.title ?? objective?.name ?? entry)
      if (!title) return null
      return {
        title,
        why: str(objective?.why ?? objective?.detail),
        metric: str(objective?.metric ?? objective?.measure ?? ""),
        dueInDays: Math.round(num(objective?.dueInDays ?? objective?.due_in_days, 30, 1, 365)),
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))

  const long = arr(objectivesRecord.long ?? objectivesRecord.longTerm ?? objectivesRecord.far)
    .map((entry) => {
      const objective = asRecord(entry)
      const title = str(objective?.title ?? objective?.name ?? entry)
      if (!title) return null
      return {
        title,
        why: str(objective?.why ?? objective?.detail),
        metric: str(objective?.metric ?? objective?.measure ?? ""),
        horizonMonths: Math.round(num(objective?.horizonMonths ?? objective?.horizon_months, 12, 1, 60)),
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))

  const today: ReportJSON["today"] = []
  for (const entry of arr(record.today ?? record.doToday)) {
    const action = asRecord(entry)
    const title = str(action?.title ?? action?.name ?? entry)
    if (!title) continue
    today.push({
      title,
      detail: str(action?.detail ?? action?.why ?? action?.description ?? ""),
      minutes: Math.round(num(action?.minutes ?? action?.time, 15, 1, 480)),
      sourceUrls: urls(action?.sourceUrls ?? action?.url),
    })
  }

  const recommendations: ReportJSON["recommendations"] = []
  for (const entry of arr(record.recommendations)) {
    const recommendation = asRecord(entry)
    const title = str(recommendation?.title ?? recommendation?.name ?? entry)
    if (!title) continue
    recommendations.push({
      title,
      detail: str(recommendation?.detail ?? recommendation?.why ?? ""),
      horizon: pickEnum(recommendation?.horizon, HORIZONS, "WEEK"),
    })
  }

  const buildThis: ReportJSON["buildThis"] = []
  for (const entry of arr(record.buildThis ?? record.build_this)) {
    const build = asRecord(entry)
    const name = str(build?.name ?? build?.title ?? entry)
    if (!name) continue
    buildThis.push({
      name,
      pitch: str(build?.pitch ?? build?.detail ?? build?.why ?? ""),
      customer: str(build?.customer ?? build?.who ?? ""),
      whyNow: str(build?.whyNow ?? build?.why_now ?? ""),
      effort: Math.round(num(build?.effort, 3, 1, 5)) as 1 | 2 | 3 | 4 | 5,
      firstStep: str(build?.firstStep ?? build?.first_step ?? ""),
      kenyanNiche: str(build?.kenyanNiche ?? build?.kenyan_niche ?? build?.kenya ?? "") || undefined,
      globalPotential:
        str(build?.globalPotential ?? build?.global_potential ?? build?.global ?? "") || undefined,
    })
  }

  const researchNext: ReportJSON["researchNext"] = []
  for (const entry of arr(record.researchNext ?? record.research_next)) {
    const research = asRecord(entry)
    const question = str(research?.question ?? entry)
    if (!question) continue
    researchNext.push({ question, why: str(research?.why ?? research?.detail ?? "") })
  }

  const techRadar: ReportJSON["techRadar"] = []
  for (const entry of arr(record.techRadar ?? record.tech_radar)) {
    const tech = asRecord(entry)
    const name = str(tech?.name ?? tech?.technology ?? entry)
    if (!name) continue
    techRadar.push({
      name,
      ring: pickEnum(tech?.ring, RINGS, "ASSESS"),
      why: str(tech?.why ?? tech?.detail ?? ""),
    })
  }

  const candidate = {
    headline,
    deck,
    lead: {
      title: str(leadRecord.title) || headline,
      dek: str(leadRecord.dek) || deck,
      body,
      sourceUrls: leadUrlList,
      sentiment: num(leadRecord.sentiment, 0, -1, 1),
    },
    sections,
    keyTakeaways: arr(record.keyTakeaways ?? record.key_takeaways ?? record.takeaways)
      .map((entry) => str(entry))
      .filter(Boolean)
      .slice(0, 6),
    sentimentBoard,
    realityCheck:
      str(record.realityCheck ?? record.reality_check) ||
      "No explicit reality check was produced today; treat the framing as provisional.",
    objectives: { short, long },
    today,
    recommendations,
    buildThis,
    researchNext,
    techRadar,
    coverageNote: str(record.coverageNote ?? record.coverage_note) || undefined,
  }

  const parsed = reportJSONSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}
