import { and, eq, sql } from "drizzle-orm"
import { getDb } from "@/db"
import { searchUsage } from "@/db/schema"
import { localDateString } from "@/lib/time"
import type { SearchProviderName } from "./types"

/** Monthly (or one-time) allowances. Kept conservative; a 10% reserve is held back. */
export const PROVIDER_ALLOWANCES: Record<SearchProviderName, { cap: number; scope: "month" | "all" }> = {
  tavily: { cap: 1000, scope: "month" },
  exa: { cap: 1000, scope: "month" },
  serper: { cap: 2500, scope: "all" },
}

export type QuotaDecision =
  | { allowed: true; provider: SearchProviderName }
  | { allowed: false; provider: SearchProviderName; reason: "monthly" | "daily" }

function monthKey(now = new Date()): string {
  return `month:${localDateString(now).slice(0, 7)}`
}

function dayKey(now = new Date()): string {
  return `day:${localDateString(now)}`
}

function allKey(): string {
  return "all"
}

async function currentCount(provider: string, period: string): Promise<number> {
  const db = getDb()
  const rows = await db
    .select({ count: searchUsage.count })
    .from(searchUsage)
    .where(and(eq(searchUsage.provider, provider), eq(searchUsage.period, period)))
  return rows[0]?.count ?? 0
}

async function bump(provider: string, period: string): Promise<void> {
  const db = getDb()
  await db
    .insert(searchUsage)
    .values({ provider, period, count: 1 })
    .onConflictDoUpdate({
      target: [searchUsage.provider, searchUsage.period],
      set: { count: sql`${searchUsage.count} + 1` },
    })
}

async function todaysTotal(): Promise<number> {
  const db = getDb()
  const rows = await db
    .select({ count: searchUsage.count })
    .from(searchUsage)
    .where(eq(searchUsage.period, dayKey()))
  return rows.reduce((sum, row) => sum + row.count, 0)
}

let quotaLock: Promise<unknown> = Promise.resolve()

async function acquireLocked(
  provider: SearchProviderName,
  dailyBudget: number,
): Promise<QuotaDecision> {
  const { cap, scope } = PROVIDER_ALLOWANCES[provider]
  const period = scope === "month" ? monthKey() : allKey()
  const used = await currentCount(provider, period)
  if (used >= Math.floor(cap * 0.9)) {
    return { allowed: false, provider, reason: "monthly" }
  }
  if (dailyBudget > 0 && (await todaysTotal()) >= dailyBudget) {
    return { allowed: false, provider, reason: "daily" }
  }
  await bump(provider, period)
  await bump(provider, dayKey())
  return { allowed: true, provider }
}

/**
 * Check allowances and atomically consume one query. Also respects the
 * per-day search budget from settings.
 */
export async function acquireSearchQuota(
  provider: SearchProviderName,
  dailyBudget: number,
): Promise<QuotaDecision> {
  const next = quotaLock.then(() => acquireLocked(provider, dailyBudget))
  quotaLock = next.catch(() => undefined)
  return next
}

export async function quotaSnapshot(): Promise<
  { provider: SearchProviderName; used: number; cap: number; scope: "month" | "all" }[]
> {
  const db = getDb()
  const rows = await db.select().from(searchUsage)
  return (Object.keys(PROVIDER_ALLOWANCES) as SearchProviderName[]).map((provider) => {
    const { cap, scope } = PROVIDER_ALLOWANCES[provider]
    const period = scope === "month" ? monthKey() : allKey()
    const used = rows.find((row) => row.provider === provider && row.period === period)?.count ?? 0
    return { provider, used, cap, scope }
  })
}
