import type { ReportJSON } from "@/lib/report/schema"

function line(char = "─", length = 64): string {
  return char.repeat(length)
}

export function reportToText(input: {
  report: ReportJSON
  number: number
  dateLabel: string
  reportUrl: string
  pdfUrl?: string
}): string {
  const { report } = input
  const out: string[] = []
  out.push("OPENHEIM", "")
  out.push(`Issue No. ${input.number} · ${input.dateLabel} · Nairobi`)
  out.push(line("="))
  out.push(report.headline.toUpperCase())
  out.push(report.deck)
  out.push("")
  out.push("LEAD")
  out.push(line())
  out.push(report.lead.title)
  out.push(report.lead.dek)
  for (const paragraph of report.lead.body) out.push(paragraph)
  if (report.lead.sourceUrls.length) out.push(`Sources: ${report.lead.sourceUrls.join(" ")}`)
  out.push("")

  const topStories = report.sections.flatMap((section) => section.items).slice(0, 4)
  if (topStories.length) {
    out.push("TOP STORIES")
    out.push(line())
    for (const item of topStories) {
      out.push(`■ ${item.title}`)
      out.push(item.summary)
      if (item.whyItMatters) out.push(`Why it matters: ${item.whyItMatters}`)
      out.push(item.url)
      out.push("")
    }
  }

  for (const section of report.sections) {
    out.push(section.title.toUpperCase())
    out.push(line())
    for (const item of section.items) {
      out.push(`■ ${item.title}`)
      out.push(item.summary)
      if (item.whyItMatters) out.push(`Why it matters: ${item.whyItMatters}`)
      out.push(item.url)
      out.push("")
    }
  }

  if (report.sentimentBoard.length) {
    out.push("SENTIMENT")
    out.push(line())
    for (const entry of report.sentimentBoard) {
      const glyph = entry.trend === "up" ? "▲" : entry.trend === "down" ? "▼" : "■"
      out.push(`${entry.topic} ${glyph} ${entry.score.toFixed(2)} — ${entry.note}`)
    }
    out.push("")
  }

  out.push("REALITY CHECK")
  out.push(line())
  out.push(report.realityCheck)
  out.push("")

  if (report.today.length) {
    out.push("DO TODAY")
    out.push(line())
    for (const action of report.today) {
      out.push(`☐ ${action.title} (${action.minutes} min)`)
      out.push(`   ${action.detail}`)
      if (action.sourceUrls.length) out.push(`   ${action.sourceUrls.join(" ")}`)
    }
    out.push("")
  }

  if (report.objectives.short.length || report.objectives.long.length) {
    out.push("OBJECTIVES")
    out.push(line())
    out.push("Next 30 days")
    for (const objective of report.objectives.short) {
      out.push(`- ${objective.title} — ${objective.metric} (${objective.dueInDays}d)`)
    }
    out.push("Long game")
    for (const objective of report.objectives.long) {
      out.push(`- ${objective.title} — ${objective.metric} (${objective.horizonMonths}mo)`)
    }
    out.push("")
  }

  if (report.buildThis.length) {
    out.push("BUILD THIS")
    out.push(line())
    for (const build of report.buildThis) {
      out.push(`${build.name} — ${build.pitch}`)
      out.push(`Customer: ${build.customer} · Why now: ${build.whyNow} · First step: ${build.firstStep}`)
    }
    out.push("")
  }

  if (report.researchNext.length) {
    out.push("RESEARCH NEXT")
    out.push(line())
    for (const research of report.researchNext) out.push(`- ${research.question} (${research.why})`)
    out.push("")
  }

  if (report.techRadar.length) {
    out.push("TECH RADAR")
    out.push(line())
    for (const tech of report.techRadar) out.push(`${tech.ring} · ${tech.name} — ${tech.why}`)
    out.push("")
  }

  out.push(line("="))
  out.push(`Open the full report: ${input.reportUrl}`)
  if (input.pdfUrl) out.push(`Download this edition as PDF: ${input.pdfUrl}`)
  out.push("Rate this edition (1-5):")
  for (let score = 1; score <= 5; score++) {
    out.push(`  ${score}: ${input.reportUrl.replace("/reports/", "/api/reports/")}/rate?score=${score}`)
  }
  if (report.coverageNote) out.push(`Coverage note: ${report.coverageNote}`)
  out.push("Private, single-recipient message from Openheim.")
  return out.join("\n")
}
