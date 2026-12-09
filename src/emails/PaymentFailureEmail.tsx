import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { hi, known, orYourBusiness, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

interface PaymentFailureEmailProps {
  firstName?: string | null
  /** The user's business (never their personal name). */
  businessName?: string | null
  /** Already formatted in the currency that was charged (formatCharge below). */
  amount: string
  /** Formatted date of Stripe's next attempt, or null when Stripe gave none. */
  retryDate?: string | null
  updateUrl: string
  footer?: LegalFooterProps
}

/** "$599.00", "€459.00", "AED 1,839.00": the amount in the currency Stripe charged, never a bare "$". */
export function formatCharge(amountMinor: number, currency: string | null | undefined): string {
  const code = (currency || "usd").toUpperCase()
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(amountMinor / 100)
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${code}`
  }
}

export default function PaymentFailureEmail({
  firstName, businessName, amount, retryDate, updateUrl, footer: foot,
}: PaymentFailureEmailProps) {
  const retry = known(retryDate)
  return (
    <Html>
      <Head />
      <Preview>Usually an expired card. Updating it takes a minute, and nothing I’ve made for you is lost.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Text style={paragraph}>{hi(firstName)}</Text>
            <Text style={paragraph}>
              Your payment of <strong>{amount}</strong> for <strong>{orYourBusiness(businessName)}</strong> didn’t go through. This is usually an expired card.
            </Text>
            <Text style={paragraph}>
              Nothing I’ve made for you is lost. {retry ? <>I’ll try the card again on <strong>{retry}</strong>.</> : "I’ll try the card again in a few days."} Updating it takes a minute.
            </Text>

            <Button style={button} href={updateUrl}>
              Update my card
            </Button>

            <Text style={paragraph}>If something looks wrong, reply to this email. A person reads it.</Text>
            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter reason="You’re getting this because you have an Agent Winnie plan. It’s about your billing, so it isn’t a marketing email." address={foot?.address} billing />
        </Container>
      </Body>
    </Html>
  )
}

PaymentFailureEmail.PreviewProps = {
  firstName: "Sarah",
  businessName: "Bright Smile Dental",
  amount: "$299.00",
  retryDate: "May 27, 2026",
  updateUrl: "https://agentwinnie.ai/briefing/billing",
} satisfies PaymentFailureEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 24px" }
