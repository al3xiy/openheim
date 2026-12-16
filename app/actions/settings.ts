"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { updateSettings } from "@/lib/settings"
import { isThemeId, themeById } from "@/lib/theme"
import type { ActionResult } from "./run"

const profileSchema = z.object({
  bio: z.string().min(10).max(2000),
  stack: z.array(z.string().min(1)).max(30),
  goals: z.array(z.string().min(1)).max(30),
  location: z.string().min(2).max(200),
})

export async function updateProfileAction(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid profile" }
  await updateSettings({ profileContext: parsed.data })
  revalidatePath("/settings")
  revalidatePath("/")
  return { ok: true, message: "Profile saved" }
}

const emailSchema = z.object({
  recipientEmail: z.string().email().or(z.literal("")),
  senderLabel: z.string().min(1).max(60),
})

export async function updateEmailAction(input: z.input<typeof emailSchema>): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid email" }
  await updateSettings({
    recipientEmail: parsed.data.recipientEmail || null,
    senderLabel: parsed.data.senderLabel,
  })
  revalidatePath("/settings")
  revalidatePath("/schedule")
  return { ok: true, message: "Email settings saved" }
}

const budgetsSchema = z.object({
  dailySearchBudget: z.number().int().min(0).max(200),
  maxArticlesPerReport: z.number().int().min(5).max(120),
  maxTestRunsPerDay: z.number().int().min(1).max(100),
})

export async function updateBudgetsAction(
  input: z.input<typeof budgetsSchema>,
): Promise<ActionResult> {
  const parsed = budgetsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid budgets" }
  await updateSettings(parsed.data)
  revalidatePath("/settings")
  return { ok: true, message: "Budgets saved" }
}

const chainSchema = z.object({
  fast: z.array(z.string().min(1)).min(1).max(6),
  smart: z.array(z.string().min(1)).min(1).max(6),
  fallback: z.array(z.string().min(1)).max(6),
})

export async function updateModelChainAction(
  input: z.input<typeof chainSchema>,
): Promise<ActionResult> {
  const parsed = chainSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid chain" }
  await updateSettings({ modelChain: parsed.data })
  revalidatePath("/models")
  return { ok: true, message: "Model chain saved" }
}

export async function updateTimezoneAction(timezone: string): Promise<ActionResult> {
  if (!timezone || timezone.length > 64) return { ok: false, message: "Invalid timezone" }
  await updateSettings({ timezone })
  revalidatePath("/settings")
  revalidatePath("/schedule")
  return { ok: true, message: "Timezone saved" }
}

export async function updateThemeAction(theme: string): Promise<ActionResult> {
  if (!isThemeId(theme)) return { ok: false, message: "Unknown theme" }
  await updateSettings({ theme })
  // Root layout renders data-theme from settings; revalidate it (and every
  // nested page) so <html> picks the new token set on the next render.
  // The Appearance form also flips the attribute optimistically, so the
  // click itself already repaints the whole app with no reload.
  revalidatePath("/", "layout")
  return { ok: true, message: `${themeById(theme).name} applied` }
}

export async function resetDataAction(): Promise<ActionResult> {
  return {
    ok: false,
    message: "Reset is disabled in v1. Drop and re-seed the database instead.",
  }
}
