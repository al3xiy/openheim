import { desc, eq } from "drizzle-orm"
import { getDb, hasDatabase } from "@/db"
import { settings, sourceFeeds, topics, watchEntities, type Settings } from "@/db/schema"
import { DEFAULT_MODEL_CHAIN, DEFAULT_PROFILE } from "./settings-types"

export function fallbackSettings(): Settings {
  return {
    id: 1,
    active: false,
    runOnActivate: true,
    timezone: "Africa/Nairobi",
    deliveryTimes: ["07:00"],
    leadMinutes: 25,
    holdUntilDeliveryTime: true,
    recipientEmail: null,
    senderLabel: "Openheim",
    theme: "butter",
    profileContext: DEFAULT_PROFILE,
    modelChain: DEFAULT_MODEL_CHAIN,
    dailySearchBudget: 60,
    maxArticlesPerReport: 30,
    maxTestRunsPerDay: 10,
    passcodeHash: null,
    passcodeSalt: null,
    passcodeRecoveryHash: null,
    passcodeUpdatedAt: null,
    updatedAt: new Date(),
  }
}

export async function getSettings(): Promise<Settings> {
  if (!hasDatabase()) return fallbackSettings()
  try {
    const db = getDb()
    const rows = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
    if (rows[0]) return rows[0]
    await db.insert(settings).values(fallbackSettings()).onConflictDoNothing()
    const retry = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
    return retry[0] ?? fallbackSettings()
  } catch {
    return fallbackSettings()
  }
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const db = getDb()
  await db.update(settings).set(patch).where(eq(settings.id, 1))
}

export async function getDeskData() {
  const db = getDb()
  const [topicRows, entityRows, feedRows] = await Promise.all([
    db.select().from(topics).where(eq(topics.enabled, true)),
    db.select().from(watchEntities).where(eq(watchEntities.enabled, true)),
    db.select().from(sourceFeeds).where(eq(sourceFeeds.enabled, true)).orderBy(sourceFeeds.name),
  ])
  return {
    topics: topicRows.sort((a, b) => b.weight - a.weight),
    entities: entityRows.sort((a, b) => b.weight - a.weight),
    feeds: feedRows,
  }
}

export async function getAllSettingsData() {
  const db = getDb()
  return {
    settings: await getSettings(),
    topics: await db.select().from(topics).orderBy(desc(topics.weight)),
    entities: await db.select().from(watchEntities).orderBy(desc(watchEntities.weight)),
    feeds: await db.select().from(sourceFeeds).orderBy(sourceFeeds.name),
  }
}
