/**
 * Token-bucket limiter per model. Groq's free tier is ~8k tokens/minute per
 * model, so we pace calls and wait instead of hammering.
 */
type Bucket = {
  tokens: number
  resetAt: number
  waiting?: Promise<void>
}

const TOKENS_PER_MINUTE = Number(process.env.GROQ_TOKENS_PER_MINUTE || 8000)
const WINDOW_MS = 60_000

const buckets = new Map<string, Bucket>()

function bucketFor(model: string): Bucket {
  const existing = buckets.get(model)
  if (existing && existing.resetAt > Date.now()) return existing
  const fresh: Bucket = { tokens: TOKENS_PER_MINUTE, resetAt: Date.now() + WINDOW_MS }
  buckets.set(model, fresh)
  return fresh
}

export function estimateTokens(prompt: string, maxTokens: number): number {
  return Math.ceil(prompt.length / 4) + maxTokens
}

/**
 * Wait until the model has enough budget, then consume it.
 * Returns the number of milliseconds waited.
 */
export async function acquireTokens(model: string, tokens: number, signal?: AbortSignal): Promise<number> {
  let waited = 0
  const wanted = Math.min(tokens, TOKENS_PER_MINUTE)
  for (;;) {
    if (signal?.aborted) throw new Error("aborted")
    const now = Date.now()
    const bucket = bucketFor(model)
    if (bucket.resetAt <= now) {
      bucket.tokens = TOKENS_PER_MINUTE
      bucket.resetAt = now + WINDOW_MS
    }
    if (bucket.tokens >= wanted) {
      bucket.tokens -= wanted
      return waited
    }
    const sleep = Math.min(bucket.resetAt - now + 50, WINDOW_MS)
    await new Promise((resolve) => setTimeout(resolve, sleep))
    waited += sleep
  }
}

export function currentBudget(model: string): number {
  const bucket = bucketFor(model)
  if (bucket.resetAt <= Date.now()) return TOKENS_PER_MINUTE
  return bucket.tokens
}
