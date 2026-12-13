import { and, eq } from "drizzle-orm"
import { Resend } from "resend"
import { getDb } from "@/db"
import { reports, runs, type Report, type Run } from "@/db/schema"
import { env } from "@/lib/env"
import { getSettings } from "@/lib/settings"
import { localParts } from "@/lib/time"
import { emit } from "@/lib/engine/events"
import { resolveSendTime } from "@/lib/dispatch/resolveSendTime"

export type SendOutcome =
  | { result: "sent"; resendId: string | null }
  | { result: "wait" }
  | { result: "never" }
  | { result: "failed"; error: string }

function subjectFor(report: Report, headline: string, timezone: string): string {
  const parts = localParts(new Date(`${report.localDate}T12:00:00Z`), timezone)
  return `Openheim · ${parts.weekdayShort} ${parts.day} ${parts.monthShort} · ${headline}`
}

async function deliver(report: Report, settings: Awaited<ReturnType<typeof getSettings>>, idempotencyKey = `report-${report.id}`): Promise<{ id: string | null }> {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured")
  const to = settings.recipientEmail || env.EMAIL_TO
  if (!to) throw new Error("No recipient email configured (EMAIL_TO or Settings)")
  const from = env.EMAIL_FROM || `${settings.senderLabel} <onboarding@resend.dev>`
  const resend = new Resend(env.RESEND_API_KEY)
  const response = await resend.emails.send(
    {
      from,
      to,
      subject: subjectFor(report, report.headline, settings.timezone),
      html: report.html,
      text: report.text,
    },
    { idempotencyKey },
  )
  if (response.error) {
    throw new Error(response.error.message || "Resend rejected the message")
  }
  return { id: response.data?.id ?? null }
}

/**
 * Send a READY report when (and only when) resolveSendTime allows it.
 * The conditional READY → SENDING transition makes sending idempotent.
 */
export async function maybeSendRun(runId: string, now = new Date()): Promise<SendOutcome> {
  const db = getDb()
  const runRows = await db.select().from(runs).where(eq(runs.id, runId)).limit(1)
  const run = runRows[0]
  if (!run) return { result: "never" }

  const decision = resolveSendTime(run, now)
  if (decision === "never") return { result: "never" }
  if (decision === "wait") return { result: "wait" }
  if (!run.reportId) return { result: "wait" }

  // Conditional transition: only one caller can win READY → SENDING.
  const [claimed] = await db
    .update(runs)
    .set({ status: "SENDING" })
    .where(and(eq(runs.id, runId), eq(runs.status, "READY")))
    .returning({ id: runs.id, reportId: runs.reportId })
  if (!claimed) return { result: "wait" }

  const reportRows = await db.select().from(reports).where(eq(reports.id, run.reportId)).limit(1)
  const report = reportRows[0]
  if (!report) {
    await db.update(runs).set({ status: "READY" }).where(eq(runs.id, runId))
    return { result: "failed", error: "report missing" }
  }

  const itemCount =
    report.json.sections.reduce((sum, section) => sum + section.items.length, 0) +
    (report.json.lead?.title ? 1 : 0)
  if (itemCount === 0) {
    await db
      .update(runs)
      .set({ status: "FAILED", error: "refusing to send an empty report", finishedAt: new Date() })
      .where(eq(runs.id, runId))
    await emit(runId, {
      stage: "SEND",
      kind: "EMAIL_FAIL",
      level: "FAIL",
      message: "refusing to send: report has no items",
    })
    return { result: "failed", error: "refusing to send an empty report" }
  }

  const settings = await getSettings()
  let lastError: string | null = null
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { id } = await deliver(report, settings)
      await db
        .update(reports)
        .set({ emailStatus: "SENT", resendId: id, sentAt: new Date() })
        .where(eq(reports.id, report.id))
      await db
        .update(runs)
        .set({ status: "SENT", error: null, finishedAt: new Date() })
        .where(eq(runs.id, runId))
      await emit(runId, {
        stage: "SEND",
        kind: "EMAIL_SENT",
        level: "SUCCESS",
        message: `sent to ${settings.recipientEmail || env.EMAIL_TO || "recipient"} · Resend ${id ?? "accepted"}`,
        meta: { reportId: report.id, resendId: id },
      })
      await emit(runId, {
        stage: "SEND",
        kind: "RUN_DONE",
        level: "SUCCESS",
        message: "run complete · edition delivered",
      })
      return { result: "sent", resendId: id }
    } catch (error) {
      lastError = error instanceof Error ? error.message : "send failed"
      if (attempt === 1) await new Promise((resolve) => setTimeout(resolve, 2_000))
    }
  }

  await db.update(reports).set({ emailStatus: "FAILED" }).where(eq(reports.id, report.id))
  await db
    .update(runs)
    .set({ status: "READY", error: lastError ?? "email failed" })
    .where(eq(runs.id, runId))
  await emit(runId, {
    stage: "SEND",
    kind: "EMAIL_FAIL",
    level: "FAIL",
    message: lastError || "email failed · report kept, retry available",
    meta: { reportId: report.id },
  })
  return { result: "failed", error: lastError ?? "email failed" }
}

export async function sendPreparedEmail(report: Report): Promise<{ id: string | null }> {
  const settings = await getSettings()
  // Test sends must never consume the real report's idempotency key.
  return deliver(report, settings, `report-${report.id}-test-${Date.now()}`)
}

export async function markEmailFailed(runId: string, error: string) {
  const db = getDb()
  await db.update(runs).set({ status: "READY", error }).where(eq(runs.id, runId))
}

export function runIsSendable(run: Run, now = new Date()): boolean {
  return resolveSendTime(run, now) === "send now"
}
