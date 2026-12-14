import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components"
import type { ReportJSON } from "@/lib/report/schema"

const serif = "Georgia, 'Times New Roman', serif"
const sans = "Helvetica, Arial, sans-serif"
const ink = "#0f172a"
const headline = "#0b1f3a"
const body = "#334155"
const muted = "#64748b"
const hairline = "#e2e8f0"
const blue = "#2563eb"
const green = "#047857"
const greenSoft = "#f0fdf4"
const greenBorder = "#bbf7d0"
const amber = "#b45309"
const amberSoft = "#fffbeb"
const amberBorder = "#fde68a"
const red = "#be123c"
const orange = "#c2410c"
const teal = "#0f766e"

function trendGlyph(trend: "up" | "flat" | "down"): string {
  return trend === "up" ? "▲" : trend === "down" ? "▼" : "■"
}

function bar(score: number): string {
  const filled = Math.max(0, Math.min(10, Math.round(((score + 1) / 2) * 10)))
  return "█".repeat(filled) + "░".repeat(10 - filled)
}

function labelStyle(color: string) {
  return {
    fontFamily: sans,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.14em",
    textTransform: "uppercase" as const,
    color,
    margin: "0 0 8px",
  }
}

export function ReportEmail({
  report,
  number,
  dateLabel,
  reportUrl,
  pdfUrl,
  logoUrl,
}: {
  report: ReportJSON
  number: number
  dateLabel: string
  reportUrl: string
  pdfUrl: string
  logoUrl: string
}) {
  const topStories = report.sections.flatMap((section) => section.items).slice(0, 4)
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light only" />
      </Head>
      <Preview>{report.deck}</Preview>
      <Body style={{ margin: 0, padding: 0, backgroundColor: "#ffffff", color: ink, fontFamily: serif }}>
        <Container style={{ maxWidth: 640, margin: "0 auto", padding: "32px 24px", backgroundColor: "#ffffff" }}>
          <Hr style={{ borderColor: ink, borderWidth: "1px 0 0", margin: "0 0 3px" }} />
          <Hr style={{ borderColor: ink, borderWidth: "1px 0 0", margin: "0 0 18px" }} />
          <Img
            src={logoUrl}
            width={44}
            height={44}
            alt="Openheim"
            style={{ display: "block", margin: "0 auto 10px", borderRadius: 10 }}
          />
          <Text
            style={{
              fontFamily: serif,
              fontSize: 32,
              letterSpacing: "0.32em",
              textAlign: "center",
              margin: "0 0 8px",
              color: headline,
            }}
          >
            OPENHEIM
          </Text>
          <Text
            style={{
              fontFamily: sans,
              fontSize: 10,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              textAlign: "center",
              color: muted,
              margin: "0 0 16px",
            }}
          >
            Issue No. {number} · {dateLabel} · Nairobi
          </Text>
          <Hr style={{ borderColor: ink, borderWidth: "1px 0 0", margin: "0 0 24px" }} />

          <Heading style={{ fontFamily: serif, fontSize: 33, lineHeight: 1.12, fontWeight: "normal", color: headline, margin: "0 0 10px" }}>
            {report.headline}
          </Heading>
          <Text style={{ fontFamily: serif, fontSize: 17, lineHeight: 1.5, fontStyle: "italic", color: body, margin: "0 0 20px" }}>
            {report.deck}
          </Text>

          <Text style={labelStyle(red)}>Lead story</Text>
          <Heading as="h2" style={{ fontFamily: serif, fontSize: 24, fontWeight: "normal", color: headline, margin: "0 0 6px" }}>
            {report.lead.title}
          </Heading>
          <Text style={{ fontFamily: serif, fontSize: 15, fontStyle: "italic", color: body, margin: "0 0 12px" }}>
            {report.lead.dek}
          </Text>
          {report.lead.body.map((paragraph, index) => (
            <Text key={index} style={{ fontFamily: serif, fontSize: 15, lineHeight: 1.65, color: body, margin: "0 0 12px" }}>
              {paragraph}
            </Text>
          ))}
          {report.lead.sourceUrls.length ? (
            <Text style={{ fontFamily: sans, fontSize: 12, margin: "0 0 26px" }}>
              {report.lead.sourceUrls.map((url, index) => (
                <Link key={url} href={url} style={{ color: blue, textDecoration: "underline", marginRight: 14 }}>
                  Read at source {index + 1} →
                </Link>
              ))}
            </Text>
          ) : null}

          {topStories.length ? (
            <Section style={{ borderTop: `1px solid ${ink}`, paddingTop: 18, marginTop: 8 }}>
              <Text style={labelStyle(blue)}>Top stories</Text>
              <Row>
                {topStories.slice(0, 2).map((item) => (
                  <Column key={item.url} style={{ width: "50%", paddingRight: 12, verticalAlign: "top" }}>
                    <Text style={{ fontFamily: serif, fontSize: 16, lineHeight: 1.3, color: headline, margin: "0 0 6px" }}>{item.title}</Text>
                    <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: body, margin: "0 0 4px" }}>
                      {item.summary}
                    </Text>
                    <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: muted, margin: "0 0 4px" }}>
                      {item.whyItMatters}
                    </Text>
                    <Link href={item.url} style={{ fontFamily: sans, fontSize: 12, color: blue, textDecoration: "underline" }}>
                      {item.source} →
                    </Link>
                  </Column>
                ))}
              </Row>
              <Row style={{ marginTop: 14 }}>
                {topStories.slice(2, 4).map((item) => (
                  <Column key={item.url} style={{ width: "50%", paddingRight: 12, verticalAlign: "top" }}>
                    <Text style={{ fontFamily: serif, fontSize: 16, lineHeight: 1.3, color: headline, margin: "0 0 6px" }}>{item.title}</Text>
                    <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: body, margin: "0 0 4px" }}>
                      {item.summary}
                    </Text>
                    <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: muted, margin: "0 0 4px" }}>
                      {item.whyItMatters}
                    </Text>
                    <Link href={item.url} style={{ fontFamily: sans, fontSize: 12, color: blue, textDecoration: "underline" }}>
                      {item.source} →
                    </Link>
                  </Column>
                ))}
              </Row>
            </Section>
          ) : null}

          {report.sections.map((section) => (
            <Section key={section.key} style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 20 }}>
              <Text style={labelStyle(blue)}>{section.title}</Text>
              {section.items.map((item) => (
                <div key={`${section.key}-${item.url}`} style={{ marginBottom: 16 }}>
                  <Text style={{ fontFamily: serif, fontSize: 17, lineHeight: 1.3, margin: "0 0 4px" }}>
                    <Link href={item.url} style={{ color: headline, textDecoration: "none" }}>
                      {item.title}
                    </Link>
                  </Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.55, color: body, margin: "0 0 3px" }}>
                    {item.summary}
                  </Text>
                  <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: muted, margin: "0 0 3px" }}>
                    {item.whyItMatters}
                  </Text>
                  <Link href={item.url} style={{ fontFamily: sans, fontSize: 11, color: blue, textDecoration: "underline" }}>
                    {item.source} →
                  </Link>
                </div>
              ))}
            </Section>
          ))}

          {report.sentimentBoard.length ? (
            <Section style={{ borderTop: `1px solid ${ink}`, paddingTop: 18, marginTop: 20 }}>
              <Text style={labelStyle(blue)}>Sentiment board</Text>
              {report.sentimentBoard.map((entry) => (
                <Row key={entry.topic} style={{ marginBottom: 6 }}>
                  <Column style={{ width: "38%" }}>
                    <Text style={{ fontFamily: sans, fontSize: 12, color: headline, margin: 0 }}>{entry.topic}</Text>
                  </Column>
                  <Column style={{ width: "10%" }}>
                    <Text style={{ fontFamily: sans, fontSize: 12, color: entry.score > 0 ? green : entry.score < 0 ? red : muted, margin: 0 }}>
                      {trendGlyph(entry.trend)} {entry.score.toFixed(2)}
                    </Text>
                  </Column>
                  <Column style={{ width: "24%" }}>
                    <Text style={{ fontFamily: "Courier, monospace", fontSize: 11, color: entry.score > 0 ? green : entry.score < 0 ? red : muted, margin: 0 }}>{bar(entry.score)}</Text>
                  </Column>
                  <Column style={{ width: "28%" }}>
                    <Text style={{ fontFamily: serif, fontSize: 12, fontStyle: "italic", color: muted, margin: 0 }}>
                      {entry.note}
                    </Text>
                  </Column>
                </Row>
              ))}
            </Section>
          ) : null}

          <Section style={{ border: `1px solid ${amberBorder}`, backgroundColor: amberSoft, padding: 16, marginTop: 20 }}>
            <Text style={labelStyle(amber)}>Reality check</Text>
            <Text style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.6, color: "#78350f", margin: 0 }}>{report.realityCheck}</Text>
          </Section>

          {report.today.length ? (
            <Section style={{ border: `1px solid ${greenBorder}`, backgroundColor: greenSoft, padding: 16, marginTop: 16 }}>
              <Text style={labelStyle(green)}>Do today</Text>
              {report.today.map((action) => (
                <div key={action.title} style={{ marginBottom: 10 }}>
                  <Text style={{ fontFamily: serif, fontSize: 15, color: headline, margin: "0 0 2px" }}>
                    <span style={{ color: green }}>☐</span> {action.title}{" "}
                    <span style={{ fontFamily: sans, fontSize: 11, color: muted }}>({action.minutes} min)</span>
                  </Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: body, margin: 0 }}>{action.detail}</Text>
                  {action.sourceUrls.map((url) => (
                    <Link key={url} href={url} style={{ fontFamily: sans, fontSize: 11, color: blue, textDecoration: "underline", marginRight: 10 }}>
                      source →
                    </Link>
                  ))}
                </div>
              ))}
            </Section>
          ) : null}

          {report.objectives.short.length || report.objectives.long.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 20 }}>
              <Row>
                <Column style={{ width: "50%", verticalAlign: "top", paddingRight: 10 }}>
                  <Text style={labelStyle(blue)}>Next 30 days</Text>
                  {report.objectives.short.map((objective) => (
                    <Text key={objective.title} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, color: body, margin: "0 0 8px" }}>
                      <span style={{ color: headline }}>{objective.title}</span> <span style={{ color: muted }}>— {objective.metric}</span>
                    </Text>
                  ))}
                </Column>
                <Column style={{ width: "50%", verticalAlign: "top", paddingLeft: 10 }}>
                  <Text style={labelStyle(blue)}>Long game</Text>
                  {report.objectives.long.map((objective) => (
                    <Text key={objective.title} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, color: body, margin: "0 0 8px" }}>
                      <span style={{ color: headline }}>{objective.title}</span> <span style={{ color: muted }}>— {objective.metric}</span>
                    </Text>
                  ))}
                </Column>
              </Row>
            </Section>
          ) : null}

          {report.buildThis.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 20 }}>
              <Text style={labelStyle(orange)}>Build this</Text>
              {report.buildThis.map((build) => (
                <div key={build.name} style={{ marginBottom: 14 }}>
                  <Text style={{ fontFamily: serif, fontSize: 16, color: headline, margin: "0 0 3px" }}>{build.name}</Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: body, margin: "0 0 3px" }}>{build.pitch}</Text>
                  <Text style={{ fontFamily: serif, fontSize: 12, fontStyle: "italic", color: muted, margin: 0 }}>
                    Customer: {build.customer} · Why now: {build.whyNow} · First step: {build.firstStep}
                  </Text>
                </div>
              ))}
            </Section>
          ) : null}

          {report.researchNext.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 20 }}>
              <Text style={labelStyle(blue)}>Research next</Text>
              {report.researchNext.map((research) => (
                <Text key={research.question} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, color: body, margin: "0 0 6px" }}>
                  <span style={{ color: headline }}>{research.question}</span>{" "}
                  <span style={{ color: muted, fontStyle: "italic" }}>— {research.why}</span>
                </Text>
              ))}
            </Section>
          ) : null}

          {report.techRadar.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 20 }}>
              <Text style={labelStyle(teal)}>Tech radar</Text>
              {report.techRadar.map((tech) => (
                <Text key={tech.name} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, color: body, margin: "0 0 6px" }}>
                  <span style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.1em", color: blue }}>{tech.ring}</span> ·{" "}
                  <span style={{ color: headline }}>{tech.name}</span>{" "}
                  <span style={{ color: muted, fontStyle: "italic" }}>— {tech.why}</span>
                </Text>
              ))}
            </Section>
          ) : null}

          <Section style={{ borderTop: `1px solid ${ink}`, marginTop: 26, paddingTop: 18, textAlign: "center" }}>
            <Button
              href={reportUrl}
              style={{
                backgroundColor: blue,
                color: "#ffffff",
                fontFamily: sans,
                fontSize: 11,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                padding: "12px 24px",
                borderRadius: 10,
                textDecoration: "none",
                marginRight: 10,
              }}
            >
              Open the full report
            </Button>
            <Link href={pdfUrl} style={{ fontFamily: sans, fontSize: 10, color: blue, textDecoration: "underline" }}>
              Download PDF
            </Link>
            <Text style={{ fontFamily: sans, fontSize: 11, color: muted, margin: "16px 0 6px" }}>Rate this edition</Text>
            <Text style={{ fontFamily: sans, fontSize: 13, margin: "0 0 12px" }}>
              {[1, 2, 3, 4, 5].map((score, index) => (
                <span key={score}>
                  <Link href={`${reportUrl.replace("/reports/", "/api/reports/")}/rate?score=${score}`} style={{ color: blue, margin: "0 6px", textDecoration: "underline" }}>
                    {score}
                  </Link>
                  {index < 4 ? <span style={{ color: hairline }}>|</span> : null}
                </span>
              ))}
            </Text>
            {report.coverageNote ? (
              <Text style={{ fontFamily: serif, fontSize: 12, fontStyle: "italic", color: muted, margin: "0 0 6px" }}>
                {report.coverageNote}
              </Text>
            ) : null}
            <Text style={{ fontFamily: sans, fontSize: 10, color: muted, margin: 0 }}>
              Private, single-recipient message from Openheim.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}
