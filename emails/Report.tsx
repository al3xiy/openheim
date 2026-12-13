import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components"
import type { ReportJSON } from "@/lib/report/schema"

const serif = "Georgia, 'Times New Roman', serif"
const sans = "Helvetica, Arial, sans-serif"
const ink = "#0a0a0a"
const muted = "#737373"
const hairline = "#e5e5e5"

function trendGlyph(trend: "up" | "flat" | "down"): string {
  return trend === "up" ? "▲" : trend === "down" ? "▼" : "■"
}

function bar(score: number): string {
  const filled = Math.max(0, Math.min(10, Math.round(((score + 1) / 2) * 10)))
  return "█".repeat(filled) + "░".repeat(10 - filled)
}

export function ReportEmail({
  report,
  number,
  dateLabel,
  reportUrl,
}: {
  report: ReportJSON
  number: number
  dateLabel: string
  reportUrl: string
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
          <Hr style={{ borderColor: ink, borderWidth: "1px 0 0", margin: "0 0 20px" }} />
          <Text
            style={{
              fontFamily: serif,
              fontSize: 34,
              letterSpacing: "0.32em",
              textAlign: "center",
              margin: "0 0 10px",
              color: ink,
            }}
          >
            OPENHEIM
          </Text>
          <Text
            style={{
              fontFamily: sans,
              fontSize: 11,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              textAlign: "center",
              color: muted,
              margin: "0 0 18px",
            }}
          >
            Issue No. {number} · {dateLabel} · Nairobi
          </Text>
          <Hr style={{ borderColor: ink, borderWidth: "1px 0 0", margin: "0 0 28px" }} />

          <Heading style={{ fontFamily: serif, fontSize: 34, lineHeight: 1.12, fontWeight: "normal", margin: "0 0 10px" }}>
            {report.headline}
          </Heading>
          <Text style={{ fontFamily: serif, fontSize: 17, lineHeight: 1.5, fontStyle: "italic", color: "#404040", margin: "0 0 22px" }}>
            {report.deck}
          </Text>

          <Heading as="h2" style={{ fontFamily: serif, fontSize: 24, fontWeight: "normal", margin: "0 0 6px" }}>
            {report.lead.title}
          </Heading>
          <Text style={{ fontFamily: serif, fontSize: 15, fontStyle: "italic", color: "#404040", margin: "0 0 12px" }}>
            {report.lead.dek}
          </Text>
          {report.lead.body.map((paragraph, index) => (
            <Text key={index} style={{ fontFamily: serif, fontSize: 15, lineHeight: 1.65, margin: "0 0 12px" }}>
              {paragraph}
            </Text>
          ))}
          {report.lead.sourceUrls.length ? (
            <Text style={{ fontFamily: sans, fontSize: 12, margin: "0 0 28px" }}>
              {report.lead.sourceUrls.map((url, index) => (
                <Link key={url} href={url} style={{ color: ink, marginRight: 14 }}>
                  Read at source {index + 1} →
                </Link>
              ))}
            </Text>
          ) : null}

          {topStories.length ? (
            <Section style={{ borderTop: `1px solid ${ink}`, paddingTop: 18, marginTop: 8 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 12px" }}>
                Top stories
              </Text>
              <Row>
                {topStories.slice(0, 2).map((item) => (
                  <Column key={item.url} style={{ width: "50%", paddingRight: 12, verticalAlign: "top" }}>
                    <Text style={{ fontFamily: serif, fontSize: 16, lineHeight: 1.3, margin: "0 0 6px" }}>{item.title}</Text>
                    <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: "#404040", margin: "0 0 4px" }}>
                      {item.summary}
                    </Text>
                    <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: "#404040", margin: "0 0 4px" }}>
                      {item.whyItMatters}
                    </Text>
                    <Link href={item.url} style={{ fontFamily: sans, fontSize: 12, color: ink }}>
                      {item.source} →
                    </Link>
                  </Column>
                ))}
              </Row>
              <Row style={{ marginTop: 14 }}>
                {topStories.slice(2, 4).map((item) => (
                  <Column key={item.url} style={{ width: "50%", paddingRight: 12, verticalAlign: "top" }}>
                    <Text style={{ fontFamily: serif, fontSize: 16, lineHeight: 1.3, margin: "0 0 6px" }}>{item.title}</Text>
                    <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: "#404040", margin: "0 0 4px" }}>
                      {item.summary}
                    </Text>
                    <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: "#404040", margin: "0 0 4px" }}>
                      {item.whyItMatters}
                    </Text>
                    <Link href={item.url} style={{ fontFamily: sans, fontSize: 12, color: ink }}>
                      {item.source} →
                    </Link>
                  </Column>
                ))}
              </Row>
            </Section>
          ) : null}

          {report.sections.map((section) => (
            <Section key={section.key} style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 12px" }}>
                {section.title}
              </Text>
              {section.items.map((item) => (
                <div key={`${section.key}-${item.url}`} style={{ marginBottom: 16 }}>
                  <Text style={{ fontFamily: serif, fontSize: 17, lineHeight: 1.3, margin: "0 0 4px" }}>
                    <Link href={item.url} style={{ color: ink, textDecoration: "none" }}>
                      {item.title}
                    </Link>
                  </Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.55, color: "#404040", margin: "0 0 3px" }}>
                    {item.summary}
                  </Text>
                  <Text style={{ fontFamily: serif, fontSize: 13, fontStyle: "italic", color: "#404040", margin: "0 0 3px" }}>
                    {item.whyItMatters}
                  </Text>
                  <Link href={item.url} style={{ fontFamily: sans, fontSize: 11, color: muted }}>
                    {item.source} →
                  </Link>
                </div>
              ))}
            </Section>
          ))}

          {report.sentimentBoard.length ? (
            <Section style={{ borderTop: `1px solid ${ink}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
                Sentiment board
              </Text>
              {report.sentimentBoard.map((entry) => (
                <Row key={entry.topic} style={{ marginBottom: 6 }}>
                  <Column style={{ width: "38%" }}>
                    <Text style={{ fontFamily: sans, fontSize: 12, margin: 0 }}>{entry.topic}</Text>
                  </Column>
                  <Column style={{ width: "10%" }}>
                    <Text style={{ fontFamily: sans, fontSize: 12, margin: 0 }}>
                      {trendGlyph(entry.trend)} {entry.score.toFixed(2)}
                    </Text>
                  </Column>
                  <Column style={{ width: "24%" }}>
                    <Text style={{ fontFamily: "Courier, monospace", fontSize: 11, margin: 0 }}>{bar(entry.score)}</Text>
                  </Column>
                  <Column style={{ width: "28%" }}>
                    <Text style={{ fontFamily: serif, fontSize: 12, fontStyle: "italic", color: "#404040", margin: 0 }}>
                      {entry.note}
                    </Text>
                  </Column>
                </Row>
              ))}
            </Section>
          ) : null}

          <Section style={{ border: `1px solid ${ink}`, padding: 16, marginTop: 22 }}>
            <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 8px" }}>
              Reality check
            </Text>
            <Text style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.6, margin: 0 }}>{report.realityCheck}</Text>
          </Section>

          {report.today.length ? (
            <Section style={{ borderTop: `1px solid ${ink}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
                Do today
              </Text>
              {report.today.map((action) => (
                <div key={action.title} style={{ marginBottom: 12 }}>
                  <Text style={{ fontFamily: serif, fontSize: 15, margin: "0 0 2px" }}>
                    ☐ {action.title} <span style={{ fontFamily: sans, fontSize: 11, color: muted }}>({action.minutes} min)</span>
                  </Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: "#404040", margin: 0 }}>{action.detail}</Text>
                  {action.sourceUrls.map((url) => (
                    <Link key={url} href={url} style={{ fontFamily: sans, fontSize: 11, color: muted, marginRight: 10 }}>
                      source →
                    </Link>
                  ))}
                </div>
              ))}
            </Section>
          ) : null}

          {report.objectives.short.length || report.objectives.long.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 22 }}>
              <Row>
                <Column style={{ width: "50%", verticalAlign: "top", paddingRight: 10 }}>
                  <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 8px" }}>
                    Next 30 days
                  </Text>
                  {report.objectives.short.map((objective) => (
                    <Text key={objective.title} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, margin: "0 0 8px" }}>
                      {objective.title} <span style={{ color: muted }}>— {objective.metric}</span>
                    </Text>
                  ))}
                </Column>
                <Column style={{ width: "50%", verticalAlign: "top", paddingLeft: 10 }}>
                  <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 8px" }}>
                    Long game
                  </Text>
                  {report.objectives.long.map((objective) => (
                    <Text key={objective.title} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, margin: "0 0 8px" }}>
                      {objective.title} <span style={{ color: muted }}>— {objective.metric}</span>
                    </Text>
                  ))}
                </Column>
              </Row>
            </Section>
          ) : null}

          {report.buildThis.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
                Build this
              </Text>
              {report.buildThis.map((build) => (
                <div key={build.name} style={{ marginBottom: 14 }}>
                  <Text style={{ fontFamily: serif, fontSize: 16, margin: "0 0 3px" }}>{build.name}</Text>
                  <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 1.5, color: "#404040", margin: "0 0 3px" }}>{build.pitch}</Text>
                  <Text style={{ fontFamily: serif, fontSize: 12, fontStyle: "italic", color: "#404040", margin: 0 }}>
                    Customer: {build.customer} · Why now: {build.whyNow} · First step: {build.firstStep}
                  </Text>
                </div>
              ))}
            </Section>
          ) : null}

          {report.researchNext.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
                Research next
              </Text>
              {report.researchNext.map((research) => (
                <Text key={research.question} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, margin: "0 0 6px" }}>
                  {research.question} <span style={{ color: muted, fontStyle: "italic" }}>— {research.why}</span>
                </Text>
              ))}
            </Section>
          ) : null}

          {report.techRadar.length ? (
            <Section style={{ borderTop: `1px solid ${hairline}`, paddingTop: 18, marginTop: 22 }}>
              <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
                Tech radar
              </Text>
              {report.techRadar.map((tech) => (
                <Text key={tech.name} style={{ fontFamily: serif, fontSize: 14, lineHeight: 1.5, margin: "0 0 6px" }}>
                  <span style={{ fontFamily: sans, fontSize: 11, letterSpacing: "0.1em" }}>{tech.ring}</span> · {tech.name}{" "}
                  <span style={{ color: muted, fontStyle: "italic" }}>— {tech.why}</span>
                </Text>
              ))}
            </Section>
          ) : null}

          <Section style={{ borderTop: `1px solid ${ink}`, marginTop: 28, paddingTop: 20, textAlign: "center" }}>
            <Button
              href={reportUrl}
              style={{
                backgroundColor: ink,
                color: "#ffffff",
                fontFamily: sans,
                fontSize: 11,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                padding: "12px 24px",
                textDecoration: "none",
              }}
            >
              Open the full report
            </Button>
            <Text style={{ fontFamily: sans, fontSize: 11, color: muted, margin: "16px 0 6px" }}>Rate this edition</Text>
            <Text style={{ fontFamily: sans, fontSize: 13, margin: "0 0 12px" }}>
              {[1, 2, 3, 4, 5].map((score, index) => (
                <span key={score}>
                  <Link href={`${reportUrl.replace("/reports/", "/api/reports/")}/rate?score=${score}`} style={{ color: ink, margin: "0 6px" }}>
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
