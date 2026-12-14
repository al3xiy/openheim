/* eslint-disable jsx-a11y/alt-text -- react-pdf Image has no alt prop */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  Document,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer"

import type { ReportJSON } from "@/lib/report/schema"

const colors = {
  ink: "#0f172a",
  heading: "#0b1f3a",
  body: "#334155",
  muted: "#64748b",
  blue: "#2563eb",
  green: "#047857",
  greenSoft: "#f0fdf4",
  greenBorder: "#bbf7d0",
  amber: "#b45309",
  amberSoft: "#fffbeb",
  amberBorder: "#fde68a",
  red: "#be123c",
  orange: "#c2410c",
  hairline: "#e2e8f0",
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 34,
    paddingHorizontal: 38,
    fontFamily: "Helvetica",
    color: colors.ink,
    fontSize: 10,
    lineHeight: 1.5,
  },
  masthead: { alignItems: "center", marginBottom: 18 },
  logo: { width: 42, height: 42, borderRadius: 10, marginBottom: 8 },
  wordmark: {
    fontFamily: "Times-Roman",
    fontSize: 30,
    letterSpacing: 8,
    color: colors.heading,
    marginBottom: 4,
  },
  issue: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted },
  rule: { borderTop: 1, borderColor: colors.ink, marginTop: 10, marginBottom: 14 },
  label: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.blue, marginBottom: 4 },
  labelRed: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.red, marginBottom: 4 },
  labelGreen: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.green, marginBottom: 4 },
  labelAmber: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.amber, marginBottom: 4 },
  labelOrange: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.orange, marginBottom: 4 },
  headline: { fontFamily: "Times-Roman", fontSize: 27, lineHeight: 1.08, color: colors.heading, marginBottom: 6 },
  deck: { fontFamily: "Times-Italic", fontSize: 13, lineHeight: 1.4, color: colors.body, marginBottom: 14 },
  leadTitle: { fontFamily: "Times-Bold", fontSize: 17, lineHeight: 1.2, color: colors.heading, marginBottom: 3 },
  leadDek: { fontFamily: "Times-Italic", fontSize: 11, color: colors.body, marginBottom: 7 },
  paragraph: { fontSize: 10, lineHeight: 1.55, color: colors.body, marginBottom: 7 },
  sourceRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  link: { color: colors.blue, textDecoration: "underline", fontSize: 8.5 },
  section: { borderTop: 1, borderColor: colors.hairline, paddingTop: 12, marginTop: 14 },
  sectionLabel: { fontSize: 8, letterSpacing: 1.4, textTransform: "uppercase", color: colors.blue, marginBottom: 7 },
  item: { marginBottom: 10 },
  itemTitle: { fontFamily: "Times-Bold", fontSize: 13, lineHeight: 1.25, color: colors.heading, marginBottom: 2 },
  itemSummary: { fontSize: 9.5, lineHeight: 1.45, color: colors.body, marginBottom: 2 },
  itemWhy: { fontFamily: "Times-Italic", fontSize: 9.5, lineHeight: 1.4, color: colors.muted, marginBottom: 2 },
  itemMeta: { fontSize: 7.5, letterSpacing: 1, textTransform: "uppercase", color: colors.muted, marginTop: 2 },
  box: { border: 1, borderColor: colors.hairline, padding: 11, marginTop: 14, borderRadius: 8 },
  boxAmber: { border: 1, borderColor: colors.amberBorder, backgroundColor: colors.amberSoft, padding: 11, marginTop: 14, borderRadius: 8 },
  boxGreen: { border: 1, borderColor: colors.greenBorder, backgroundColor: colors.greenSoft, padding: 11, marginTop: 14, borderRadius: 8 },
  boxText: { fontSize: 9.5, lineHeight: 1.5, color: colors.body },
  row: { flexDirection: "row", gap: 16 },
  col: { flex: 1 },
  objective: { fontSize: 9, lineHeight: 1.4, color: colors.body, marginBottom: 4 },
  objectiveTitle: { fontFamily: "Times-Bold", color: colors.heading },
  meta: { color: colors.muted, fontSize: 8 },
  footer: { marginTop: 18, borderTop: 1, borderColor: colors.ink, paddingTop: 10, alignItems: "center" },
  footerText: { fontSize: 8, color: colors.muted, marginTop: 4, textAlign: "center" },
  button: {
    backgroundColor: colors.blue,
    color: "#ffffff",
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 8,
    fontSize: 8,
    letterSpacing: 1,
    textTransform: "uppercase",
    textDecoration: "none",
    marginBottom: 8,
  },
})

function logoDataUri(): string {
  const file = readFileSync(join(process.cwd(), "public", "android-chrome-512x512.png"))
  return `data:image/png;base64,${file.toString("base64")}`
}

export function ReportPdfDocument({
  report,
  number,
  dateLabel,
  reportUrl,
  pdfUrl,
  logo,
}: {
  report: ReportJSON
  number: number
  dateLabel: string
  reportUrl: string
  pdfUrl: string
  logo: string
}) {
  return (
    <Document title={`Openheim · ${report.headline}`} author="Openheim">
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.masthead}>
          <Image src={logo} style={styles.logo} />
          <Text style={styles.wordmark}>OPENHEIM</Text>
          <Text style={styles.issue}>
            Issue No. {number} · {dateLabel} · Nairobi
          </Text>
          <View style={styles.rule} />
        </View>

        <Text style={styles.headline}>{report.headline}</Text>
        <Text style={styles.deck}>{report.deck}</Text>

        <Text style={styles.labelRed}>Lead story</Text>
        <Text style={styles.leadTitle}>{report.lead.title}</Text>
        <Text style={styles.leadDek}>{report.lead.dek}</Text>
        {(report.lead.body ?? []).map((paragraph, index) => (
          <Text key={index} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}
        {(report.lead.sourceUrls ?? []).length ? (
          <View style={styles.sourceRow}>
            {(report.lead.sourceUrls ?? []).map((url, index) => (
              <Link key={url} href={url} style={styles.link}>
                Read at source {index + 1} →
              </Link>
            ))}
          </View>
        ) : null}

        {(report.sections ?? []).map((section) => (
          <View key={section.key} style={styles.section}>
            <Text style={styles.sectionLabel}>{section.title}</Text>
            {section.items.map((item) => (
              <View key={`${section.key}-${item.url}`} style={styles.item}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemSummary}>{item.summary}</Text>
                <Text style={styles.itemWhy}>{item.whyItMatters}</Text>
                {item.kenyaAngle ? (
                  <Text style={{ ...styles.itemWhy, color: colors.red }}>Kenya: {item.kenyaAngle}</Text>
                ) : null}
                {item.globalOverlap ? (
                  <Text style={{ ...styles.itemWhy, color: colors.blue }}>Global: {item.globalOverlap}</Text>
                ) : null}
                <Text style={styles.itemMeta}>
                  {item.kind.toLowerCase()} · {item.source}
                </Text>
                <Link href={item.url} style={styles.link}>
                  Open source →
                </Link>
              </View>
            ))}
          </View>
        ))}

        {(report.sentimentBoard ?? []).length ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Sentiment board</Text>
            {(report.sentimentBoard ?? []).map((entry) => (
              <Text key={entry.topic} style={styles.objective}>
                <Text style={styles.objectiveTitle}>{entry.topic}</Text>{" "}
                <Text style={{ color: entry.score > 0 ? colors.green : entry.score < 0 ? colors.red : colors.muted }}>
                  {entry.trend === "up" ? "▲" : entry.trend === "down" ? "▼" : "■"} {entry.score.toFixed(2)}
                </Text>{" "}
                <Text style={styles.meta}>— {entry.note}</Text>
              </Text>
            ))}
          </View>
        ) : null}

        {report.realityCheck ? (
          <View style={styles.boxAmber}>
            <Text style={styles.labelAmber}>Reality check</Text>
            <Text style={styles.boxText}>{report.realityCheck}</Text>
          </View>
        ) : null}

        {(report.today ?? []).length ? (
          <View style={styles.boxGreen}>
            <Text style={styles.labelGreen}>Do today</Text>
            {(report.today ?? []).map((action) => (
              <View key={action.title} style={{ marginBottom: 6 }}>
                <Text style={styles.objective}>
                  <Text style={{ color: colors.green }}>☐</Text>{" "}
                  <Text style={styles.objectiveTitle}>{action.title}</Text>{" "}
                  <Text style={styles.meta}>({action.minutes} min)</Text>
                </Text>
                <Text style={styles.itemSummary}>{action.detail}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {(report.objectives?.short ?? []).length || (report.objectives?.long ?? []).length ? (
          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Next 30 days</Text>
              {(report.objectives?.short ?? []).map((objective) => (
                <Text key={objective.title} style={styles.objective}>
                  <Text style={styles.objectiveTitle}>{objective.title}</Text>{" "}
                  <Text style={styles.meta}>
                    — {objective.metric} · {objective.dueInDays}d
                  </Text>
                </Text>
              ))}
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Long game</Text>
              {(report.objectives?.long ?? []).map((objective) => (
                <Text key={objective.title} style={styles.objective}>
                  <Text style={styles.objectiveTitle}>{objective.title}</Text>{" "}
                  <Text style={styles.meta}>
                    — {objective.metric} · {objective.horizonMonths}mo
                  </Text>
                </Text>
              ))}
            </View>
          </View>
        ) : null}

        {(report.buildThis ?? []).length ? (
          <View style={styles.section}>
            <Text style={styles.labelOrange}>Build this</Text>
            {(report.buildThis ?? []).map((build) => (
              <View key={build.name} style={styles.item}>
                <Text style={styles.itemTitle}>{build.name}</Text>
                <Text style={styles.itemSummary}>{build.pitch}</Text>
                <Text style={styles.itemWhy}>
                  Customer: {build.customer} · Why now: {build.whyNow} · First step: {build.firstStep}
                </Text>
                {build.kenyanNiche ? (
                  <Text style={{ ...styles.itemWhy, color: colors.red }}>Kenyan niche: {build.kenyanNiche}</Text>
                ) : null}
                {build.globalPotential ? (
                  <Text style={{ ...styles.itemWhy, color: colors.blue }}>
                    Global potential: {build.globalPotential}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {(report.researchNext ?? []).length ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Research next</Text>
            {(report.researchNext ?? []).map((research) => (
              <Text key={research.question} style={styles.objective}>
                <Text style={styles.objectiveTitle}>{research.question}</Text>{" "}
                <Text style={styles.meta}>— {research.why}</Text>
              </Text>
            ))}
          </View>
        ) : null}

        {(report.techRadar ?? []).length ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Tech radar</Text>
            {(report.techRadar ?? []).map((tech) => (
              <Text key={tech.name} style={styles.objective}>
                <Text style={{ color: colors.blue }}>{tech.ring}</Text> · {tech.name}{" "}
                <Text style={styles.meta}>— {tech.why}</Text>
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <Link href={reportUrl} style={styles.button}>
            Open the full report
          </Link>
          <Link href={pdfUrl} style={styles.link}>
            Download this edition as PDF
          </Link>
          <Text style={styles.footerText}>Private, single-recipient message from Openheim.</Text>
        </View>
      </Page>
    </Document>
  )
}

export async function renderReportPdf(input: {
  report: ReportJSON
  number: number
  dateLabel: string
  reportUrl: string
  pdfUrl: string
}): Promise<Buffer> {
  return renderToBuffer(
    <ReportPdfDocument {...input} logo={logoDataUri()} />,
  )
}
