import { env } from "@/lib/env"

export function haveGroq(): boolean {
  return Boolean(env.GROQ_API_KEY)
}
