import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { appUrl, hi, orYourBusiness, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

interface ConnectGoogleNudgeEmailProps {
  firstName?: string | null
  businessName?: string | null
  isSecondNudge?: boolean
  /** Every paid plan: Google posts and review replies are part of the plan (since 2026-12-24). false = the one gentle Search Console email (no listing promises). */
  listing?: boolean
  /** Second reminder: Google posts I already wrote that are waiting for the listing (real count). */
  postsWaiting?: number
  footer?: LegalFooterProps
}

/** One payoff-led ask. Nothing here says I am stopped: the AI checks and website work run without Google. */
export function connectNudgeCopy(o: { businessName?: string | null; isSecondNudge?: boolean; listing?: boolean; postsWaiting?: number }) {
  const biz = orYourBusiness(o.businessName)
  const n = Math.max(0, Math.floor(o.postsWaiting ?? 0))
  if (o.listing === false) {
    // Starter's one gentle reminder (lifecycle cron, 3 to 5 days after paying, Search Console not connected).
    return {
      subject: "See the searches you almost rank for.",
      preview: "Connect Search Console when you’re ready. It takes about 30 seconds.",
      lines: [
        `I’m already checking what the four AIs say about ${biz}.`,
        "Connect Search Console and I’ll show which searches you almost rank for. Then I know which pages to work on first.",
        "It takes about 30 seconds, and I only read. Connect it when you’re ready. I won’t ask again.",
      ],
      button: "Connect Search Console",
    }
  }
  if (o.isSecondNudge) {
    return {
      subject: n > 0 ? `${n} Google ${n === 1 ? "post is" : "posts are"} written and waiting.` : "Your Google posts are ready when your listing is.",
      preview: "Connect your Google listing and I can publish them with your OK.",
      lines: [
        n > 0 ? `I’ve written ${n} ${n === 1 ? "post" : "posts"} for the Google listing of ${biz}. ${n === 1 ? "It’s" : "They’re"} waiting for one thing: the listing itself.` : `I write 2 posts a week for the Google listing of ${biz}. They’re waiting for one thing: the listing itself.`,
        "Connect your Google listing and I can publish them with your OK. I’ll draft replies to your reviews too.",
        "It takes about 30 seconds, and you can disconnect any time.",
      ],
      button: "Connect my Google listing",
    }
  }
  return {
    subject: "One sign-in and I can post to Google for you.",
    preview: "Connect your Google listing and I’ll draft replies to your reviews too.",
    lines: [
      `I’m already checking what the four AIs say about ${biz}.`,
      "Connect your Google listing once and I’ll also write your Google posts and draft replies to your reviews. Each one waits for your OK.",
      "It takes about 30 seconds, and you can disconnect any time.",
    ],
    button: "Connect my Google listing",
  }
}

export default function ConnectGoogleNudgeEmail({
  firstName, businessName, isSecondNudge, listing = true, postsWaiting, footer: foot,
}: ConnectGoogleNudgeEmailProps) {
  const base = appUrl()
  const copy = connectNudgeCopy({ businessName, isSecondNudge, listing, postsWaiting })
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
            {copy.lines.map((l) => (
              <Text key={l} style={paragraph}>{l}</Text>
            ))}
            <Button style={button} href={`${base}/briefing/connections`}>{copy.button}</Button>
            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter reason="You’re getting this because you have an Agent Winnie plan." address={foot?.address} unsubscribeUrl={foot?.unsubscribeUrl} />
        </Container>
      </Body>
    </Html>
  )
}

ConnectGoogleNudgeEmail.PreviewProps = {
  firstName: "James",
  businessName: "CoolAir Pro",
  isSecondNudge: false,
} satisfies ConnectGoogleNudgeEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "32px 40px 20px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const paragraph = { color: "#424245", fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "400", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "0 0 16px" }
