import { Body, Button, Container, Head, Html, Preview, Section, Text } from "@react-email/components"
import { hi } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

// A short billing or account notice: a few plain paragraphs and at most one button. Used for the
// payment reminders (day 3 and 7), the card heads-up, the pause reminder and the cancel
// confirmation (lib/retention/emails.ts), and for our own notes to the founders (`internal`).

export interface NoticeEmailProps {
  preview: string
  firstName?: string | null
  /** No greeting line (notes to the founders). */
  plain?: boolean
  paragraphs: string[]
  bullets?: string[]
  button?: { label: string; url: string } | null
  after?: string | null
}

export default function NoticeEmail({ preview, firstName, plain, paragraphs, bullets, button, after }: NoticeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}><Mark /></Section>
          <Section style={content}>
            {!plain && <Text style={paragraph}>{hi(firstName)}</Text>}
            {paragraphs.map((p, i) => <Text key={i} style={paragraph}>{p}</Text>)}
            {bullets && bullets.length > 0 && (
              <Section style={{ margin: "0 0 16px" }}>
                {bullets.map((b, i) => <Text key={i} style={bullet}>• {b}</Text>)}
              </Section>
            )}
            {button && <Button style={btn} href={button.url}>{button.label}</Button>}
            {after && <Text style={paragraph}>{after}</Text>}
            {!plain && <Text style={paragraph}>Agent Winnie, your AI agent</Text>}
          </Section>
          {plain
            ? <Section style={footer}><Text style={footerText}>An internal note from Agent Winnie to its founders.</Text></Section>
            : <LegalFooter reason="You’re getting this because you have an Agent Winnie plan. It’s about your billing, so it isn’t a marketing email." billing />}
        </Container>
      </Body>
    </Html>
  )
}

NoticeEmail.PreviewProps = {
  preview: "Your card ends next month.",
  firstName: "Sarah",
  paragraphs: ["The Visa ending 4242 that pays for Bright Smile Dental stops working at the end of December.", "Add the new card now and nothing is interrupted."],
  button: { label: "Update the card", url: "https://agentwinnie.ai/dashboard/settings/billing" },
} satisfies NoticeEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const bullet = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 6px" }
const btn = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 24px" }
const footer = { padding: "20px 40px", borderTop: "1px solid #d2d2d7" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0" }
