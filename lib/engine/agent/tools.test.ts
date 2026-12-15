import { describe, expect, it } from "vitest"
import { AGENT_TOOLS, TOOL_SCHEMAS } from "./tools"

describe("agent tool schemas", () => {
  it("exposes every required tool", () => {
    const names = new Set(AGENT_TOOLS.map((tool) => tool.function.name))
    for (const name of [
      "search_web",
      "fetch_url",
      "read_article",
      "read_feed",
      "hn_search",
      "github_releases",
      "hf_trending",
      "arxiv_search",
      "recall",
      "coverage_status",
      "save_candidate",
      "finish_research",
    ]) {
      expect(names.has(name)).toBe(true)
    }
  })

  it("validates arguments with Zod", () => {
    expect(TOOL_SCHEMAS.search_web.safeParse({ query: "LLM agents" }).success).toBe(true)
    expect(TOOL_SCHEMAS.search_web.safeParse({ query: "" }).success).toBe(false)
    expect(TOOL_SCHEMAS.fetch_url.safeParse({ url: "https://example.com/a" }).success).toBe(true)
    expect(TOOL_SCHEMAS.fetch_url.safeParse({ url: "not-a-url" }).success).toBe(false)
    expect(
      TOOL_SCHEMAS.save_candidate.safeParse({
        url: "https://example.com/a",
        topic: "AI model releases",
        reason: "new model",
      }).success,
    ).toBe(true)
    expect(TOOL_SCHEMAS.finish_research.safeParse({ reason: "targets met" }).success).toBe(true)
    expect(TOOL_SCHEMAS.finish_research.safeParse({}).success).toBe(false)
  })

  it("generates JSON schema parameters for Groq tool calling", () => {
    for (const tool of AGENT_TOOLS) {
      expect(tool.function.parameters).toMatchObject({ type: "object" })
    }
  })
})
