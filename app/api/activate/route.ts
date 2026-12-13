import { NextRequest } from "next/server"
import { activateAgent } from "@/lib/dispatch/activate"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { kickAdvance } from "@/lib/engine/kick"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const activation = await activateAgent()
  if (activation.started && activation.run) kickAdvance(activation.run.id, 20_000)
  return Response.json({
    ok: true,
    runId: activation.run?.id ?? null,
    started: activation.started,
    attached: activation.attached,
  })
}
