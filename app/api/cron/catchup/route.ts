import { NextRequest } from "next/server"
import { runCatchup } from "@/lib/engine/scheduler"
import { hasBearerSecret, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: NextRequest) {
  if (!hasBearerSecret(request)) return unauthorized()
  const result = await runCatchup()
  return Response.json(result)
}
