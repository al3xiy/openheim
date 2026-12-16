import { NextRequest } from "next/server"

import { hasBearerSecret, isControlAuthorized, unauthorized } from "@/lib/auth"
import { getFindingsByDay } from "@/lib/archive"
import { getSettings } from "@/lib/settings"
import { haveGroq } from "@/lib/llm/available"
import { chatJSON } from "@/lib/llm/groq"
import { buildThreads, computeInsights, type ThreadInsights } from "@/lib/threads"
import { BRIEFING_SYSTEM, briefingSchema, buildBriefingPrompt } from "@/lib/threads-briefing"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/**
 * POST /api/threads/briefing — one on-demand AI read across all filed
 * reports/findings. Computes the deterministic threads first, then asks
 * the smart model to interpret only those aggregates. Nothing persists;
 * the briefing is ephemeral unless the reader copies it.
 */
export async function POST(request: NextRequest) {
  if (!hasBearerSecret(request) && !(await isControlAuthorized(request))) {
    return unauthorized()
  }
  if (!haveGroq()) {
    return Response.json({ ok: false, error: "Groq is not configured" }, { status: 503 })
  }

  const byDay = await getFindingsByDay(366)
  const findings = [...byDay.values()].flat()
  if (!findings.length) {
    return Response.json({ ok: false, error: "No findings filed yet" }, { status: 409 })
  }

  const threads = buildThreads(findings)
  const insights: ThreadInsights = computeInsights(findings)
  const settings = await getSettings()
  const result = await chatJSON({
    role: "smart",
    chain: settings.modelChain,
    system: BRIEFING_SYSTEM,
    user: buildBriefingPrompt({ ...threads, insights }),
    schema: briefingSchema,
    maxTokens: 1400,
    temperature: 0.4,
  })
  if (!result) {
    return Response.json(
      { ok: false, error: "The briefing model did not return a usable answer" },
      { status: 502 },
    )
  }
  return Response.json(
    { ok: true, briefing: result.data, model: result.model },
    { headers: { "Cache-Control": "no-store" } },
  )
}
