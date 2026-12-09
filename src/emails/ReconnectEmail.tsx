import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { appUrl, hi, orYourBusiness, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

interface ReconnectEmailProps {
  firstName?: string | null
  businessName?: string | null
  footer?: LegalFooterProps
}

export default function ReconnectEmail({
  firstName, businessName, footer: foot,
}: ReconnectEmailProps) {
  const base = appUrl()
  return (
    <Html>
      <Head />
      <Preview>Signing in again takes about 30 seconds. Everything else keeps running.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Section style={urgencyBanner}>
              <Text style={urgencyText}>Google signed me out</Text>
            </Section>

            <Text style={paragraph}>{hi(firstName)}</Text>
            <Text style={paragraph}>
              Google signed me out of <strong>{orYourBusiness(businessName)}</strong>. This usually happens after a password change.
            </Text>
            <Text style={paragraph}>
              Until you sign in again I can’t post to your Google listing or answer reviews. Everything else keeps running.
            </Text>
            <Text style={paragraph}>
              It takes about 30 seconds, and I pick up where I left off.
            </Text>

            <Button style={button} href={`${base}/briefing/connections`}>
              Sign in to Google again
            </Button>

            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter reason="You’re getting this because Google is connected to your Agent Winnie account." address={foot?.address} unsubscribeUrl={foot?.unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  )
}

ReconnectEmail.PreviewProps = {
  firstName: "James",
  businessName: "CoolAir Pro",
} satisfies ReconnectEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const urgencyBanner = { backgroundColor: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: "8px", padding: "10px 16px", margin: "0 0 24px" }
const urgencyText = { color: "#b64400", fontSize: "14px", fontWeight: "600", margin: "0", textAlign: "center" as const }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 20px" }
