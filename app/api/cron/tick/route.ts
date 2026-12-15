import { NextRequest } from "next/server"
import { runTick } from "@/lib/engine/scheduler"
import { hasBearerSecret, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"
export const maxDuration = 300

async function handle(request: NextRequest) {
  if (!hasBearerSecret(request)) return unauthorized()
  try {
    const result = await runTick(240_000)
    return Response.json(result, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "tick failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    )
  }
}

export async function GET(request: NextRequest) {
  return handle(request)
}

export async function POST(request: NextRequest) {
  return handle(request)
}
