import { NextRequest } from "next/server"
import { z } from "zod"
import { changePendingSendTime } from "@/lib/dispatch/runs"
import { isControlAuthorized, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"

const schema = z.object({
  sendAt: z.string().datetime().nullable(),
})

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const { id } = await context.params
  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return Response.json({ ok: false, error: "invalid body" }, { status: 400 })
  const updated = await changePendingSendTime(
    id,
    parsed.data.sendAt ? new Date(parsed.data.sendAt) : null,
  )
  if (!updated) return Response.json({ ok: false, error: "not found" }, { status: 404 })
  return Response.json({ ok: true, run: updated })
}
