import Groq from "groq-sdk"
import { env } from "@/lib/env"
import { acquireTokens, estimateTokens } from "./limiter"
import { buildChain, disableModel, KNOWN_LIMITS, type ModelChain } from "./registry"
import { jsonErrorMessage } from "./json"
import { recordUsage, requestsToday } from "./usage"
import { coolDownModel, isModelCoolingDown } from "./cooldown"

export type AgentMessage = {
  role: "user" | "assistant" | "tool"
  content?: string | null
  tool_calls?: {
    id: string
    type: "function"
    function: { name: string; arguments: string }
  }[]
  tool_call_id?: string
  name?: string
}

export type AgentToolDef = {
  type: "function"
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

export type AgentToolCall = {
  id: string
  name: string
  args: Record<string, unknown>
}

export type AgentToolEvent = {
  kind: string
  level: "INFO" | "SUCCESS" | "EMPTY" | "WARN" | "FAIL"
  message: string
  meta?: Record<string, unknown>
}

export type ToolChatResult = {
  content: string
  toolCalls: AgentToolCall[]
  model: string
}

function groqClient(): Groq {
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set")
  return new Groq({ apiKey: env.GROQ_API_KEY, timeout: 60_000, maxRetries: 0 })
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

async function emit(
  onEvent: ((event: AgentToolEvent) => void | Promise<void>) | undefined,
  event: AgentToolEvent,
) {
  try {
    await onEvent?.(event)
  } catch {
    // Event emission is best effort.
  }
}

/**
 * Tool-calling chat completion for the research agent. Mirrors chatJSON's
 * model-chain fallback, token pacing and usage accounting, but returns native
 * tool calls instead of forcing a JSON response.
 */
export async function chatWithTools(opts: {
  role: "fast" | "smart"
  chain: ModelChain
  system: string
  messages: AgentMessage[]
  tools: AgentToolDef[]
  maxTokens?: number
  temperature?: number
  onEvent?: (event: AgentToolEvent) => void | Promise<void>
  modelOverride?: string
}): Promise<ToolChatResult | null> {
  if (!env.GROQ_API_KEY) return null
  const chain = opts.modelOverride ? [opts.modelOverride] : buildChain(opts.chain, opts.role)
  if (chain.length === 0) return null
  const maxTokens = opts.maxTokens ?? 2200

  for (const model of chain) {
    if (isModelCoolingDown(model)) continue
    try {
      const limit = KNOWN_LIMITS[model]
      if (limit && chain.length > 1 && (await requestsToday(model)) >= limit.requestsPerDay * 0.85) {
        await emit(opts.onEvent, {
          kind: "MODEL_FALLBACK",
          level: "WARN",
          message: `${model} · near daily request cap, using the next model`,
          meta: { model },
        })
        continue
      }
      const messages = [
        { role: "system" as const, content: opts.system },
        ...opts.messages.map((message) => ({
          role: message.role,
          content: message.content ?? "",
          ...(message.tool_calls ? { tool_calls: message.tool_calls } : {}),
          ...(message.tool_call_id ? { tool_call_id: message.tool_call_id } : {}),
          ...(message.name ? { name: message.name } : {}),
        })),
      ]
      const promptText = JSON.stringify(messages)
      const waited = await acquireTokens(model, estimateTokens(promptText, Math.min(maxTokens, 4000)))
      if (waited > 1500) {
        await emit(opts.onEvent, {
          kind: "RATE_LIMITED",
          level: "WARN",
          message: `${model} · waited ${Math.round(waited / 1000)}s for token budget`,
          meta: { model, waitedMs: waited },
        })
      }
      const client = groqClient()
      const call = () =>
        client.chat.completions.create(
          {
            model,
            messages: messages as never,
            tools: opts.tools as never,
            tool_choice: "auto",
            temperature: opts.temperature ?? 0.2,
            max_completion_tokens: maxTokens,
            reasoning_effort: model.includes("gpt-oss") ? "low" : undefined,
          } as never,
          { signal: AbortSignal.timeout(60_000) },
        )
      let response
      try {
        response = await call()
      } catch (error) {
        const retryHeader = retryAfterSeconds(error)
        const status = (error as { status?: number } | null)?.status
        if (retryHeader !== null || status === 429) {
          const retry = retryHeader ?? 60
          coolDownModel(model, retry * 1000)
          await recordUsage({ model, requests: 1, rateLimited: 1 })
          await emit(opts.onEvent, {
            kind: "RATE_LIMITED",
            level: "WARN",
            message: `${model} · rate limited, cooling down ${retry}s`,
            meta: { model, seconds: retry },
          })
          continue
        } else if (isModelGone(error)) {
          disableModel(model)
          await recordUsage({ model, requests: 1, failures: 1 })
          await emit(opts.onEvent, {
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
      const promptTokens =
        (response as { usage?: { prompt_tokens?: number } }).usage?.prompt_tokens ??
        Math.ceil(promptText.length / 4)
      const completionTokens =
        (response as { usage?: { completion_tokens?: number } }).usage?.completion_tokens ?? 0
      await recordUsage({
        model,
        requests: 1,
        tokensIn: promptTokens,
        tokensOut: completionTokens,
      })
      const message = response.choices[0]?.message as
        | {
            content?: string | null
            tool_calls?: {
              id?: string
              function?: { name?: string; arguments?: string }
            }[]
          }
        | undefined
      const rawToolCalls = message?.tool_calls ?? []
      const toolCalls: AgentToolCall[] = []
      for (const callEntry of rawToolCalls) {
        const name = callEntry.function?.name
        if (!name) continue
        let args: Record<string, unknown> = {}
        try {
          const parsed = JSON.parse(callEntry.function?.arguments || "{}")
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            args = parsed as Record<string, unknown>
          }
        } catch {
          args = {}
        }
        toolCalls.push({ id: callEntry.id ?? `call_${toolCalls.length}`, name, args })
      }
      const content = (message?.content ?? "").trim()
      await emit(opts.onEvent, {
        kind: "LLM_CALL",
        level: "SUCCESS",
        message: `${model} · ${promptTokens} in / ${completionTokens} out · ${toolCalls.length} tool call(s)`,
        meta: { model, tokensIn: promptTokens, tokensOut: completionTokens, toolCalls: toolCalls.length },
      })
      return { content, toolCalls, model }
    } catch (error) {
      await recordUsage({ model, requests: 1, failures: 1 })
      await emit(opts.onEvent, {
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
