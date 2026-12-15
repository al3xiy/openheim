import Groq from "groq-sdk"
import type { z } from "zod"
import { env } from "@/lib/env"
import { acquireTokens, estimateTokens } from "./limiter"
import { buildChain, disableModel, KNOWN_LIMITS, type ModelChain } from "./registry"
import { extractJson, jsonErrorMessage } from "./json"
import { recordUsage, requestsToday } from "./usage"
import { coolDownModel, isModelCoolingDown } from "./cooldown"

export type LlmEvent = {
  kind: "LLM_CALL" | "RATE_LIMITED" | "MODEL_FALLBACK" | "MODEL_DISABLED" | "VALIDATION_REPAIR"
  level: "INFO" | "SUCCESS" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}

type ChatOptions<T> = {
  role: "fast" | "smart"
  chain: ModelChain
  system: string
  user: string
  schema: z.ZodType<T>
  maxTokens?: number
  temperature?: number
  onEvent?: (event: LlmEvent) => void | Promise<void>
  modelOverride?: string
}

type CallResult = {
  content: string
  tokensIn: number
  tokensOut: number
}

async function emit(opts: ChatOptions<unknown>, event: LlmEvent) {
  try {
    await opts.onEvent?.(event)
  } catch {
    // Event emission is best-effort; never mask the LLM result.
  }
}

function groqClient(): Groq {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set")
  return new Groq({ apiKey: env.GROQ_API_KEY, timeout: 45_000, maxRetries: 0 })
}

function retryAfterSeconds(error: unknown): number | null {
  if (error && typeof error === "object" && "headers" in error) {
    const headers = (error as { headers?: Headers }).headers
    const value = headers?.get("retry-after")
    if (value) {
      const seconds = Number(value)
      if (Number.isFinite(seconds)) return seconds
    }
  }
  return null
}

function isModelGone(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const status = (error as { status?: number }).status
  if (status === 404) return true
  if (status !== 400) return false
  const message = error instanceof Error ? error.message.toLowerCase() : ""
  return (
    message.includes("model_not_found") ||
    message.includes("decommission") ||
    message.includes("does not exist") ||
    message.includes("not found")
  )
}

async function callModel(
  model: string,
  opts: ChatOptions<unknown>,
  messages: { role: "system" | "user" | "assistant"; content: string }[],
): Promise<CallResult> {
  const promptText = messages.map((m) => m.content).join("\n")
  const maxTokens = opts.maxTokens ?? 2400
  const waited = await acquireTokens(model, estimateTokens(promptText, Math.min(maxTokens, 4000)))
  if (waited > 1500) {
    await emit(opts, {
      kind: "RATE_LIMITED",
      level: "WARN",
      message: `${model} · waited ${Math.round(waited / 1000)}s for token budget`,
      meta: { model, waitedMs: waited },
    })
  }
  const client = groqClient()
  const response = await client.chat.completions.create(
    {
      model,
      messages,
      temperature: opts.temperature ?? 0.3,
      max_completion_tokens: maxTokens,
      reasoning_effort: model.includes("gpt-oss") ? "low" : undefined,
      response_format: { type: "json_object" },
    },
    { signal: AbortSignal.timeout(45_000) },
  )
  const content = response.choices[0]?.message?.content ?? ""
  const tokensIn = response.usage?.prompt_tokens ?? Math.ceil(promptText.length / 4)
  const tokensOut = response.usage?.completion_tokens ?? Math.ceil(content.length / 4)
  return { content, tokensIn, tokensOut }
}

/**
 * Ask a Groq model for strictly-valid JSON. Falls back through the model chain
 * on rate limits, decommissioned models and validation failures.
 */
export async function chatJSON<T>(
  opts: ChatOptions<T>,
): Promise<{ data: T; model: string } | null> {
  if (!env.GROQ_API_KEY) return null
  const chain = opts.modelOverride
    ? [opts.modelOverride]
    : buildChain(opts.chain, opts.role)
  if (chain.length === 0) return null

  for (const model of chain) {
    if (isModelCoolingDown(model)) continue
    try {
      const limit = KNOWN_LIMITS[model]
      if (limit && chain.length > 1 && (await requestsToday(model)) >= limit.requestsPerDay * 0.85) {
        await emit(opts, {
          kind: "MODEL_FALLBACK",
          level: "WARN",
          message: `${model} · near daily request cap, using the next model`,
          meta: { model },
        })
        continue
      }
      const messages: { role: "system" | "user"; content: string }[] = [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ]
      let result: CallResult
      try {
        result = await callModel(model, opts, messages)
      } catch (error) {
        const retryHeader = retryAfterSeconds(error)
        const status = (error as { status?: number } | null)?.status
        if (retryHeader !== null || status === 429) {
          const seconds = retryHeader ?? 60
          coolDownModel(model, seconds * 1000)
          await recordUsage({ model, requests: 1, rateLimited: 1 })
          await emit(opts, {
            kind: "RATE_LIMITED",
            level: "WARN",
            message: `${model} · rate limited, cooling down ${seconds}s`,
            meta: { model, seconds },
          })
          continue
        } else if (isModelGone(error)) {
          disableModel(model)
          await recordUsage({ model, requests: 1, failures: 1 })
          await emit(opts, {
            kind: "MODEL_DISABLED",
            level: "WARN",
            message: `${model} · model unavailable, disabled`,
            meta: { model },
          })
          continue
        } else {
          throw error
        }
      }

      await recordUsage({
        model,
        requests: 1,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
      })

      let parsed = opts.schema.safeParse(extractJson(result.content))
      if (!parsed.success) {
        await emit(opts, {
          kind: "VALIDATION_REPAIR",
          level: "WARN",
          message: `${model} · invalid JSON, asking for a repair`,
          meta: { model, issue: parsed.error.issues[0]?.message },
        })
        const repair = await callModel(model, opts, [
          ...messages,
          { role: "assistant", content: result.content },
          {
            role: "user",
            content: `Your response was not valid JSON for the required schema. Error: ${JSON.stringify(
              parsed.error.issues.slice(0, 3),
            )}. Return ONLY valid JSON matching the schema. No markdown.`,
          },
        ])
        await recordUsage({
          model,
          requests: 1,
          tokensIn: repair.tokensIn,
          tokensOut: repair.tokensOut,
        })
        parsed = opts.schema.safeParse(extractJson(repair.content))
      }

      if (!parsed.success) {
        await emit(opts, {
          kind: "MODEL_FALLBACK",
          level: "WARN",
          message: `${model} · still invalid, trying next model`,
          meta: { model, issue: jsonErrorMessage(parsed.error) },
        })
        continue
      }

      await emit(opts, {
        kind: "LLM_CALL",
        level: "SUCCESS",
        message: `${model} · ${result.tokensIn} in / ${result.tokensOut} out`,
        meta: { model, tokensIn: result.tokensIn, tokensOut: result.tokensOut },
      })
      return { data: parsed.data, model }
    } catch (error) {
      await recordUsage({ model, requests: 1, failures: 1 })
      await emit(opts, {
        kind: "MODEL_FALLBACK",
        level: "WARN",
        message: `${model} · ${jsonErrorMessage(error).slice(0, 140)}`,
        meta: { model },
      })
      continue
    }
  }
  return null
}

export async function listLiveModels(): Promise<{ id: string }[]> {
  const client = groqClient()
  const list = await client.models.list()
  return list.data.map((model) => ({ id: model.id }))
}

export async function testModel(model: string): Promise<boolean> {
  const client = groqClient()
  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: "Reply with JSON only." },
      { role: "user", content: 'Return exactly {"ok":true,"echo":"openheim"}.' },
    ],
    temperature: 0,
    max_tokens: 40,
    response_format: { type: "json_object" },
  })
  const content = response.choices[0]?.message?.content ?? ""
  const parsed = extractJson(content) as { ok?: boolean } | null
  return parsed?.ok === true
}
