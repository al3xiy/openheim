"use server"

import { revalidatePath } from "next/cache"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { getDb } from "@/db"
import { sourceFeeds, topics, watchEntities } from "@/db/schema"
import type { ActionResult } from "./run"

function refreshDesk() {
  revalidatePath("/sources")
  revalidatePath("/")
}

const topicCreateSchema = z.object({
  name: z.string().min(2).max(120),
  weight: z.number().int().min(1).max(5),
  queries: z.array(z.string().min(2)).max(8),
})

export async function addTopicAction(input: z.input<typeof topicCreateSchema>): Promise<ActionResult> {
  const parsed = topicCreateSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid topic" }
  try {
    await getDb().insert(topics).values({ ...parsed.data, enabled: true })
  } catch {
    return { ok: false, message: "That topic already exists" }
  }
  refreshDesk()
  return { ok: true, message: "Topic added" }
}

const topicUpdateSchema = z.object({
  id: z.string().min(1),
  weight: z.number().int().min(1).max(5).optional(),
  enabled: z.boolean().optional(),
  queries: z.array(z.string().min(2)).max(8).optional(),
})

export async function updateTopicAction(input: z.input<typeof topicUpdateSchema>): Promise<ActionResult> {
  const parsed = topicUpdateSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Invalid topic" }
  const { id, ...patch } = parsed.data
  await getDb().update(topics).set(patch).where(eq(topics.id, id))
  refreshDesk()
  return { ok: true, message: "Topic updated" }
}

export async function deleteTopicAction(id: string): Promise<ActionResult> {
  await getDb().delete(topics).where(eq(topics.id, id))
  refreshDesk()
  return { ok: true, message: "Topic removed" }
}

const entityCreateSchema = z.object({
  name: z.string().min(2).max(120),
  kind: z.enum(["COMPANY", "PERSON", "PROJECT", "PUBLICATION"]),
  aliases: z.array(z.string().min(1)).max(10),
  x: z.string().max(60).optional(),
  github: z.string().max(120).optional(),
  youtube: z.string().max(60).optional(),
  site: z.string().max(120).optional(),
  weight: z.number().int().min(1).max(5),
})

export async function addEntityAction(input: z.input<typeof entityCreateSchema>): Promise<ActionResult> {
  const parsed = entityCreateSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message || "Invalid entity" }
  const { x, github, youtube, site, ...rest } = parsed.data
  try {
    await getDb().insert(watchEntities).values({
      ...rest,
      handles: { x, github, youtube, site },
      enabled: true,
    })
  } catch {
    return { ok: false, message: "That entity already exists" }
  }
  refreshDesk()
  return { ok: true, message: "Entity added" }
}

export async function updateEntityAction(input: {
  id: string
  enabled?: boolean
  weight?: number
}): Promise<ActionResult> {
  await getDb().update(watchEntities).set(input).where(eq(watchEntities.id, input.id))
  refreshDesk()
  return { ok: true, message: "Entity updated" }
}

export async function deleteEntityAction(id: string): Promise<ActionResult> {
  await getDb().delete(watchEntities).where(eq(watchEntities.id, id))
  refreshDesk()
  return { ok: true, message: "Entity removed" }
}

const feedCreateSchema = z.object({
  name: z.string().min(2).max(120),
  kind: z.enum(["RSS", "YOUTUBE", "REDDIT", "HN", "GITHUB", "HF", "ARXIV"]),
  url: z.string().max(400).optional(),
})

export async function addFeedAction(input: z.input<typeof feedCreateSchema>): Promise<ActionResult> {
  const parsed = feedCreateSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Invalid feed" }
  await getDb().insert(sourceFeeds).values({
    name: parsed.data.name,
    kind: parsed.data.kind,
    url: parsed.data.url || null,
    config: {},
    enabled: true,
  })
  refreshDesk()
  return { ok: true, message: "Feed added" }
}

export async function updateFeedAction(input: {
  id: string
  enabled?: boolean
  url?: string
}): Promise<ActionResult> {
  await getDb().update(sourceFeeds).set(input).where(eq(sourceFeeds.id, input.id))
  refreshDesk()
  return { ok: true, message: "Feed updated" }
}

export async function deleteFeedAction(id: string): Promise<ActionResult> {
  await getDb().delete(sourceFeeds).where(eq(sourceFeeds.id, id))
  refreshDesk()
  return { ok: true, message: "Feed removed" }
}
