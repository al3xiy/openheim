import { and, eq, sql } from "drizzle-orm"
import { getDb } from "@/db"
import { modelUsage } from "@/db/schema"
import { localDateString } from "@/lib/time"

export type UsageDelta = {
  model: string
  requests?: number
  tokensIn?: number
  tokensOut?: number
  rateLimited?: number
  failures?: number
}

export async function recordUsage(delta: UsageDelta): Promise<void> {
  try {
    const db = getDb()
    const day = localDateString(new Date())
    await db
      .insert(modelUsage)
      .values({
        model: delta.model,
        day,
        requests: delta.requests ?? 0,
        tokensIn: delta.tokensIn ?? 0,
        tokensOut: delta.tokensOut ?? 0,
        rateLimited: delta.rateLimited ?? 0,
        failures: delta.failures ?? 0,
      })
      .onConflictDoUpdate({
        target: [modelUsage.model, modelUsage.day],
        set: {
          requests: sql`${modelUsage.requests} + ${delta.requests ?? 0}`,
          tokensIn: sql`${modelUsage.tokensIn} + ${delta.tokensIn ?? 0}`,
          tokensOut: sql`${modelUsage.tokensOut} + ${delta.tokensOut ?? 0}`,
          rateLimited: sql`${modelUsage.rateLimited} + ${delta.rateLimited ?? 0}`,
          failures: sql`${modelUsage.failures} + ${delta.failures ?? 0}`,
        },
      })
  } catch {
    // Usage accounting must never break a run.
  }
}

export async function usageForDay(day = localDateString(new Date())) {
  const db = getDb()
  return db.select().from(modelUsage).where(and(eq(modelUsage.day, day)))
}

export async function requestsToday(model: string): Promise<number> {
  try {
    const db = getDb()
    const day = localDateString(new Date())
    const rows = await db
      .select({ requests: modelUsage.requests })
      .from(modelUsage)
      .where(and(eq(modelUsage.model, model), eq(modelUsage.day, day)))
    return rows[0]?.requests ?? 0
  } catch {
    return 0
  }
}
