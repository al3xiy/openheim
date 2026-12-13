import { after } from "next/server"
import { env, appUrl } from "@/lib/env"
import { advance } from "./run"

async function chain(runId: string): Promise<void> {
  if (!env.CRON_SECRET) return
  try {
    await fetch(`${appUrl()}/api/runs/${runId}/advance`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
      cache: "no-store",
    })
  } catch {
    // The browser poller or the external ticker will pick the run up.
  }
}

/**
 * Start (or continue) a run after the current response is sent. Emits the
 * first stage event immediately, then hands off to the self-chain when a
 * CRON_SECRET exists.
 */
export function kickAdvance(runId: string, budgetMs = 90_000): void {
  after(async () => {
    const outcome = await advance(runId, budgetMs)
    if (outcome.status === "RUNNING") await chain(runId)
  })
}
