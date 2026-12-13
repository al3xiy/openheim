import { afterEach, describe, expect, it, vi } from "vitest"
import type { SourceContext } from "./helpers"
import { collectArxiv } from "./arxiv"
import { collectGitHub } from "./github"
import { collectHackerNews } from "./hn"
import { collectHuggingFace } from "./huggingface"

function context(overrides: Partial<SourceContext> = {}): SourceContext {
  return {
    emit: vi.fn(),
    topics: [],
    entities: [],
    ...overrides,
  }
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  })
}

function text(body: string, contentType = "text/xml"): Response {
  return new Response(body, { status: 200, headers: { "content-type": contentType } })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("Hacker News adapter", () => {
  it("keeps high-signal stories and dedupes across queries", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          hits: [
            {
              objectID: "1",
              title: "A high-signal AI story",
              url: "https://example.com/story",
              points: 120,
              num_comments: 20,
              created_at: "2026-12-13T10:00:00Z",
              author: "alex",
            },
            {
              objectID: "2",
              title: "Too quiet",
              url: "https://example.com/quiet",
              points: 4,
              num_comments: 0,
              created_at: "2026-12-13T10:00:00Z",
              author: "alex",
            },
          ],
        }),
      ),
    )

    const results = await collectHackerNews(context(), null)
    expect(results).toHaveLength(1)
    expect(results[0]?.title).toBe("A high-signal AI story")
    expect(results[0]?.engagement).toMatchObject({ points: 120, comments: 20 })
  })
})

describe("GitHub adapter", () => {
  it("collects watched releases and new repos", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes("/releases")) {
          return json([
            {
              html_url: "https://github.com/vllm-project/vllm/releases/tag/v1",
              tag_name: "v1",
              name: "v1.0.0",
              body: "## Faster inference",
              published_at: "2026-12-12T09:00:00Z",
              prerelease: false,
            },
          ])
        }
        return json({
          items: [
            {
              full_name: "acme/agent-kit",
              html_url: "https://github.com/acme/agent-kit",
              description: "An agent toolkit",
              stargazers_count: 450,
              pushed_at: "2026-12-13T08:00:00Z",
            },
          ],
        })
      }),
    )

    const results = await collectGitHub(
      context({ entities: [{ name: "vLLM", aliases: [], handles: { github: "vllm-project/vllm" } }] }),
      null,
    )
    expect(results).toHaveLength(2)
    expect(results.map((entry) => entry.url)).toContain(
      "https://github.com/vllm-project/vllm/releases/tag/v1",
    )
    expect(results.map((entry) => entry.url)).toContain("https://github.com/acme/agent-kit")
  })
})

describe("Hugging Face adapter", () => {
  it("drops models below the engagement floor", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json([
          {
            id: "acme/good-model",
            likes: 40,
            downloads: 2_000,
            pipeline_tag: "text-generation",
            createdAt: "2026-12-13T00:00:00Z",
          },
          {
            id: "acme/test-model",
            likes: 1,
            downloads: 3,
            pipeline_tag: "text-generation",
          },
        ]),
      ),
    )

    const results = await collectHuggingFace(context(), null)
    expect(results).toHaveLength(1)
    expect(results[0]?.url).toBe("https://huggingface.co/acme/good-model")
  })
})

describe("arXiv adapter", () => {
  it("parses entries and filters off-topic papers", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <id>http://arxiv.org/abs/2601.00001v1</id>
          <title>Efficient LLM inference on consumer GPUs</title>
          <summary>We study quantization and serving for language models.</summary>
          <published>2026-12-12T00:00:00Z</published>
        </entry>
        <entry>
          <id>http://arxiv.org/abs/2601.00002v1</id>
          <title>Graph colouring revisited</title>
          <summary>A pure combinatorics paper.</summary>
          <published>2026-12-12T00:00:00Z</published>
        </entry>
      </feed>`
    vi.stubGlobal("fetch", vi.fn(async () => text(xml)))

    const results = await collectArxiv(context(), null)
    expect(results).toHaveLength(1)
    expect(results[0]?.url).toBe("http://arxiv.org/abs/2601.00001v1")
  })
})
