import { XMLParser } from "fast-xml-parser"
import type { Candidate } from "@/lib/engine/types"
import { feedFailure, feedSuccess, fetchText, type SourceContext } from "./helpers"

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@" })

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

function text(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value
  if (typeof value === "object" && "#text" in (value as Record<string, unknown>)) {
    return String((value as Record<string, unknown>)["#text"] ?? "")
  }
  return ""
}

const KEYWORDS = /llm|language model|agent|transformer|inference|quantiz|fine-tun|gpu|diffusion|reasoning|multimodal/i

export async function collectArxiv(ctx: SourceContext, feedId: string | null): Promise<Candidate[]> {
  const name = "arXiv"
  try {
    const xml = await fetchText(
      "https://export.arxiv.org/api/query?search_query=cat:cs.CL+OR+cat:cs.AI+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=20",
      { timeoutMs: 20_000 },
    )
    const parsed = parser.parse(xml) as Record<string, unknown>
    const feed = parsed.feed as Record<string, unknown> | undefined
    const entries = asArray<Record<string, unknown>>(feed?.entry as Record<string, unknown>)
    const candidates: Candidate[] = []
    for (const entry of entries) {
      const title = text(entry.title).replace(/\s+/g, " ").trim()
      const summary = text(entry.summary).replace(/\s+/g, " ").trim()
      const id = text(entry.id)
      const published = text(entry.published) || text(entry.updated)
      if (!title || !id) continue
      if (!KEYWORDS.test(`${title} ${summary}`)) continue
      candidates.push({
        url: id,
        title,
        source: "arxiv.org",
        publishedAt: published ? new Date(published).toISOString() : null,
        excerpt: summary.slice(0, 700),
        engagement: {},
        via: "keyless",
      })
    }
    return feedSuccess(ctx, name, feedId, candidates.slice(0, 20))
  } catch (error) {
    return feedFailure(ctx, name, feedId, error)
  }
}
