import { after } from "next/server"
import { env, appUrl } from "@/lib/env"
import { advance } from "./run"

/**
 * Hand a still-RUNNING run to the self-chaining advance route so its next
 * slice starts in a fresh invocation instead of waiting for the next tick
 * (or a browser on the Agent page). No-op without CRON_SECRET; in
 * production a localhost appUrl can never deliver, so skip loudly.
 */
export async function chainAdvance(runId: string): Promise<void> {
  if (!env.CRON_SECRET) return
  if (process.env.NODE_ENV === "production" && appUrl().includes("localhost")) {
    console.error("chainAdvance skipped: NEXT_PUBLIC_APP_URL is not set in production")
    return
  }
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
    if (outcome.status === "RUNNING") await chainAdvance(runId)
  })
}
