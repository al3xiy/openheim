"use server"

import { revalidatePath } from "next/cache"
import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { getDb } from "@/db"
import { goals, progressTicks, skills } from "@/db/schema"
import type { ActionResult } from "./run"

const tickSchema = z.object({
  kind: z.enum(["SKILL", "GOAL"]),
  refId: z.string().min(1).max(64),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).optional(),
})

function refreshProgress() {
  for (const path of ["/", "/calendar", "/progress", "/growth", "/growth/goals", "/growth/skills"]) {
    revalidatePath(path)
  }
}

export async function toggleTickAction(
  input: z.input<typeof tickSchema>,
): Promise<ActionResult & { active?: boolean }> {
  const parsed = tickSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Invalid tick" }
  const { kind, refId, localDate, note } = parsed.data
  const db = getDb()

  const table = kind === "SKILL" ? skills : goals
  const rows = await db.select({ id: table.id }).from(table).where(eq(table.id, refId)).limit(1)
  if (!rows.length) return { ok: false, message: `${kind.toLowerCase()} not found` }

  const existing = await db
    .select({ id: progressTicks.id })
    .from(progressTicks)
    .where(
      and(
        eq(progressTicks.localDate, localDate),
        eq(progressTicks.kind, kind),
        eq(progressTicks.refId, refId),
      ),
    )
    .limit(1)

  if (existing[0]) {
    await db.delete(progressTicks).where(eq(progressTicks.id, existing[0].id))
    refreshProgress()
    return { ok: true, active: false, message: "Tick removed" }
  }

  await db.insert(progressTicks).values({ kind, refId, localDate, note: note ?? null })
  refreshProgress()
  return { ok: true, active: true, message: "Tick logged · +10 XP" }
}

export async function clearDayAction(localDate: string): Promise<ActionResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) return { ok: false, message: "Invalid date" }
  await getDb().delete(progressTicks).where(eq(progressTicks.localDate, localDate))
  refreshProgress()
  return { ok: true, message: "Day cleared" }
}
