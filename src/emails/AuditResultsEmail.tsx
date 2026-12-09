import {
  Body, Button, Container, Head, Hr, Html,
  Preview, Section, Text, Link, Row, Column,
} from "@react-email/components"
import { appUrl, inCity, orYou, postalAddress } from "@/emails/copy"
import type { ScanEngineRow } from "@/lib/scan-engines"
import { Mark } from "@/emails/Mark"

interface AuditResultsEmailProps {
  /** Business name or the site's domain; null falls back to "you". */
  businessName?: string | null
  city?: string | null
  overallScore: number
  /** found / missing / unknown per engine. Unknown (didn't answer) is never counted as "not named". */
  engines: ScanEngineRow[]
  /** "ready": the automatic Day-0 email. "requested": the "Email me this report" button (shows snippets). */
  variant?: "ready" | "requested"
  /** Unused since the 2026-10 rewrite; kept so older callers type-check. */
  topIssue?: string
  isSubscriber?: boolean
  /** Tokenised link to the full report (the results page is gated). */
  resultsUrl?: string | null
  /** "Hire your AI Agent": /signup?scan=<id> when a scan exists, else /start. */
  hireUrl?: string | null
  /** Company mailing address for the footer (lib/marketing-email footerAddress()). */
  address?: string | null
  /** Signed unsubscribe link for the lead (lib/unsubscribe). */
  unsubscribeUrl?: string | null
}

const list = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`)

/** Subject, preview and the first lines: the question I asked, then the honest count with what comes next. */
export function auditCopy(p: { businessName?: string | null; city?: string | null; engines: ScanEngineRow[] }) {
  const who = orYou(p.businessName)
  const named = p.engines.filter((e) => e.status === "found").map((e) => e.name)
  const answered = p.engines.filter((e) => e.status !== "unknown").length
  const silent = p.engines.filter((e) => e.status === "unknown").map((e) => e.name)
  const of = answered === 4 ? "the 4" : `the ${answered} that answered`
  const result =
    answered === 0
      ? "None of them answered this time, so I have no result to show you yet. Run the check again and I’ll ask them again."
      : named.length === 0
        ? "None named you yet, and I can see why."
        : named.length === answered
          ? `${answered === 4 ? "All 4" : `All ${answered} that answered`} named you.`
          : `${named.length} of ${of} named you (${list(named)}). I can see why the ${answered - named.length === 1 ? "other one doesn’t" : "others don’t"} yet.`
  return {
    subject: `What the four AIs say about ${who} today.`,
    opener: `I asked ChatGPT, Gemini, Claude and Perplexity who they’d send a customer to${inCity(p.city)}.`,
    result,
    silent: answered > 0 && silent.length ? `${list(silent)} didn’t answer this time, so I left ${silent.length === 1 ? "it" : "them"} out of the count.` : null,
    named,
    answered,
  }
}

export default function AuditResultsEmail({
  businessName, city, overallScore, engines, variant = "ready", isSubscriber = false, resultsUrl, hireUrl, address, unsubscribeUrl,
}: AuditResultsEmailProps) {
  const base = appUrl()
  const copy = auditCopy({ businessName, city, engines })
  const hire = hireUrl || `${base}/start`

  return (
    <Html>
      <Head />
      <Preview>{copy.result}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Text style={paragraph}>{variant === "requested" ? "Here’s the free AI check you asked for." : "Here’s your free AI check."}</Text>
            <Text style={paragraph}>{copy.opener} {copy.result}</Text>
            {copy.silent && <Text style={paragraph}>{copy.silent}</Text>}

            {/* What each AI said. Snippets only on the "Email me this report" version. */}
            <Text style={sectionLabel}>What each AI said</Text>
            {engines.map((e) => (
              <Row key={e.name} style={engineRow}>
                <Column>
                  <Text style={engineName}>
                    {e.name}: <span style={{ color: e.status === "found" ? "#1d8a4e" : "#6e6e73", fontWeight: 600 }}>{e.status === "found" ? "Names you" : e.status === "missing" ? "Not yet" : "Didn’t answer"}</span>
                  </Text>
                  {variant === "requested" && e.status === "found" && e.snippet && <Text style={engineSnippet}>&ldquo;{e.snippet}&rdquo;</Text>}
                </Column>
              </Row>
            ))}
            <Text style={scoreLine}>Your AI search score today: {overallScore} out of 100.</Text>

            {resultsUrl && !isSubscriber && (
              <Text style={paragraph}>
                <Link href={resultsUrl} style={inlineLink}>Read each AI’s full answer</Link>
              </Text>
            )}

            <Hr style={hr} />

            {isSubscriber ? (
              <Button style={button} href={`${base}/briefing`}>
                See what I’m doing
              </Button>
            ) : (
              <>
                <Text style={ctaHeading}>I can start on this today.</Text>
                <Text style={paragraph}>
                  I fix what stops AI from naming you, write the pages that answer your customers’ questions, and ask all four AIs again every week. You approve each change with one tap.
                </Text>
                <Button style={button} href={hire}>
                  Hire your agent
                </Button>
                <Text style={trialNote}>Month to month. Cancel online in a minute.</Text>
              </>
            )}

            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <Section style={footer}>
            <Text style={footerText}>You’re getting this because you ran a free AI check at agentwinnie.ai.</Text>
            <Text style={footerText}>Agent Winnie · {address || postalAddress()}</Text>
            <Text style={footerText}>
              <Link href={`${base}/privacy`} style={footerLink}>Privacy</Link>
              {" · "}
              <Link href={`${base}/terms`} style={footerLink}>Terms</Link>
              {unsubscribeUrl && (
                <>
                  {" · "}
                  <Link href={unsubscribeUrl} style={footerLink}>Unsubscribe</Link>
                </>
              )}
            </Text>
            <Text style={footerDisclaimer}>
              Results vary by business, location and industry. Nobody controls what an AI says, so no result is promised.
              Agent Winnie is not affiliated with OpenAI, Google, Anthropic or Perplexity.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

AuditResultsEmail.PreviewProps = {
  businessName: "CoolAir Pro",
  city: "Phoenix, AZ",
  overallScore: 31,
  variant: "requested",
  engines: [
    { name: "ChatGPT", status: "found", snippet: "CoolAir Pro is a Phoenix-based HVAC service..." },
    { name: "Gemini", status: "missing" },
    { name: "Claude", status: "unknown" },
    { name: "Perplexity", status: "found", snippet: "For HVAC in Phoenix, CoolAir Pro offers..." },
  ],
  resultsUrl: "https://agentwinnie.ai/scan/results?id=abc&t=123",
  hireUrl: "https://agentwinnie.ai/signup?scan=abc",
} satisfies AuditResultsEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 0" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const sectionLabel = { color: "#1d1d1f", fontSize: "15px", fontWeight: "600", margin: "0 0 12px" }
const scoreLine = { color: "#6e6e73", fontSize: "13px", margin: "4px 0 20px" }
const inlineLink = { color: "#1d1d1f", fontWeight: "600", textDecoration: "underline" }
const engineRow = { marginBottom: "8px" }
const engineName = { color: "#1d1d1f", fontSize: "14px", fontWeight: "600", margin: "0" }
const engineSnippet = { color: "#6e6e73", fontSize: "13px", fontStyle: "italic", margin: "2px 0 0" }
const hr = { borderColor: "#d2d2d7", margin: "24px 0" }
const ctaHeading = { color: "#1d1d1f", fontSize: "20px", fontWeight: "600", margin: "0 0 12px" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "15px", fontWeight: "400", padding: "12px 24px", textDecoration: "none", display: "inline-block", margin: "0 0 12px" }
const trialNote = { color: "#86868b", fontSize: "12px", margin: "0 0 24px" }
const footer = { padding: "20px 40px", borderTop: "1px solid #d2d2d7" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0 0 8px" }
const footerLink = { color: "#86868b", textDecoration: "underline" }
const footerDisclaimer = { color: "#86868b", fontSize: "11px", textAlign: "center" as const, margin: "0", lineHeight: "1.5" }
