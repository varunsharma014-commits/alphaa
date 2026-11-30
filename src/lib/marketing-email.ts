import { render } from "@react-email/render"
import { resend } from "@/lib/resend"
import { agentFrom, REPLY_TO } from "@/lib/email-sender"
import type { UnsubLinks } from "@/lib/unsubscribe"
import { realEmail } from "@/lib/sites"
import { gated } from "@/lib/email-gate"
import type { EmailKind } from "@/lib/email-rules"

// Sender for marketing email (scan-lead nurture, abandoned checkout, weekly report).
// From "Alphaa AI Agent" <RESEND_FROM_EMAIL>, replies to hi@alphaa.app.
// Every send carries the footer (company + mailing address + unsubscribe) and
// RFC 8058 one-click List-Unsubscribe headers. Without a mailing address we
// legally can't send, so callers check mailingAddress() first and send nothing.

export function mailingAddress(): string | null {
  const a = process.env.COMPANY_MAILING_ADDRESS?.trim()
  return a ? a : null
}

/** The company address for email footers that must always carry one (report, review request). */
export const COMPANY_POSTAL = "9629033 Canada INC, 1000 Innovation Drive, Suite 500, Kanata, ON K2K 3E7, Canada"
export function footerAddress(): string {
  return mailingAddress() ?? COMPANY_POSTAL
}

export async function sendMarketingEmail(opts: {
  to: string
  subject: string
  react: React.ReactElement
  unsub: UnsubLinks
  /** Which email this is: the shared gate (lib/email-gate.ts) caps by it. Throws EmailSkipped when held. */
  kind: EmailKind
  userId?: string | null
  meta?: Record<string, unknown>
}): Promise<{ id: string } | null> {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("Resend is not configured")
  }
  const [html, text] = await Promise.all([render(opts.react), render(opts.react, { plainText: true })])
  return gated(opts.to, opts.kind, { subject: opts.subject, userId: opts.userId, meta: opts.meta }, async () => {
    const { data, error } = await resend.emails.send({
      from: agentFrom(),
      to: realEmail(opts.to),
      replyTo: REPLY_TO,
      subject: opts.subject,
      html,
      text,
      headers: {
        "List-Unsubscribe": `<${opts.unsub.oneClickUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    })
    if (error) throw new Error(`Resend error: ${error.message}`)
    return data ?? null
  })
}
