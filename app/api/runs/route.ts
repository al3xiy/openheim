import { NextRequest } from "next/server"
import { desc } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { runs } from "@/db/schema"
import { createOrAttachRun } from "@/lib/dispatch/runs"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { kickAdvance } from "@/lib/engine/kick"

export const dynamic = "force-dynamic"

const createSchema = z.object({
  sendRequested: z.boolean().default(false),
  sendAt: z.string().datetime().nullish(),
  trigger: z.enum(["MANUAL", "TIMED", "ACTIVATION"]).default("MANUAL"),
})

export async function GET(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const db = getDb()
  const rows = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(50)
  return Response.json({ ok: true, runs: rows })
}

export async function POST(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const body = await request.json().catch(() => ({}))
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 400 })
  }
  const { run, attached } = await createOrAttachRun({
    trigger: parsed.data.trigger,
    sendRequested: parsed.data.sendRequested,
    sendAt: parsed.data.sendAt ? new Date(parsed.data.sendAt) : null,
    holdUntilSendAt: Boolean(parsed.data.sendAt),
  })
  if (!attached) kickAdvance(run.id, 20_000)
  return Response.json({ ok: true, run, attached })
}
