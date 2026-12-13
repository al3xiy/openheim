import { NextRequest, after } from "next/server"
import { advance } from "@/lib/engine/run"
import { isControlAuthorized, unauthorized } from "@/lib/auth"
import { env, appUrl } from "@/lib/env"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isControlAuthorized(request))) return unauthorized()
  const { id } = await context.params
  const outcome = await advance(id, 240_000)

  if (outcome.status === "RUNNING" && env.CRON_SECRET) {
    after(async () => {
      try {
        await fetch(`${appUrl()}/api/runs/${id}/advance`, {
          method: "POST",
          headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
          cache: "no-store",
        })
      } catch {
        // The ticker or the open Agent page will continue the run.
      }
    })
  }

  return Response.json(outcome)
}
