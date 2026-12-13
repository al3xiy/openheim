import { Readability } from "@mozilla/readability"
import { parseHTML } from "linkedom"
import { BRAND } from "@/lib/brand"
import { MAX_EXCERPT_CHARS } from "@/lib/engine/constants"
import { stripHtml } from "./normalize"

export type ExtractResult =
  | { ok: true; title: string; text: string; byline: string | null }
  | { ok: false; reason: string }

const BINARY_EXTENSIONS = /\.(pdf|zip|png|jpe?g|gif|webp|mp4|mp3|svg)(\?|$)/i

export async function extractArticle(url: string): Promise<ExtractResult> {
  if (BINARY_EXTENSIONS.test(url)) return { ok: false, reason: "binary" }
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": BRAND.botUserAgent,
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) {
      return { ok: false, reason: `status ${response.status}` }
    }
    const contentType = response.headers.get("content-type") ?? ""
    if (!contentType.includes("text/html")) {
      return { ok: false, reason: "not html" }
    }
    const html = (await response.text()).slice(0, 1_500_000)
    const { document } = parseHTML(html)
    const reader = new Readability(document as unknown as Document)
    const article = reader.parse()
    if (!article || !article.textContent) return { ok: false, reason: "unreadable" }
    const text = stripHtml(article.textContent).slice(0, MAX_EXCERPT_CHARS)
    if (text.length < 200) return { ok: false, reason: "too short" }
    return {
      ok: true,
      title: article.title?.trim() || url,
      text,
      byline: article.byline ?? null,
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { ok: false, reason: "timeout" }
    }
    return { ok: false, reason: error instanceof Error ? error.message.slice(0, 80) : "fetch failed" }
  }
}
