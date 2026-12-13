import { NextRequest } from "next/server"
import { and, eq, gt } from "drizzle-orm"
import { getDb } from "@/db"
import { runEvents } from "@/db/schema"
import { getRun } from "@/lib/dispatch/runs"
import { isControlAuthorized, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const { id } = await context.params
  const after = Number(request.nextUrl.searchParams.get("after") ?? "0")
  const run = await getRun(id)
  if (!run) return Response.json({ ok: false, error: "not found" }, { status: 404 })
  const db = getDb()
  const events = await db
    .select()
    .from(runEvents)
    .where(and(eq(runEvents.runId, id), gt(runEvents.seq, Number.isFinite(after) ? after : 0)))
    .orderBy(runEvents.seq)
    .limit(500)
  return Response.json({ ok: true, run, events })
}
