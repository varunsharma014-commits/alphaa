import React from "react"
import { db } from "@/lib/db"
import { logActivity } from "@/lib/activity"
import { mailingAddress, sendMarketingEmail } from "@/lib/marketing-email"
import { isEmailSuppressed, unsubscribeLinks } from "@/lib/unsubscribe"
import NurtureEmail from "@/emails/NurtureEmail"
import { PLAN_LABEL, onboardingPath, parsePlanKey, resolveChoice } from "@/lib/plan-intent"
import { getIntent } from "@/lib/plan-intent-store"

// One email when a subscription checkout expires unpaid (Stripe
// checkout.session.expired). The guarantee + 7-day refund + a link back.
// Once per account ever (deduped via the activity ledger), never to someone
// who is already subscribed, unsubscribed, or when there's no mailing address.

const EMAIL_KEY = "checkout-abandoned"

/** The email's words (also rendered by scripts/render-all-emails.tsx). */
export function abandonedCheckoutCopy(o: { plan: string; business: string | null; back: string }) {
  return {
    subject: "You were one step away.",
    preview: "You were not charged. Here is what protects you when you start.",
    blocks: [
      { kind: "p" as const, text: `You started checkout for the ${o.plan} plan for ${o.business || "your business"} but did not finish. You were not charged.` },
      { kind: "p" as const, text: "If it helps you decide, here is what protects you when you start:" },
      {
        kind: "bullets" as const,
        items: [
          "A full refund if you ask within 7 days of your first charge.",
          "The 90-day AI Visibility Guarantee (if none of the 4 major AIs names you in my weekly checks in your first 90 days, your next month is free).",
          "No contracts. Cancel online in a minute.",
        ],
      },
      { kind: "p" as const, text: "If something broke during checkout, just reply and tell me." },
    ],
    cta: { label: "Pick up where you left off", href: o.back },
  }
}

export async function sendAbandonedCheckoutEmail(session: {
  id: string
  mode?: string | null
  customer?: string | { id: string } | null
  metadata?: Record<string, string> | null
}): Promise<void> {
  if (session.mode !== "subscription") return
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id
  if (!customerId) return

  const address = mailingAddress()
  if (!address) {
    console.log("[abandoned-checkout] COMPANY_MAILING_ADDRESS is not set: not sending")
    return
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return

  const user = await db.user.findFirst({ where: { stripeCustomerId: customerId } })
  if (!user?.email) return
  if (["active", "trialing", "past_due"].includes(user.subscriptionStatus ?? "")) return

  const prior = await db.mockActivity.findMany({
    where: { userId: user.id, type: "email_sent" },
    select: { metadata: true },
  })
  if (prior.some((r) => (r.metadata as { emailKey?: string } | null)?.emailKey === EMAIL_KEY)) return
  if (await isEmailSuppressed(user.email)) return

  const unsub = unsubscribeLinks(`u_${user.id}`, user.email)
  if (!unsub) return

  const base = process.env.NEXT_PUBLIC_APP_URL || "https://alphaa.app"
  const name = user.businessName?.trim()
  // The plan they were buying: on the session (set at checkout), else what the account saved, else Pro monthly.
  const onSession = parsePlanKey(session.metadata?.alphaa_plan)
  const choice = onSession ? { plan: onSession.plan, annual: session.metadata?.alphaa_interval === "year" } : resolveChoice(null, await getIntent(user.id))
  const back = `${base}${onboardingPath(choice, { extra: "utm_source=email&utm_medium=lifecycle&utm_campaign=checkout-abandoned" })}`

  // Log first so a webhook retry can't double-send; roll back on failure.
  await logActivity(user.id, "email_sent", "I emailed you about your unfinished checkout", undefined, {
    emailKey: EMAIL_KEY,
    checkoutSessionId: session.id,
  })
  try {
    const copy = abandonedCheckoutCopy({ plan: PLAN_LABEL[choice.plan], business: name || null, back })
    await sendMarketingEmail({
      kind: "abandoned_checkout",
      userId: user.id,
      to: user.email,
      subject: copy.subject,
      unsub,
      react: React.createElement(NurtureEmail, {
        preview: copy.preview,
        blocks: copy.blocks,
        cta: copy.cta,
        footer: { reason: "You’re getting this because you started checkout at alphaa.app.", address, unsubscribeUrl: unsub.pageUrl },
      }),
    })
  } catch (err) {
    console.error("[abandoned-checkout] send failed", user.id, err)
    await db.mockActivity
      .deleteMany({ where: { userId: user.id, type: "email_sent", metadata: { path: ["checkoutSessionId"], equals: session.id } } })
      .catch(() => {})
  }
}
