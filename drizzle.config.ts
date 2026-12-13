import "dotenv/config"
import { defineConfig } from "drizzle-kit"

/**
 * Drizzle migrations should run over the direct (unpooled) Neon connection.
 * Prefer DIRECT_URL; if it is missing, derive it from the pooled URL by
 * stripping the "-pooler" host suffix.
 */
function migrationUrl(): string {
  if (process.env.DIRECT_URL) return process.env.DIRECT_URL
  const pooled = process.env.DATABASE_URL ?? ""
  try {
    const url = new URL(pooled)
    url.hostname = url.hostname.replace("-pooler", "")
    return url.toString()
  } catch {
    return pooled
  }
}

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: migrationUrl(),
  },
  strict: true,
  verbose: true,
})
