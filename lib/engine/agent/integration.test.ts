import { afterEach, describe, expect, it, vi } from "vitest"
import { collectHackerNews } from "@/lib/sources/hn"
import { fallbackReport } from "@/lib/report/fallback"
import { validateReportUrls } from "@/lib/report/validate"
import { chooseRecencyWindow } from "@/lib/report/freshness"
import { scoreAndRankWithQuotas } from "../scoring"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("integration: stubbed HTTP sources + deterministic LLM fallback", () => {
  it("produces an edition meeting the Phase B targets", async () => {
    const now = new Date("2026-12-15T12:00:00Z")
    vi.useFakeTimers()
    vi.setSystemTime(now)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            hits: Array.from({ length: 8 }, (_, index) => ({
              objectID: String(index),
              title: `Agent release ${index} ships a new runtime`,
              url: `https://example.com/hn-${index}`,
              points: 50 + index,
              num_comments: 12,
              created_at: new Date(now.getTime() - (index + 1) * 3_600_000).toISOString(),
              author: "builder",
            })),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    )
    const hn = await collectHackerNews({ emit: async () => {}, topics: [], entities: [] }, null)
    expect(hn.length).toBeGreaterThanOrEqual(6)
    vi.useRealTimers()

    const topicNames = [
      "AI model releases",
      "Open-source & open-weights models",
      "Agentic AI, MCP & coding agents",
      "LLM inference & serving",
      "Dev tooling & Next.js/TypeScript/Python ecosystem",
      "Kenya lens",
      "Global overlap",
    ]
    const subjects = [
      "Kestrel runtime",
      "Mosaic quantizer",
      "Lantern routing",
      "Basalt cache",
      "Juniper indexing",
      "Acacia ledger",
      "Tundra scheduler",
    ]
    const synthetic = Array.from({ length: 70 }, (_, index) => {
      const topic = topicNames[index % topicNames.length]
      return {
        url: `https://example.com/story-${index}`,
        title: `${topic}: ${subjects[index % subjects.length]} variant${index} benchmark`,
        source: "example.com",
        excerpt: `Summary ${index} for ${topic}`,
        publishedAt: new Date(now.getTime() - (index % 24) * 3_600_000).toISOString(),
        topic,
        adapter: "fixture",
        via: "feed" as const,
      }
    })
    const candidates = [...hn, ...synthetic]
    const covered = { urls: new Set<string>(), titles: [], entries: [] }
    const chosen = chooseRecencyWindow(candidates, covered, { now, minCandidates: 60 })
    expect(chosen.filtered.fresh.length).toBeGreaterThanOrEqual(60)
    const { shortlist } = scoreAndRankWithQuotas(chosen.filtered.fresh, {
      topics: topicNames.map((name) => ({ name, weight: 4 })),
      minPerTopic: 4,
      limit: 44,
    })
    const byTopic = new Map<string, typeof shortlist>()
    for (const candidate of shortlist) {
      const key = candidate.topic ?? "General"
      byTopic.set(key, [...(byTopic.get(key) ?? []), candidate])
    }
    const diverse: typeof shortlist = []
    for (let round = 0; round < 3 && diverse.length < 20; round++) {
      for (const list of byTopic.values()) {
        if (list[round] && diverse.length < 20) diverse.push(list[round])
      }
    }
    const findings = diverse.map((candidate, index) => ({
      title: candidate.title,
      url: candidate.url,
      source: candidate.source,
      topic: candidate.topic ?? "General",
      summary: `Concrete summary ${index} with 12% improvement and version 2.${index}.`,
      whyItMatters: `Matters for Alex's agentic AI and Kenya-first product goals (${index}).`,
      kenyaAngle: index % 3 === 0 ? "No direct Kenyan angle" : `Useful for Kenyan SMEs building with ${candidate.topic}.`,
      globalOverlap: `Overlaps with global ${candidate.topic} adoption.`,
      sentiment: 0.2,
      hype: 0.2,
      importance: 4,
      kind: "RELEASE" as const,
      publishedAt: candidate.publishedAt ?? null,
      windowLabel: "today" as const,
      excerpt: `Full fetched text for story ${index}. `.repeat(20),
    }))
    const report = fallbackReport({ findings, localDate: "2026-12-15", coverage: [] })
    const validUrls = new Set(findings.map((finding) => finding.url))
    const validated = validateReportUrls(
      {
        ...report,
        sections: [
          ...report.sections,
          {
            key: "models",
            title: "Extra",
            items: [
              {
                title: "Hallucinated item",
                summary: "Should be stripped.",
                whyItMatters: "Invalid URL",
                sentiment: 0,
                hype: 0,
                importance: 4,
                kind: "RELEASE",
                source: "evil.example",
                url: "https://evil.example/hallucinated",
              },
            ],
          },
        ],
      },
      validUrls,
    )
    const items = validated.report.sections.flatMap((section) => section.items)
    expect(items.length).toBeGreaterThanOrEqual(14)
    expect(validated.report.sections.length).toBeGreaterThanOrEqual(5)
    expect(validated.report.lead.body.length).toBeGreaterThanOrEqual(3)
    expect(items.every((item) => validUrls.has(item.url))).toBe(true)
    expect(items.some((item) => item.url === validated.report.lead.sourceUrls[0])).toBe(false)
    expect(validated.removedInvalidUrls).toBe(1)
  })
})
