import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_TO: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.string().optional(),
  APP_PASSCODE: z.string().optional(),
  SERPER_API_KEY: z.string().optional(),
  TAVILY_API_KEY: z.string().optional(),
  EXA_API_KEY: z.string().optional(),
  GITHUB_TOKEN: z.string().optional(),
})

export type Env = z.infer<typeof envSchema>

function readEnv(): Env {
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) return envSchema.parse({})
  return parsed.data
}

export const env = readEnv()

export function appUrl(): string {
  return (env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "")
}

export function requireEnv<K extends keyof Env>(key: K, label?: string): NonNullable<Env[K]> {
  const value = env[key]
  if (!value) {
    throw new Error(
      `Missing required environment variable ${key}${label ? ` (${label})` : ""}. Add it to .env and restart.`,
    )
  }
  return value as NonNullable<Env[K]>
}

export const providerStatus = {
  database: Boolean(env.DATABASE_URL),
  groq: Boolean(env.GROQ_API_KEY),
  resend: Boolean(env.RESEND_API_KEY),
  email: Boolean(env.EMAIL_TO && env.RESEND_API_KEY),
  cron: Boolean(env.CRON_SECRET),
  passcode: Boolean(env.APP_PASSCODE),
  serper: Boolean(env.SERPER_API_KEY),
  tavily: Boolean(env.TAVILY_API_KEY),
  exa: Boolean(env.EXA_API_KEY),
  github: Boolean(env.GITHUB_TOKEN),
} as const

export type ProviderName = keyof typeof providerStatus
