import { NextRequest } from "next/server"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { refreshModels, missingFromLive } from "@/lib/llm/registry"
import { getSettings } from "@/lib/settings"
import { haveGroq } from "@/lib/llm/available"

export const dynamic = "force-dynamic"

async function handle(request: NextRequest) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  if (!haveGroq()) {
    return Response.json({ ok: false, error: "GROQ_API_KEY is not configured" }, { status: 400 })
  }
  try {
    const models = await refreshModels()
    const settings = await getSettings()
    const missing = missingFromLive(settings.modelChain)
    return Response.json({ ok: true, models, missing })
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "refresh failed" },
      { status: 500 },
    )
  }
}

export async function GET(request: NextRequest) {
  return handle(request)
}

export async function POST(request: NextRequest) {
  return handle(request)
}
