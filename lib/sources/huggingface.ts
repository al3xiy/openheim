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

export async function collectHuggingFace(
  ctx: SourceContext,
  feedId: string | null,
): Promise<Candidate[]> {
  const name = "Hugging Face"
  try {
    const models = await fetchJson<HfModel[]>(
      "https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=20",
      { timeoutMs: 15_000 },
    )
    const candidates: Candidate[] = []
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
    return feedSuccess(ctx, name, feedId, candidates.slice(0, 15))
  } catch (error) {
    return feedFailure(ctx, name, feedId, error)
  }
}
