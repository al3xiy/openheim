import Groq from "groq-sdk"
import { env } from "@/lib/env"

export type ModelChain = { fast: string[]; smart: string[]; fallback: string[] }

export const KNOWN_LIMITS: Record<string, { requestsPerDay: number; tokensPerMinute: number }> = {
  "openai/gpt-oss-120b": { requestsPerDay: 1000, tokensPerMinute: 8000 },
  "openai/gpt-oss-20b": { requestsPerDay: 1000, tokensPerMinute: 8000 },
}

export const NON_CHAT_PATTERNS = [
  "whisper",
  "tts",
  "guard",
  "embed",
  "distil-whisper",
  "playai",
  "prompt-guard",
  "orpheus",
  "safeguard",
]

export function isChatModel(id: string): boolean {
  const lower = id.toLowerCase()
  return !NON_CHAT_PATTERNS.some((pattern) => lower.includes(pattern))
}

const disabled = new Set<string>()
let liveModels: string[] | null = null

export function isDisabled(model: string): boolean {
  return disabled.has(model)
}

export function disableModel(model: string): void {
  disabled.add(model)
}

export function enableModel(model: string): void {
  disabled.delete(model)
}

export function disabledModels(): string[] {
  return [...disabled]
}

export function cachedModels(): string[] | null {
  return liveModels
}

function client(): Groq {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set")
  return new Groq({ apiKey: env.GROQ_API_KEY })
}

export async function refreshModels(): Promise<string[]> {
  const list = await client().models.list()
  liveModels = list.data.map((m) => m.id).filter(isChatModel).sort()
  return liveModels
}

export function buildChain(chain: ModelChain, role: "fast" | "smart"): string[] {
  const primary = role === "fast" ? chain.fast : chain.smart
  const secondary = role === "fast" ? chain.smart : chain.fast
  const ordered = [...primary, ...secondary, ...chain.fallback]
  return [...new Set(ordered)].filter((id) => id && !isDisabled(id))
}

export function missingFromLive(chain: ModelChain): string[] {
  if (!liveModels) return []
  const all = new Set([...chain.fast, ...chain.smart, ...chain.fallback])
  return [...all].filter((id) => !liveModels!.includes(id))
}
