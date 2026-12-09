import { Resend } from "resend"
import { fromAs } from "@/lib/email-sender"
import { realEmail } from "@/lib/sites"
import { gated } from "@/lib/email-gate"
import type { EmailKind } from "@/lib/email-rules"

// Plain, Apple-light emails the agent sends on the owner's behalf. Replies go
// to the owner, never to us.
const resend = new Resend(process.env.RESEND_API_KEY)

export { esc, shell, codeBox } from "@/lib/connector/mail-html"

export async function sendAs(opts: { fromName: string; to: string; replyTo?: string | null; subject: string; html: string; text: string; /** lib/email-gate.ts; these are emails an owner asked me to send, so "handoff" unless said otherwise. */ kind?: EmailKind }) {
  await gated(opts.to, opts.kind ?? "handoff", { subject: opts.subject }, async () => {
   const { error } = await resend.emails.send({
    // Display name per email ("Bright Smile via Agent Winnie", "Agent Winnie");
    // the address is always RESEND_FROM_EMAIL, falling back to hi@agentwinnie.ai.
    from: fromAs(opts.fromName),
    to: realEmail(opts.to),
    replyTo: opts.replyTo ?? undefined,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
   })
   if (error) throw new Error(error.message)
  })
}
