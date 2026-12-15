import type { Candidate } from "@/lib/engine/types"
import { feedFailure, feedSuccess, fetchJson, type SourceContext } from "./helpers"

type HfModel = {
  id: string
  likes?: number
  downloads?: number
  lastModified?: string
  createdAt?: string
  pipeline_tag?: string
  trendingScore?: number
}

const WATCHED_ORGS = ["meta-llama", "Qwen", "deepseek-ai", "mistralai", "google", "nvidia", "openai", "huggingface"]

function dedupe(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    if (seen.has(candidate.url)) return false
    seen.add(candidate.url)
    return true
  })
}

export async function collectHuggingFace(
  ctx: SourceContext,
  feedId: string | null,
): Promise<Candidate[]> {
  const name = "Hugging Face"
  try {
    const endpoints = [
      "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=20",
      ...WATCHED_ORGS.map(
        (org) => `https://huggingface.co/api/models?author=${encodeURIComponent(org)}&sort=createdAt&direction=-1&limit=4`,
      ),
    ]
    const batches = await Promise.all(
      endpoints.map((url) => fetchJson<HfModel[]>(url, { timeoutMs: 15_000 }).catch(() => [])),
    )
    const candidates: Candidate[] = []
    for (const models of batches) {
      for (const model of models) {
        if (!model.id) continue
        if ((model.likes ?? 0) < 10 && (model.downloads ?? 0) < 1_000) continue
        candidates.push({
          url: `https://huggingface.co/${model.id}`,
          title: `${model.id} · ${model.pipeline_tag ?? "model"}`,
          source: "huggingface.co",
          publishedAt: model.createdAt ?? model.lastModified ?? null,
          excerpt: `Newly updated model ${model.id} (${model.pipeline_tag ?? "unknown task"}).`,
          engagement: { likes: model.likes ?? 0, downloads: model.downloads ?? 0 },
          via: "keyless",
        })
      }
    }
    return feedSuccess(ctx, name, feedId, dedupe(candidates).slice(0, 30))
  } catch (error) {
    return feedFailure(ctx, name, feedId, error)
  }
}
