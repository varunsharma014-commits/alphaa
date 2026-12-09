import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { appUrl, hi, inCity, orYou, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

interface WinEmailProps {
  firstName?: string | null
  businessName?: string | null
  /** The AI that newly named the business ("ChatGPT"), or null for a score-only win. */
  engine?: string | null
  city?: string | null
  /** Set when the score rose on this check (shown alone or alongside a new AI). */
  scoreRise?: { from: number; to: number } | null
  /** Human-readable date of the check that measured the win (not the send date). */
  measuredOn: string
  /** Public shareable win page (/w/[id]). Not shown in the email; kept for callers. */
  winUrl?: string
  footer?: LegalFooterProps
}

/** Subject, preview and first line, from the measured win only. */
export function winCopy(p: Pick<WinEmailProps, "businessName" | "engine" | "city" | "scoreRise">) {
  const rise = p.scoreRise ? `Your AI search score rose from ${p.scoreRise.from} to ${p.scoreRise.to}.` : null
  if (p.engine) {
    return {
      subject: `${p.engine} now names ${orYou(p.businessName)}.`,
      preview: `When a customer asks ${p.engine} for a business like yours${inCity(p.city)}, it now names you.`,
      lead: `Good news. When a customer asks ${p.engine} for a business like yours${inCity(p.city)}, it now names you.`,
      also: rise ? rise.replace("Your AI search score rose", "Your AI search score also rose") : null,
    }
  }
  return {
    subject: rise ?? `Good news about ${orYou(p.businessName)} in AI search.`,
    preview: "Measured in my weekly check. A real result, not an estimate.",
    lead: `Good news. ${rise ?? "Your AI search results improved in my latest check."}`,
    also: null,
  }
}

export default function WinEmail({
  firstName, businessName, engine, city, scoreRise, measuredOn, footer: foot,
}: WinEmailProps) {
  const base = appUrl()
  const copy = winCopy({ businessName, engine, city, scoreRise })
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
            <Text style={paragraph}>{copy.lead}</Text>
            <Text style={paragraph}>
              I measured this in my weekly check on {measuredOn}. {engine ? "It’s the AI’s real answer, not an estimate." : "It’s a real measurement, not an estimate."}
            </Text>
            {copy.also && <Text style={paragraph}>{copy.also}</Text>}

            <Button style={button} href={`${base}/briefing`}>
              {engine ? "See the answer" : "See what changed"}
            </Button>

            <Text style={paragraph}>
              I’ll keep checking all four AIs every week and tell you each time a new one names you.
            </Text>
            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter reason="You’re getting this because you have an Agent Winnie plan. I send at most one of these a week." address={foot?.address} unsubscribeUrl={foot?.unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  )
}

WinEmail.PreviewProps = {
  firstName: "James",
  businessName: "CoolAir Pro",
  engine: "ChatGPT",
  city: "Austin",
  scoreRise: { from: 40, to: 52 },
  measuredOn: "July 14, 2026",
} satisfies WinEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 20px" }
