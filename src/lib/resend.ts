import { Resend } from "resend"
import { agentFrom, REPLY_TO } from "@/lib/email-sender"
import { realEmail } from "@/lib/sites"
import { EmailSkipped, gated } from "@/lib/email-gate"
import type { EmailKind } from "@/lib/email-rules"

export const resend = new Resend(process.env.RESEND_API_KEY)

/**
 * Low-level send as "Agent Winnie", replies to hi@agentwinnie.ai. Logs and swallows errors.
 * `kind` is required: every send goes through the shared gate (lib/email-gate.ts). A skipped send
 * returns null.
 */
export async function sendEmail({
  to,
  subject,
  react,
  headers,
  kind,
  userId,
}: {
  to: string
  subject: string
  react: React.ReactElement
  headers?: Record<string, string>
  kind: EmailKind
  userId?: string | null
}) {
  try {
    return await gated(to, kind, { subject, userId }, async () => {
      const { data, error } = await resend.emails.send({
        from: agentFrom(),
        replyTo: REPLY_TO,
        to: realEmail(to),
        subject,
        react,
        headers,
      })
      if (error) throw new Error(`Resend error: ${error.message}`)
      return data
    })
  } catch (err) {
    if (err instanceof EmailSkipped) return null
    console.error("Failed to send email:", err)
  }
}
