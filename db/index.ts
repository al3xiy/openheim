import { neon } from "@neondatabase/serverless"
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http"
import { env } from "../lib/env"
import * as schema from "./schema"

let cached: NeonHttpDatabase<typeof schema> | null = null

export function getDb(): NeonHttpDatabase<typeof schema> {
  if (cached) return cached
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add it to .env and restart.")
  }
  cached = drizzle(neon(env.DATABASE_URL), { schema })
  return cached
}

export function hasDatabase(): boolean {
  return Boolean(env.DATABASE_URL)
}

export { schema }
