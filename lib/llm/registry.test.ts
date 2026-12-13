import { afterEach, describe, expect, it } from "vitest"
import {
  buildChain,
  disableModel,
  enableModel,
  isChatModel,
  isDisabled,
  KNOWN_LIMITS,
} from "./registry"

const chain = {
  fast: ["openai/gpt-oss-20b"],
  smart: ["openai/gpt-oss-120b"],
  fallback: ["qwen/qwen3.8-27b"],
}

afterEach(() => {
  for (const model of [...chain.fast, ...chain.smart, ...chain.fallback]) enableModel(model)
})

describe("buildChain", () => {
  it("falls back across roles and dedupes", () => {
    expect(buildChain(chain, "fast")).toEqual([
      "openai/gpt-oss-20b",
      "openai/gpt-oss-120b",
      "qwen/qwen3.8-27b",
    ])
    expect(buildChain(chain, "smart")[0]).toBe("openai/gpt-oss-120b")
  })

  it("skips disabled models", () => {
    disableModel("openai/gpt-oss-20b")
    expect(isDisabled("openai/gpt-oss-20b")).toBe(true)
    expect(buildChain(chain, "fast")).not.toContain("openai/gpt-oss-20b")
  })
})

describe("isChatModel", () => {
  it("excludes non-chat models", () => {
    expect(isChatModel("openai/gpt-oss-120b")).toBe(true)
    expect(isChatModel("whisper-large-v3")).toBe(false)
    expect(isChatModel("meta-llama/llama-prompt-guard-2-22m")).toBe(false)
    expect(isChatModel("canopylabs/orpheus-v1-english")).toBe(false)
  })

  it("keeps conservative, editable daily limits", () => {
    expect(KNOWN_LIMITS["openai/gpt-oss-20b"].requestsPerDay).toBe(1000)
  })
})
