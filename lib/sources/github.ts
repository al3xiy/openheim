import { env } from "@/lib/env"
import type { Candidate } from "@/lib/engine/types"
import { feedFailure, feedSuccess, fetchJson, type SourceContext } from "./helpers"

type Release = {
  html_url: string
  tag_name: string
  name: string | null
  body: string | null
  published_at: string | null
  prerelease: boolean
}

type RepoSearch = {
  items?: {
    full_name: string
    html_url: string
    description: string | null
    stargazers_count: number
    pushed_at: string | null
  }[]
}

const DEFAULT_REPOS = [
  "vllm-project/vllm",
  "ggml-org/llama.cpp",
  "ollama/ollama",
  "BerriAI/litellm",
  "vercel/next.js",
  "huggingface/transformers",
  "openai/openai-python",
  "anthropics/anthropic-sdk-python",
  "mistralai/mistral-inference",
  "NVIDIA/TensorRT-LLM",
]

function headers(): Record<string, string> {
  const base: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  }
  if (env.GITHUB_TOKEN) base.Authorization = `Bearer ${env.GITHUB_TOKEN}`
  return base
}

function normalizeRepo(value: string): string {
  return value
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "")
}

function dedupe(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    if (seen.has(candidate.url)) return false
    seen.add(candidate.url)
    return true
  })
}

export async function collectGitHub(ctx: SourceContext, feedId: string | null): Promise<Candidate[]> {
  const name = "GitHub releases"
  try {
    const watched = ctx.entities
      .map((entity) => entity.handles?.github)
      .filter((repo): repo is string => Boolean(repo))
      .map(normalizeRepo)
    const repos = [...new Set([...watched, ...DEFAULT_REPOS])].slice(0, 14)

    const candidates: Candidate[] = []
    for (const repo of repos) {
      try {
        const releases = await fetchJson<Release[]>(
          `https://api.github.com/repos/${repo}/releases?per_page=3`,
          { headers: headers(), timeoutMs: 12_000 },
        )
        for (const release of releases) {
          if (release.prerelease) continue
          const title = `${repo} · ${release.name || release.tag_name}`
          candidates.push({
            url: release.html_url,
            title,
            source: "github.com",
            publishedAt: release.published_at,
            excerpt: (release.body ?? "").replace(/[#*`>\[\]]/g, " ").slice(0, 1200),
            engagement: {},
            via: "keyless",
          })
        }
      } catch {
        // One failing repo must not fail the adapter.
      }
    }

    const topics = ["LLM", "agent", "inference", "quantization", "MCP"]
    for (const topic of topics) {
      try {
        const since = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)
        const search = await fetchJson<RepoSearch>(
          `https://api.github.com/search/repositories?q=${encodeURIComponent(
            `${topic} in:name,description,readme created:>${since} stars:>50`,
          )}&sort=stars&order=desc&per_page=4`,
          { headers: headers(), timeoutMs: 12_000 },
        )
        for (const repo of search.items ?? []) {
          if (repo.stargazers_count < 50) continue
          candidates.push({
            url: repo.html_url,
            title: `${repo.full_name}${repo.description ? `: ${repo.description}` : ""}`.slice(0, 160),
            source: "github.com",
            publishedAt: repo.pushed_at,
            excerpt: repo.description ?? "",
            engagement: { stars: repo.stargazers_count },
            via: "keyless",
          })
        }
      } catch {
        // Search rate limits are expected; releases still count.
      }
    }

    return feedSuccess(ctx, name, feedId, dedupe(candidates).slice(0, 40))
  } catch (error) {
    return feedFailure(ctx, name, feedId, error)
  }
}
