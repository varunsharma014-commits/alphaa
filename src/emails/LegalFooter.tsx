import { Link, Section, Text } from "@react-email/components"
import { appUrl, postalAddress } from "@/emails/copy"

// The one footer for our own email to our users: why they got it, the company's postal address
// (CASL / CAN-SPAM), and an unsubscribe link when the email is not transactional. The link is
// signed for the person it was sent to (lib/unsubscribe.ts); lib/email.ts passes it in.
export function LegalFooter({ reason, address, unsubscribeUrl, billing }: { reason: string; address?: string | null; unsubscribeUrl?: string | null; billing?: boolean }) {
  const base = appUrl()
  return (
    <Section style={box}>
      <Text style={text}>{reason}</Text>
      <Text style={text}>Agent Winnie · {address || postalAddress()}</Text>
      <Text style={text}>
        {unsubscribeUrl && (
          <>
            <Link href={unsubscribeUrl} style={link}>Unsubscribe</Link>
            {" · "}
          </>
        )}
        <Link href={`${base}/briefing/preferences`} style={link}>Email preferences</Link>
        {billing && (
          <>
            {" · "}
            <Link href={`${base}/briefing/billing`} style={link}>Billing</Link>
          </>
        )}
        {" · "}
        <Link href={`${base}/privacy`} style={link}>Privacy</Link>
      </Text>
    </Section>
  )
}

const box = { padding: "20px 40px", borderTop: "1px solid #d2d2d7" }
const text = { color: "#86868b", fontSize: "12px", lineHeight: "1.5", textAlign: "center" as const, margin: "0 0 4px" }
const link = { color: "#86868b", textDecoration: "underline" }
