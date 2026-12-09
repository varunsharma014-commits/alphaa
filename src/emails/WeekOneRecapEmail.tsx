import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { appUrl, hi, orYou, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

interface WeekOneRecapEmailProps {
  firstName?: string | null
  businessName?: string | null
  /** Real counts from the last 7 days of the activity ledger. A zero is left out. */
  aiChecks?: number
  siteChecks?: number
  postsPublished: number
  competitorRuns: number
  contentGapRuns: number
  newReviewAlerts: number
  /** Unused (kept so older callers type-check): no score and no keyword line in this email. */
  keywordTrackingOn?: boolean
  visibilityScore?: number | null
  /** Pro and up with the Google listing connected: only then do I mention Google posts. */
  gbpConnected?: boolean
  /** Gets the Monday report (paying or comped). */
  weeklyReportOn?: boolean
  footer?: LegalFooterProps
}

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** The words of the email, from real counts only (also used for the subject and the gallery). */
export function weekOneCopy(p: Omit<WeekOneRecapEmailProps, "firstName" | "footer">) {
  const did: string[] = []
  if ((p.aiChecks ?? 0) > 0) did.push("Asked ChatGPT, Gemini, Claude and Perplexity your customers’ questions.")
  if ((p.siteChecks ?? 0) > 0) did.push("Read your website the way AI does, and listed what to fix.")
  if (p.competitorRuns > 0) did.push("Found the competitors the AIs name, so I can track them.")
  if (p.contentGapRuns > 0) did.push("Found questions your customers ask that your website doesn’t answer yet.")
  if (p.postsPublished > 0) did.push(`Published ${n(p.postsPublished, "post", "posts")} to your Google listing.`)
  if (p.newReviewAlerts > 0) did.push(`Read ${n(p.newReviewAlerts, "new Google review", "new Google reviews")}.`)
  const next = [
    "Asking the four AIs your customers’ questions again.",
    ...(p.gbpConnected ? ["Writing 4 posts for your Google listing."] : []),
    ...(p.weeklyReportOn === false ? [] : ["Sending your Monday report."]),
  ]
  return {
    subject: `Your first week: what I did for ${orYou(p.businessName)}.`,
    preview: did.length ? "What I did in your first week, and what comes next." : "Your checks are set up. Your first results arrive Monday.",
    opener: did.length ? "Here’s what I did in your first week:" : "This week I set up your checks. Your first results arrive Monday.",
    did,
    next,
  }
}

export default function WeekOneRecapEmail({ firstName, footer: foot, ...rest }: WeekOneRecapEmailProps) {
  const base = appUrl()
  const copy = weekOneCopy(rest)
  return (
    <Html>
      <Head />
      <Preview>{copy.preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Text style={paragraph}>{hi(firstName)}</Text>
            <Text style={paragraph}>{copy.opener}</Text>

            {copy.did.length > 0 && (
              <Section style={recapBox}>
                {copy.did.map((item) => (
                  <Text key={item} style={recapItem}>✓ {item}</Text>
                ))}
              </Section>
            )}

            <Text style={paragraph}>Here’s what I’m doing next week:</Text>
            <Section style={scheduleBox}>
              {copy.next.map((item) => (
                <Text key={item} style={scheduleItem}>• {item}</Text>
              ))}
            </Section>

            <Button style={button} href={`${base}/briefing`}>See what I’m doing</Button>

            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter reason="You’re getting this because you have an Agent Winnie plan." address={foot?.address} unsubscribeUrl={foot?.unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  )
}

WeekOneRecapEmail.PreviewProps = {
  firstName: "James",
  businessName: "CoolAir Pro",
  aiChecks: 2,
  siteChecks: 1,
  postsPublished: 2,
  competitorRuns: 1,
  contentGapRuns: 1,
  newReviewAlerts: 3,
  gbpConnected: true,
} satisfies WeekOneRecapEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const recapBox = { backgroundColor: "#edfaf1", border: "1px solid rgba(34,197,94,0.2)", borderRadius: "12px", padding: "20px 24px", margin: "0 0 24px" }
const recapItem = { color: "#424245", fontSize: "14px", margin: "0 0 8px", lineHeight: "1.5" }
const scheduleBox = { backgroundColor: "#f5f5f7", border: "1px solid #d2d2d7", borderRadius: "12px", padding: "20px 24px", margin: "0 0 24px" }
const scheduleItem = { color: "#424245", fontSize: "14px", margin: "0 0 8px", lineHeight: "1.5" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 20px" }
