import { z } from "zod"

export const sectionKeySchema = z.enum([
  "models",
  "openweights",
  "agentic",
  "infra",
  "dev",
  "voices",
  "business",
])

export const ringSchema = z.enum(["ADOPT", "TRIAL", "ASSESS", "HOLD"])
export const horizonSchema = z.enum(["TODAY", "WEEK", "MONTH", "QUARTER", "YEAR"])
export const findingKindSchema = z.enum([
  "RELEASE",
  "RESEARCH",
  "OPINION",
  "TUTORIAL",
  "RUMOUR",
  "FUNDING",
  "OTHER",
])

export const reportItemSchema = z.object({
  title: z.string(),
  summary: z.string(),
  whyItMatters: z.string(),
  sentiment: z.number().min(-1).max(1),
  hype: z.number().min(0).max(1),
  importance: z.number().int().min(1).max(5),
  kind: findingKindSchema,
  source: z.string(),
  url: z.string(),
  publishedAt: z.string().optional(),
})

export const reportSectionSchema = z.object({
  key: sectionKeySchema,
  title: z.string(),
  items: z.array(reportItemSchema),
})

export const reportJSONSchema = z.object({
  headline: z.string(),
  deck: z.string(),
  lead: z.object({
    title: z.string(),
    dek: z.string(),
    body: z.array(z.string()).min(1).max(3),
    sourceUrls: z.array(z.string()).default([]),
    sentiment: z.number().min(-1).max(1),
  }),
  sections: z.array(reportSectionSchema).default([]),
  sentimentBoard: z
    .array(
      z.object({
        topic: z.string(),
        score: z.number().min(-1).max(1),
        trend: z.enum(["up", "flat", "down"]),
        note: z.string(),
      }),
    )
    .default([]),
  realityCheck: z.string(),
  objectives: z.object({
    short: z
      .array(
        z.object({
          title: z.string(),
          why: z.string(),
          metric: z.string(),
          dueInDays: z.number().int().positive(),
        }),
      )
      .default([]),
    long: z
      .array(
        z.object({
          title: z.string(),
          why: z.string(),
          metric: z.string(),
          horizonMonths: z.number().int().positive(),
        }),
      )
      .default([]),
  }),
  today: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        minutes: z.number().int().positive(),
        sourceUrls: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  recommendations: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        horizon: horizonSchema,
      }),
    )
    .default([]),
  buildThis: z
    .array(
      z.object({
        name: z.string(),
        pitch: z.string(),
        customer: z.string(),
        whyNow: z.string(),
        effort: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
        firstStep: z.string(),
      }),
    )
    .default([]),
  researchNext: z
    .array(
      z.object({
        question: z.string(),
        why: z.string(),
      }),
    )
    .default([]),
  techRadar: z
    .array(
      z.object({
        name: z.string(),
        ring: ringSchema,
        why: z.string(),
      }),
    )
    .default([]),
  coverageNote: z.string().optional(),
})

export type ReportJSON = z.infer<typeof reportJSONSchema>
export type ReportItem = z.infer<typeof reportItemSchema>
export type SectionKey = z.infer<typeof sectionKeySchema>
