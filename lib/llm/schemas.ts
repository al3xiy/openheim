import { z } from "zod"
import { findingKindSchema } from "@/lib/report/schema"

export const analystFindingSchema = z.object({
  index: z.number().int().min(0),
  topic: z.string(),
  entities: z.array(z.string()).default([]),
  summary: z.string(),
  whyItMatters: z.string(),
  kenyaAngle: z.string().optional(),
  globalOverlap: z.string().optional(),
  sentiment: z.number().min(-1).max(1),
  hype: z.number().min(0).max(1),
  importance: z.number().int().min(1).max(5),
  confidence: z.number().int().min(1).max(5),
  kind: findingKindSchema,
})

export const analystOutputSchema = z.object({
  findings: z.array(analystFindingSchema).min(1),
})

export type AnalystOutput = z.infer<typeof analystOutputSchema>

export const queryExpansionSchema = z.object({
  queries: z.array(z.string()).min(3).max(8),
})

export const planStepsSchema = z.object({
  steps: z.array(z.string()).min(4).max(8),
})

export const modelTestSchema = z.object({
  ok: z.boolean(),
  echo: z.string(),
})
