import { NextRequest } from "next/server"
import { getRun } from "@/lib/dispatch/runs"
import { isControlAuthorized, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const { id } = await context.params
  const run = await getRun(id)
  if (!run) return Response.json({ ok: false, error: "not found" }, { status: 404 })
  return Response.json({ ok: true, run })
}
