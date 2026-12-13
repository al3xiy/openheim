"use server"

import { revalidatePath } from "next/cache"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { achievements, dailyLogs, goals, skillRatings, skills } from "@/db/schema"
import { localDateString } from "@/lib/time"
import type { ActionResult } from "./run"

function refreshGrowth() {
  for (const path of ["/", "/growth", "/growth/goals", "/growth/skills", "/growth/log"]) {
    revalidatePath(path)
  }
}

const goalSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(3).max(300),
  kind: z.enum(["SHORT", "LONG"]),
  metricLabel: z.string().max(120).optional(),
  target: z.number().min(0).max(1_000_000).optional(),
  current: z.number().min(0).max(1_000_000).optional(),
  targetDate: z.string().optional(),
  done: z.boolean().optional(),
})

export async function saveGoalAction(input: z.input<typeof goalSchema>): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid goal" }
  const db = getDb()
  const targetDate = parsed.data.targetDate ? new Date(parsed.data.targetDate) : null
  if (parsed.data.id) {
    const rows = await db.select().from(goals).where(eq(goals.id, parsed.data.id)).limit(1)
    const existing = rows[0]
    if (!existing) return { ok: false, message: "Goal not found" }
    const progressHistory =
      parsed.data.current !== undefined && parsed.data.current !== existing.current
        ? [...existing.progressHistory, { at: new Date().toISOString(), current: parsed.data.current }]
        : existing.progressHistory
    await db
      .update(goals)
      .set({
        title: parsed.data.title,
        kind: parsed.data.kind,
        metricLabel: parsed.data.metricLabel ?? existing.metricLabel,
        target: parsed.data.target ?? existing.target,
        current: parsed.data.current ?? existing.current,
        targetDate: targetDate ?? existing.targetDate,
        done: parsed.data.done ?? existing.done,
        progressHistory,
      })
      .where(eq(goals.id, parsed.data.id))
  } else {
    await db.insert(goals).values({
      title: parsed.data.title,
      kind: parsed.data.kind,
      metricLabel: parsed.data.metricLabel ?? null,
      target: parsed.data.target ?? null,
      current: parsed.data.current ?? 0,
      targetDate,
      done: false,
      progressHistory: [{ at: new Date().toISOString(), current: parsed.data.current ?? 0 }],
    })
  }
  refreshGrowth()
  return { ok: true, message: "Goal saved" }
}

export async function updateGoalProgressAction(input: {
  id: string
  current: number
}): Promise<ActionResult> {
  const db = getDb()
  const rows = await db.select().from(goals).where(eq(goals.id, input.id)).limit(1)
  const goal = rows[0]
  if (!goal) return { ok: false, message: "Goal not found" }
  const history = [...goal.progressHistory, { at: new Date().toISOString(), current: input.current }]
  const done = goal.target != null ? input.current >= goal.target : goal.done
  await db
    .update(goals)
    .set({ current: input.current, progressHistory: history.slice(-120), done })
    .where(eq(goals.id, input.id))
  refreshGrowth()
  return { ok: true, message: "Progress recorded" }
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  await getDb().delete(goals).where(eq(goals.id, id))
  refreshGrowth()
  return { ok: true, message: "Goal removed" }
}

export async function rateSkillAction(input: {
  skillId: string
  level: number
  note?: string
}): Promise<ActionResult> {
  const level = Math.max(0, Math.min(5, Math.round(input.level)))
  await getDb().insert(skillRatings).values({
    skillId: input.skillId,
    level,
    note: input.note?.slice(0, 500) ?? null,
  })
  refreshGrowth()
  return { ok: true, message: `Rated ${level}/5` }
}

export async function addSkillAction(input: { name: string; group: string }): Promise<ActionResult> {
  if (!input.name.trim() || !input.group.trim()) return { ok: false, message: "Name and group required" }
  try {
    await getDb().insert(skills).values({ name: input.name.trim(), group: input.group.trim() })
  } catch {
    return { ok: false, message: "That skill already exists" }
  }
  refreshGrowth()
  return { ok: true, message: "Skill added" }
}

const achievementSchema = z.object({
  title: z.string().min(2).max(300),
  detail: z.string().max(1000).optional(),
  category: z.enum(["SHIPPED", "LEARNED", "PUBLISHED", "INTERVIEW", "REVENUE", "OTHER"]),
  points: z.number().int().min(1).max(20).optional(),
})

export async function addAchievementAction(
  input: z.input<typeof achievementSchema>,
): Promise<ActionResult> {
  const parsed = achievementSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Invalid achievement" }
  await getDb().insert(achievements).values({
    title: parsed.data.title,
    detail: parsed.data.detail ?? null,
    category: parsed.data.category,
    points: parsed.data.points ?? 1,
  })
  refreshGrowth()
  return { ok: true, message: "Achievement logged" }
}

export async function saveDailyLogAction(input: {
  hoursLearned: number
  hoursBuilt: number
  shipped: boolean
  note?: string
}): Promise<ActionResult> {
  const localDate = localDateString(new Date())
  await getDb()
    .insert(dailyLogs)
    .values({
      localDate,
      hoursLearned: Math.max(0, Math.min(24, input.hoursLearned)),
      hoursBuilt: Math.max(0, Math.min(24, input.hoursBuilt)),
      shipped: input.shipped,
      note: input.note?.slice(0, 1000) ?? null,
    })
    .onConflictDoUpdate({
      target: dailyLogs.localDate,
      set: {
        hoursLearned: Math.max(0, Math.min(24, input.hoursLearned)),
        hoursBuilt: Math.max(0, Math.min(24, input.hoursBuilt)),
        shipped: input.shipped,
        note: input.note?.slice(0, 1000) ?? null,
      },
    })
  refreshGrowth()
  return { ok: true, message: "Daily log saved" }
}
