import { NextRequest, after } from "next/server"
import { runTick } from "@/lib/engine/scheduler"
import { hasBearerSecret, unauthorized } from "@/lib/auth"

export const dynamic = "force-dynamic"
export const maxDuration = 300

async function handle(request: NextRequest) {
  if (!hasBearerSecret(request)) return unauthorized()

  // External tickers time out while a run takes several minutes to advance.
  // Acknowledge immediately, then finish the tick within maxDuration via after().
  after(async () => {
    try {
      const result = await runTick(240_000)
      // cron-job.org only ever sees the {accepted:true} ack above; the real
      // outcome (scheduled/advance/send/reaped) lives in Vercel logs + DB.
      console.log("cron tick", result.actions.join("; ") || "(no actions)")
    } catch (error) {
      console.error("cron tick failed", error)
    }
  })

  return Response.json(
    { ok: true, accepted: true },
    { headers: { "Cache-Control": "no-store" } },
  )
}

export async function GET(request: NextRequest) {
  return handle(request)
}

export async function POST(request: NextRequest) {
  return handle(request)
}
