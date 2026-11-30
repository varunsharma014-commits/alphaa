import { Resend } from "resend"
import { render } from "@react-email/render"
import WelcomeEmail, { WELCOME_PLAN_NAME, type WelcomePlan } from "@/emails/WelcomeEmail"
import AuditResultsEmail, { auditCopy } from "@/emails/AuditResultsEmail"
import PaymentFailureEmail from "@/emails/PaymentFailureEmail"
import ReconnectEmail from "@/emails/ReconnectEmail"
import ConnectGoogleNudgeEmail, { connectNudgeCopy } from "@/emails/ConnectGoogleNudgeEmail"
import WeekOneRecapEmail, { weekOneCopy } from "@/emails/WeekOneRecapEmail"
import WinEmail, { winCopy } from "@/emails/WinEmail"
import TeamInviteEmail from "@/emails/TeamInviteEmail"
import { agentFrom, REPLY_TO } from "@/lib/email-sender"
import { orYou, postalAddress, type LegalFooterProps } from "@/emails/copy"
import { realEmail } from "@/lib/sites"
import { EmailSkipped, gated } from "@/lib/email-gate"
import type { EmailKind } from "@/lib/email-rules"
import { isEmailSuppressed, unsubscribeLinks, type UnsubLinks } from "@/lib/unsubscribe"

const resend = new Resend(process.env.RESEND_API_KEY)

// Every send names its kind and goes through the shared gate (lib/email-gate.ts): transactional
// kinds always go out, the rest are capped per inbox and throw EmailSkipped when held.
// `unsub` adds the one-click List-Unsubscribe headers (every non-transactional email carries them).
async function send(kind: EmailKind, to: string, subject: string, react: React.ReactElement, unsub?: UnsubLinks | null) {
  const [html, text] = await Promise.all([render(react), render(react, { plainText: true })])
  await gated(to, kind, { subject }, async () => {
    const { error } = await resend.emails.send({
      from: agentFrom(), replyTo: REPLY_TO, to: realEmail(to), subject, html, text,
      ...(unsub ? { headers: { "List-Unsubscribe": `<${unsub.oneClickUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    })
    if (error) throw new Error(`Resend error: ${error.message}`)
  })
}

/**
 * The legal footer for a non-transactional email to an account: the postal address and an
 * unsubscribe link signed for this person (`to` must be the account row's own address). Someone who
 * unsubscribed gets nothing (EmailSkipped), and without a signing key nothing is sent.
 */
async function legalFor(kind: EmailKind, userId: string, to: string): Promise<{ footer: LegalFooterProps; unsub: UnsubLinks }> {
  if (await isEmailSuppressed(to)) throw new EmailSkipped("unsubscribed", kind)
  const unsub = unsubscribeLinks(`u_${userId}`, to)
  if (!unsub) throw new EmailSkipped("no unsubscribe signing key", kind)
  return { footer: { address: postalAddress(), unsubscribeUrl: unsub.pageUrl }, unsub }
}

// Subjects live next to the send so the template file and the subject line
// never drift. Templates own the body copy and its fallbacks (emails/copy.ts).

export const subjects = {
  welcome: (p: { plan: WelcomePlan; businessName?: string | null }) =>
    p.plan === "comped" ? `I’ve started on ${orYou(p.businessName) === "you" ? "your marketing" : orYou(p.businessName)}.` : `Your ${WELCOME_PLAN_NAME[p.plan]} plan is on. I’ve started on ${orYou(p.businessName) === "you" ? "your marketing" : orYou(p.businessName)}.`,
  auditResults: (p: Parameters<typeof auditCopy>[0]) => auditCopy(p).subject,
  paymentFailure: () => "Your card didn’t go through. It takes a minute to fix.",
  reconnect: () => "Google signed me out. 30 seconds to fix.",
  connectNudge: (p: Parameters<typeof connectNudgeCopy>[0]) => connectNudgeCopy(p).subject,
  weekOneRecap: (p: Parameters<typeof weekOneCopy>[0]) => weekOneCopy(p).subject,
  win: (p: Parameters<typeof winCopy>[0]) => winCopy(p).subject,
  teamInvite: (p: { inviter: string; brand: string }) => `${p.inviter} invited you to help with ${p.brand}`,
}

/** Who a non-transactional email is for: the account row (its id signs the unsubscribe link). */
export type Recipient = { userId: string }

export async function sendWelcomeEmail(to: string, props: Parameters<typeof WelcomeEmail>[0]) {
  await send("welcome", to, subjects.welcome(props), WelcomeEmail({ ...props, footer: { address: postalAddress() } }))
}

export async function sendAuditResultsEmail(to: string, props: Parameters<typeof AuditResultsEmail>[0]) {
  await send("report_requested", to, subjects.auditResults(props), AuditResultsEmail(props))
}

export async function sendPaymentFailureEmail(to: string, props: Parameters<typeof PaymentFailureEmail>[0]) {
  await send("payment", to, subjects.paymentFailure(), PaymentFailureEmail({ ...props, footer: { address: postalAddress() } }))
}

export async function sendReconnectEmail(to: string, props: Parameters<typeof ReconnectEmail>[0], who: Recipient) {
  const { footer, unsub } = await legalFor("alert", who.userId, to)
  await send("alert", to, subjects.reconnect(), ReconnectEmail({ ...props, footer }), unsub)
}

export async function sendConnectGoogleNudgeEmail(to: string, props: Parameters<typeof ConnectGoogleNudgeEmail>[0], who: Recipient) {
  const { footer, unsub } = await legalFor("lifecycle", who.userId, to)
  await send("lifecycle", to, subjects.connectNudge(props), ConnectGoogleNudgeEmail({ ...props, footer }), unsub)
}

export async function sendWeekOneRecapEmail(to: string, props: Parameters<typeof WeekOneRecapEmail>[0], who: Recipient) {
  const { footer, unsub } = await legalFor("lifecycle", who.userId, to)
  await send("lifecycle", to, subjects.weekOneRecap(props), WeekOneRecapEmail({ ...props, footer }), unsub)
}

export async function sendTeamInviteEmail(to: string, props: Parameters<typeof TeamInviteEmail>[0]) {
  await send("invite", to, subjects.teamInvite(props), TeamInviteEmail(props))
}

export async function sendWinEmail(to: string, props: Parameters<typeof WinEmail>[0], who: Recipient) {
  const { footer, unsub } = await legalFor("win", who.userId, to)
  await send("win", to, subjects.win(props), WinEmail({ ...props, footer }), unsub)
}
