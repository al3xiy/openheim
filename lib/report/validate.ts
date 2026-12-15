import { normalizeUrl, titleSimilarity } from "@/lib/extract/normalize"
import type { ReportJSON } from "./schema"

export type ValidationResult = {
  report: ReportJSON
  removedInvalidUrls: number
  removedLeadDuplicates: number
  removedDuplicates: number
}

function urlKey(value: string): string {
  return normalizeUrl(value.trim())
}

/** Strip unsourced/hallucinated URLs and repeated stories from a drafted edition. */
export function validateReportUrls(report: ReportJSON, validUrls: Iterable<string>): ValidationResult {
  const valid = new Set([...validUrls].map(urlKey).filter(Boolean))
  const allowed = (url: string) => Boolean(url) && valid.has(urlKey(url))

  let removedInvalidUrls = 0
  let removedLeadDuplicates = 0
  let removedDuplicates = 0

  const leadUrls = report.lead.sourceUrls.filter((url) => {
    if (allowed(url)) return true
    removedInvalidUrls += 1
    return false
  })
  const leadKeys = new Set(leadUrls.map(urlKey))
  const leadTitle = report.lead.title

  const seenUrls = new Set<string>(leadKeys)
  const seenTitles: string[] = leadTitle ? [leadTitle] : []
  const sections = report.sections
    .map((section) => {
      const items = section.items.filter((item) => {
        if (!allowed(item.url)) {
          removedInvalidUrls += 1
          return false
        }
        const key = urlKey(item.url)
        if (leadKeys.has(key) || (leadTitle && titleSimilarity(leadTitle, item.title) >= 0.85)) {
          removedLeadDuplicates += 1
          return false
        }
        if (
          seenUrls.has(key) ||
          seenTitles.some((title) => titleSimilarity(title, item.title) >= 0.9)
        ) {
          removedDuplicates += 1
          return false
        }
        seenUrls.add(key)
        seenTitles.push(item.title)
        return true
      })
      return { ...section, items }
    })
    .filter((section) => section.items.length > 0)

  const today = report.today.map((action) => {
    const sourceUrls = action.sourceUrls.filter((url) => {
      if (allowed(url)) return true
      removedInvalidUrls += 1
      return false
    })
    return { ...action, sourceUrls }
  })

  return {
    report: {
      ...report,
      lead: { ...report.lead, sourceUrls: leadUrls },
      sections,
      today,
    },
    removedInvalidUrls,
    removedLeadDuplicates,
    removedDuplicates,
  }
}
