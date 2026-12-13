"use server"

import { revalidatePath } from "next/cache"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { actionItems, planSteps, plans, products, reportFeedback, reports } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { planStepsUser, editorSystem } from "@/lib/llm/prompts"
import { planStepsSchema } from "@/lib/llm/schemas"
import type { ActionResult } from "./run"

function refreshWork() {
  for (const path of ["/", "/actions", "/plans", "/research-queue", "/radar", "/projects", "/reports"]) {
    revalidatePath(path)
  }
}

const itemStatusSchema = z.enum(["SUGGESTED", "ACCEPTED", "IN_PROGRESS", "DONE", "DISMISSED"])

export async function updateActionItemAction(input: {
  id: string
  status?: z.infer<typeof itemStatusSchema>
  outcomeNote?: string
}): Promise<ActionResult> {
  const status = input.status ? itemStatusSchema.safeParse(input.status) : null
  if (status && !status.success) return { ok: false, message: "Unknown status" }
  const patch: Record<string, unknown> = {}
  if (status?.success) {
    patch.status = status.data
    patch.completedAt = status.data === "DONE" ? new Date() : null
  }
  if (input.outcomeNote !== undefined) patch.outcomeNote = input.outcomeNote.slice(0, 2000)
  if (Object.keys(patch).length === 0) return { ok: true }
  await getDb().update(actionItems).set(patch).where(eq(actionItems.id, input.id))
  refreshWork()
  return { ok: true, message: "Action updated" }
}

export async function addResearchItemAction(input: {
  question: string
  why?: string
}): Promise<ActionResult> {
  if (!input.question.trim()) return { ok: false, message: "A question is required" }
  await getDb().insert(actionItems).values({
    type: "RESEARCH",
    title: input.question.trim().slice(0, 300),
    detail: (input.why || "Added manually").slice(0, 2000),
    horizon: "WEEK",
    status: "ACCEPTED",
    impact: 3,
    effort: 2,
    sourceUrls: [],
  })
  refreshWork()
  return { ok: true, message: "Research question added" }
}

export async function expandToPlanAction(itemId: string): Promise<ActionResult & { planId?: string }> {
  const db = getDb()
  const rows = await db.select().from(actionItems).where(eq(actionItems.id, itemId)).limit(1)
  const item = rows[0]
  if (!item) return { ok: false, message: "Item not found" }

  let steps: string[] | null = null
  if (haveGroq()) {
    const settings = await getSettings()
    const result = await chatJSON({
      role: "smart",
      chain: settings.modelChain,
      system: editorSystem(settings.profileContext),
      user: planStepsUser({ title: item.title, objective: item.detail, horizon: item.horizon }),
      schema: planStepsSchema,
      maxTokens: 600,
    })
    steps = result?.data.steps ?? null
  }
  steps ??= [
    "Write a one-paragraph definition of done.",
    "List the smallest first step and do it today.",
    "Collect the one source you still need.",
    "Ship a rough version and note what broke.",
    "Review the result and decide the next step.",
  ]

  const [plan] = await db
    .insert(plans)
    .values({
      title: item.title.slice(0, 200),
      objective: item.detail,
      horizon: item.horizon,
      status: "DRAFT",
    })
    .returning({ id: plans.id })
  await db.insert(planSteps).values(
    steps.map((step, index) => ({ planId: plan.id, order: index + 1, text: step.slice(0, 500) })),
  )
  await db
    .update(actionItems)
    .set({ planId: plan.id, status: "ACCEPTED" })
    .where(eq(actionItems.id, item.id))
  refreshWork()
  return { ok: true, message: "Plan drafted", planId: plan.id }
}

export async function updatePlanAction(input: {
  id: string
  status?: "DRAFT" | "ACTIVE" | "EXECUTED" | "ABANDONED"
  retrospective?: string
}): Promise<ActionResult> {
  const patch: Record<string, unknown> = {}
  if (input.status) {
    patch.status = input.status
    if (input.status === "EXECUTED") {
      patch.executedAt = new Date()
      if (input.retrospective) patch.retrospective = input.retrospective.slice(0, 4000)
    }
  } else if (input.retrospective !== undefined) {
    patch.retrospective = input.retrospective.slice(0, 4000)
  }
  if (Object.keys(patch).length === 0) return { ok: true }
  await getDb().update(plans).set(patch).where(eq(plans.id, input.id))
  refreshWork()
  return { ok: true, message: "Plan updated" }
}

export async function togglePlanStepAction(stepId: string, done: boolean): Promise<ActionResult> {
  await getDb()
    .update(planSteps)
    .set({ done, doneAt: done ? new Date() : null })
    .where(eq(planSteps.id, stepId))
  revalidatePath("/plans")
  return { ok: true, message: done ? "Step done" : "Step reopened" }
}

export async function moveTechRingAction(
  itemId: string,
  ring: "ADOPT" | "TRIAL" | "ASSESS" | "HOLD",
): Promise<ActionResult> {
  const db = getDb()
  const rows = await db.select().from(actionItems).where(eq(actionItems.id, itemId)).limit(1)
  const item = rows[0]
  if (!item) return { ok: false, message: "Entry not found" }
  const history = `${item.detail}\n${new Date().toISOString().slice(0, 10)} · moved to ${ring}`
  await db
    .update(actionItems)
    .set({ ring, detail: history.slice(0, 4000) })
    .where(eq(actionItems.id, itemId))
  refreshWork()
  return { ok: true, message: `Moved to ${ring}` }
}

const productStageSchema = z.enum(["IDEA", "VALIDATING", "BUILDING", "LAUNCHED", "PAYING"])

function clampScore(value: number | undefined, fallback = 3): number {
  return Math.max(1, Math.min(5, Math.round(value ?? fallback)))
}

export async function createProjectAction(input: {
  name: string
  pitch: string
  customer?: string
  notes?: string
  kenyaFit?: number
  globalPotential?: number
  marketNotes?: string
}): Promise<ActionResult & { productId?: string }> {
  if (!input.name.trim()) return { ok: false, message: "A name is required" }
  const [product] = await getDb()
    .insert(products)
    .values({
      name: input.name.trim().slice(0, 200),
      pitch: input.pitch.slice(0, 1000),
      customer: input.customer?.slice(0, 300) ?? null,
      notes: input.notes?.slice(0, 2000) ?? null,
      kenyaFit: clampScore(input.kenyaFit),
      globalPotential: clampScore(input.globalPotential),
      marketNotes: input.marketNotes?.slice(0, 2000) ?? null,
      stage: "IDEA",
      stageHistory: [{ stage: "IDEA", at: new Date().toISOString() }],
    })
    .returning({ id: products.id })
  refreshWork()
  return { ok: true, message: "Project created", productId: product.id }
}

export async function updateProjectAction(input: {
  id: string
  name?: string
  pitch?: string
  customer?: string
  mrrUsd?: number
  notes?: string
  kenyaFit?: number
  globalPotential?: number
  marketNotes?: string
}): Promise<ActionResult> {
  const db = getDb()
  const rows = await db.select().from(products).where(eq(products.id, input.id)).limit(1)
  const product = rows[0]
  if (!product) return { ok: false, message: "Project not found" }
  await db
    .update(products)
    .set({
      name: input.name?.trim().slice(0, 200) || product.name,
      pitch: input.pitch?.slice(0, 1000) ?? product.pitch,
      customer: input.customer?.slice(0, 300) ?? product.customer,
      mrrUsd: input.mrrUsd !== undefined ? Math.max(0, input.mrrUsd) : product.mrrUsd,
      notes: input.notes?.slice(0, 4000) ?? product.notes,
      kenyaFit: input.kenyaFit !== undefined ? clampScore(input.kenyaFit) : product.kenyaFit,
      globalPotential:
        input.globalPotential !== undefined ? clampScore(input.globalPotential) : product.globalPotential,
      marketNotes: input.marketNotes?.slice(0, 4000) ?? product.marketNotes,
    })
    .where(eq(products.id, input.id))
  refreshWork()
  revalidatePath(`/projects/${input.id}`)
  return { ok: true, message: "Project saved" }
}

export async function moveProjectStageAction(input: {
  id: string
  stage: z.infer<typeof productStageSchema>
  mrrUsd?: number
  notes?: string
}): Promise<ActionResult> {
  const parsed = productStageSchema.safeParse(input.stage)
  if (!parsed.success) return { ok: false, message: "Unknown stage" }
  const db = getDb()
  const rows = await db.select().from(products).where(eq(products.id, input.id)).limit(1)
  const product = rows[0]
  if (!product) return { ok: false, message: "Project not found" }
  const history = [...product.stageHistory, { stage: parsed.data, at: new Date().toISOString() }]
  await db
    .update(products)
    .set({
      stage: parsed.data,
      mrrUsd: input.mrrUsd ?? product.mrrUsd,
      notes: input.notes?.slice(0, 2000) ?? product.notes,
      stageHistory: history,
    })
    .where(eq(products.id, input.id))
  refreshWork()
  return { ok: true, message: `Moved to ${parsed.data}` }
}

export async function promoteToProjectAction(itemId: string): Promise<ActionResult> {
  const db = getDb()
  const rows = await db.select().from(actionItems).where(eq(actionItems.id, itemId)).limit(1)
  const item = rows[0]
  if (!item) return { ok: false, message: "Item not found" }
  const [product] = await db
    .insert(products)
    .values({
      name: item.title.slice(0, 200),
      pitch: item.detail.slice(0, 1000),
      kenyaFit: 4,
      globalPotential: 3,
      marketNotes: item.detail.slice(0, 2000),
      stage: "IDEA",
      stageHistory: [{ stage: "IDEA", at: new Date().toISOString() }],
    })
    .returning({ id: products.id })
  await db
    .update(actionItems)
    .set({ productId: product.id, status: "ACCEPTED" })
    .where(eq(actionItems.id, item.id))
  refreshWork()
  return { ok: true, message: "Promoted to a project" }
}

export async function rateReportAction(input: {
  reportId: string
  usefulness: number
  actedOn?: boolean
  note?: string
}): Promise<ActionResult> {
  const score = Math.round(input.usefulness)
  if (score < 1 || score > 5) return { ok: false, message: "Usefulness must be 1-5" }
  const db = getDb()
  const exists = await db
    .select({ id: reports.id })
    .from(reports)
    .where(eq(reports.id, input.reportId))
    .limit(1)
  if (!exists.length) return { ok: false, message: "Report not found" }
  await db
    .insert(reportFeedback)
    .values({
      reportId: input.reportId,
      usefulness: score,
      actedOn: Boolean(input.actedOn),
      note: input.note?.slice(0, 2000) ?? null,
    })
    .onConflictDoUpdate({
      target: reportFeedback.reportId,
      set: {
        usefulness: score,
        actedOn: Boolean(input.actedOn),
        note: input.note?.slice(0, 2000) ?? null,
        at: new Date(),
      },
    })
  revalidatePath(`/reports/${input.reportId}`)
  revalidatePath("/reports")
  revalidatePath("/growth")
  return { ok: true, message: "Rating saved" }
}
