import { NextRequest } from "next/server"
import { cancelRun } from "@/lib/dispatch/runs"
import { isControlAuthorized, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const { id } = await context.params
  await cancelRun(id)
  return Response.json({ ok: true })
}
