import { describe, expect, it } from "vitest"
import sample from "@/fixtures/report.sample.json"
import { normalizeReportDraft, normalizeStoredReport } from "./normalize"
import { reportJSONSchema } from "./schema"

describe("reportJSONSchema", () => {
  it("accepts the committed email fixture", () => {
    expect(reportJSONSchema.safeParse(sample).success).toBe(true)
  })
})

describe("normalizeStoredReport", () => {
  it("fills defaults for editions stored before v1.1", () => {
    const legacy = structuredClone(sample) as Record<string, unknown>
    delete legacy.keyTakeaways
    delete legacy.progress
    delete legacy.quote
    const normalized = normalizeStoredReport(legacy)
    expect(normalized).not.toBeNull()
    expect(normalized!.keyTakeaways).toEqual([])
    expect(normalized!.sections.length).toBeGreaterThan(0)
  })
})

describe("normalizeReportDraft", () => {
  it("rescues loose model output into a valid edition", () => {
    const loose = {
      headline: "Open weights move again",
      deck: "Two releases and one loud rumour.",
      lead: {
        title: "A model ships",
        body: "One paragraph as a string instead of an array.",
        sourceUrls: ["https://example.com/a"],
      },
      sections: [
        {
          title: "Models",
          items: [
            {
              title: "Qwen releases weights",
              summary: "Open checkpoint.",
              url: "https://example.com/qwen",
            },
          ],
        },
      ],
      sentimentBoard: [{ topic: "Open weights", note: "Positive." }],
      realityCheck: "Mostly real, one rumour.",
      objectives: { short: ["Test the model locally"], long: ["Own the serving stack"] },
      today: ["Quantize and benchmark"],
      recommendations: ["Keep a local model warm"],
      buildThis: ["Private research cache"],
      researchNext: ["What is the quality gap at 4-bit?"],
      techRadar: ["vLLM"],
    }
    const normalized = normalizeReportDraft(loose)
    expect(normalized).not.toBeNull()
    expect(reportJSONSchema.safeParse(normalized).success).toBe(true)
    expect(normalized!.lead.body).toHaveLength(1)
    expect(normalized!.sections[0].key).toBe("models")
    expect(normalized!.today[0].title).toBe("Quantize and benchmark")
    expect(normalized!.today[0].minutes).toBe(15)
    expect(normalized!.objectives.short[0].dueInDays).toBe(30)
    expect(normalized!.techRadar[0].ring).toBe("ASSESS")
    expect(normalized!.sections[0].items[0].source).toBe("example.com")
  })

  it("returns null when there is no usable headline", () => {
    expect(normalizeReportDraft({ sections: [] })).toBeNull()
    expect(normalizeReportDraft("not json")).toBeNull()
  })
})
