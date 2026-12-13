import { NextRequest } from "next/server"
import { desc } from "drizzle-orm"
import { getDb } from "@/db"
import { reports } from "@/db/schema"
import { sendPreparedEmail } from "@/lib/email/send"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { env } from "@/lib/env"
import sample from "@/fixtures/report.sample.json"
import type { ReportJSON } from "@/lib/report/schema"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  if (!env.RESEND_API_KEY) {
    return Response.json({ ok: false, error: "RESEND_API_KEY is not configured" }, { status: 400 })
  }
  try {
    const db = getDb()
    const latest = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(1)
    const report =
      latest[0] ??
      ({
        id: "sample",
        number: 1,
        localDate: new Date().toISOString().slice(0, 10),
        headline: (sample as ReportJSON).headline,
        json: sample as ReportJSON,
        html: "<p>Sample</p>",
        text: "Sample",
        emailStatus: "NOT_SENT",
        resendId: null,
        sentAt: null,
        createdAt: new Date(),
      } as const)
    const result = await sendPreparedEmail({ ...report } as typeof reports.$inferSelect)
    return Response.json({ ok: true, id: result.id })
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "send failed" },
      { status: 500 },
    )
  }
}
