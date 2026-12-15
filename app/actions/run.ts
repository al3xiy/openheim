"use server"

import { revalidatePath } from "next/cache"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { actionItems, runs } from "@/db/schema"
import { getSettings, updateSettings } from "@/lib/settings"
import {
  cancelRun,
  changePendingSendTime,
  countTestRunsToday,
  createOrAttachRun,
  createTimedRun,
  getActiveRun,
  setSendRequested,
} from "@/lib/dispatch/runs"
import { maybeSendRun } from "@/lib/email/send"
import { activateAgent } from "@/lib/dispatch/activate"
import { kickAdvance } from "@/lib/engine/kick"
import { emit } from "@/lib/engine/events"
import { isValidHHmm, localDateString, zonedInstant } from "@/lib/time"
import { haveGroq } from "@/lib/llm/available"
import { testModel } from "@/lib/llm/groq"

function revalidateDesk() {
  for (const path of [
    "/",
    "/agent",
    "/schedule",
    "/reports",
    "/actions",
    "/plans",
    "/research-queue",
    "/radar",
    "/projects",
    "/growth",
    "/models",
  ]) {
    revalidatePath(path)
  }
}

export type ActionResult = { ok: boolean; message?: string; runId?: string }

async function manualRunLimitReached(): Promise<string | null> {
  const settings = await getSettings()
  try {
    const count = await countTestRunsToday()
    if (count >= settings.maxTestRunsPerDay) {
      return `Daily manual run limit reached (${count}/${settings.maxTestRunsPerDay})`
    }
  } catch {
    // If counting fails, let the run through; the quota governor still protects calls.
  }
  return null
}

export async function activateAgentAction(): Promise<ActionResult> {
  const activation = await activateAgent()
  const runId = activation.run?.id
  if (activation.started && runId) kickAdvance(runId, 20_000)
  revalidateDesk()
  return { ok: true, message: runId ? "Search started" : "Activated", runId }
}

export async function deactivateAgentAction(): Promise<ActionResult> {
  await updateSettings({ active: false })
  const db = getDb()
  await db
    .update(runs)
    .set({ status: "CANCELLED", finishedAt: new Date() })
    .where(and(eq(runs.status, "QUEUED"), eq(runs.trigger, "SCHEDULE")))
  revalidateDesk()
  return { ok: true, message: "Deactivated — running work will finish" }
}

export async function dispatchNowAction(): Promise<ActionResult> {
  const limit = await manualRunLimitReached()
  if (limit) return { ok: false, message: limit }
  const settings = await getSettings()
  const { run } = await createOrAttachRun({
    trigger: "MANUAL",
    sendRequested: true,
    sendAt: null,
    holdUntilSendAt: false,
  })
  kickAdvance(run.id, 20_000)
  const sendAt = settings.holdUntilDeliveryTime ? null : null
  void sendAt
  revalidateDesk()
  return { ok: true, message: "Run started — email follows the report", runId: run.id }
}

export async function researchOnlyAction(): Promise<ActionResult> {
  const limit = await manualRunLimitReached()
  if (limit) return { ok: false, message: limit }
  const { run } = await createOrAttachRun({
    trigger: "MANUAL",
    sendRequested: false,
    sendAt: null,
    holdUntilSendAt: false,
  })
  kickAdvance(run.id, 20_000)
  revalidateDesk()
  return { ok: true, message: "Research started — no email will be sent", runId: run.id }
}

const sendTimeSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("now") }),
  z.object({ mode: z.literal("in"), minutes: z.number().int().min(1).max(24 * 60) }),
  z.object({ mode: z.literal("at"), time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/) }),
])

export async function setSendTimeAction(
  input: z.input<typeof sendTimeSchema>,
): Promise<ActionResult & { sendAt?: string }> {
  const parsed = sendTimeSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Choose a valid send time" }
  const settings = await getSettings()
  const now = new Date()
  let sendAt: Date | null = null
  if (parsed.data.mode === "in") {
    sendAt = new Date(now.getTime() + parsed.data.minutes * 60_000)
  } else if (parsed.data.mode === "at") {
    sendAt = zonedInstant(localDateString(now, settings.timezone), parsed.data.time, settings.timezone)
    if (sendAt.getTime() <= now.getTime()) {
      const tomorrow = new Date(now.getTime() + 86_400_000)
      sendAt = zonedInstant(localDateString(tomorrow, settings.timezone), parsed.data.time, settings.timezone)
    }
  }

  const existing = await getActiveRun()
  const { run } = existing
    ? { run: existing }
    : await createTimedRun({ sendAt, holdUntilSendAt: sendAt !== null, trigger: "TIMED" })
  if (existing) {
    await changePendingSendTime(existing.id, sendAt)
  }
  if (!existing) kickAdvance(run.id, 20_000)
  revalidateDesk()
  return {
    ok: true,
    message: sendAt
      ? `Research started now — email at ${sendAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      : "Research started — email right after the report",
    runId: run.id,
    sendAt: sendAt?.toISOString(),
  }
}

const dailyTimesSchema = z.object({
  times: z
    .array(z.string().refine(isValidHHmm, "Use HH:mm"))
    .min(1)
    .max(4)
    .refine((times) => new Set(times).size === times.length, "Times must be unique"),
  leadMinutes: z.number().int().min(0).max(240),
  holdUntilDeliveryTime: z.boolean(),
})

export async function setDailyScheduleAction(
  input: z.input<typeof dailyTimesSchema>,
): Promise<ActionResult> {
  const parsed = dailyTimesSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid schedule" }
  }
  await updateSettings({
    deliveryTimes: [...parsed.data.times].sort(),
    leadMinutes: parsed.data.leadMinutes,
    holdUntilDeliveryTime: parsed.data.holdUntilDeliveryTime,
  })
  revalidateDesk()
  return { ok: true, message: "Daily schedule saved" }
}

export async function changePendingSendTimeAction(
  runId: string,
  sendAtIso: string | null,
): Promise<ActionResult> {
  const sendAt = sendAtIso ? new Date(sendAtIso) : null
  if (sendAt && Number.isNaN(sendAt.getTime())) return { ok: false, message: "Invalid time" }
  const updated = await changePendingSendTime(runId, sendAt)
  if (!updated) return { ok: false, message: "Run is no longer changeable" }
  revalidateDesk()
  return { ok: true, message: sendAt ? "Send time updated" : "Will send immediately" }
}

export async function sendNowAction(runId: string): Promise<ActionResult> {
  const updated = await changePendingSendTime(runId, null)
  if (!updated) return { ok: false, message: "Run is no longer changeable" }
  await setSendRequested(runId, true)
  const outcome = await maybeSendRun(runId)
  if (outcome.result === "sent") kickAdvance(runId, 5_000)
  revalidateDesk()
  return { ok: true, message: outcome.result === "sent" ? "Email sent" : "Send requested" }
}

export async function cancelSendAction(runId: string): Promise<ActionResult> {
  await setSendRequested(runId, false)
  revalidateDesk()
  return { ok: true, message: "Send cancelled — report stays in Reports" }
}

export async function stopRunAction(runId: string): Promise<ActionResult> {
  await cancelRun(runId)
  await emit(runId, {
    stage: "SEND",
    kind: "RUN_FAIL",
    level: "WARN",
    message: "stopped by the user",
  })
  revalidateDesk()
  return { ok: true, message: "Run stopped" }
}

export async function focusedResearchAction(question: string): Promise<ActionResult> {
  const trimmed = question.trim()
  if (trimmed.length < 4) return { ok: false, message: "A question is required" }
  const limit = await manualRunLimitReached()
  if (limit) return { ok: false, message: limit }
  const db = getDb()
  const { run, attached } = await createOrAttachRun({
    trigger: "MANUAL",
    sendRequested: false,
    sendAt: null,
    holdUntilSendAt: false,
    mode: "DIVE",
    seedQuery: trimmed,
  })
  if (attached) {
    return { ok: false, message: "A run is already active — wait for it to finish", runId: run.id }
  }
  const existing = await db
    .select({ id: actionItems.id })
    .from(actionItems)
    .where(and(eq(actionItems.type, "RESEARCH"), eq(actionItems.title, trimmed.slice(0, 300))))
    .limit(1)
  let researchItemId = existing[0]?.id
  if (!researchItemId) {
    const [created] = await db
      .insert(actionItems)
      .values({
        type: "RESEARCH",
        title: trimmed.slice(0, 300),
        detail: "Focused deep-dive run requested from the research queue.",
        horizon: "WEEK",
        status: "ACCEPTED",
        impact: 3,
        effort: 2,
        sourceUrls: [],
      })
      .returning({ id: actionItems.id })
    researchItemId = created.id
  }
  await db
    .update(runs)
    .set({
      mode: "DIVE",
      seedQuery: trimmed,
      cursor: {
        stage: "AGENT",
        stagesDone: [],
        seedQueries: [`${trimmed}`, `${trimmed} this week`],
        researchItemId,
      },
    })
    .where(eq(runs.id, run.id))
  kickAdvance(run.id, 20_000)
  revalidateDesk()
  return { ok: true, message: "Focused research started", runId: run.id }
}

export async function testModelAction(model: string): Promise<ActionResult> {
  if (!haveGroq()) return { ok: false, message: "GROQ_API_KEY is not configured" }
  try {
    const ok = await testModel(model)
    return { ok, message: ok ? `${model} responded` : `${model} returned an unexpected reply` }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Model test failed" }
  }
}
