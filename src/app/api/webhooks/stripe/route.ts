export const dynamic = "force-dynamic"
import { NextRequest, NextResponse } from "next/server"
import { stripe, planFromPrice, planItem, extraAdAccounts } from "@/lib/stripe"
import { activateCheckoutSession, saveAdAllowance } from "@/lib/plan-activation"
import { packFor } from "@/lib/credit-rules"
import { db } from "@/lib/db"
import { resend } from "@/lib/resend"
import { fromAs } from "@/lib/email-sender"
import { noteInternal } from "@/lib/email-gate"
import { logActivity } from "@/lib/activity"
import { SUPPORT_EMAIL } from "@/lib/constants"
import { sendAbandonedCheckoutEmail } from "@/lib/abandoned-checkout"
import { onActivated, onPaymentFailed, onPaymentSucceeded, onSubscriptionDeleted, onSubscriptionUpdated, statusFor } from "@/lib/retention/run"

// Retention side effects (lib/retention/run.ts) never fail the webhook: Stripe would retry the whole event.
const quiet = (what: string, p: Promise<unknown>) => p.catch((e) => console.error(`[stripe] retention ${what}`, e instanceof Error ? e.message : e))

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get("stripe-signature")!

  let event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  const sub = (event.data.object as any)

  switch (event.type) {
    case "checkout.session.completed": {
      const customerId = sub.customer as string
      if (sub.subscription) {
        // Sets the plan (and, the first time, records the purchase and sends the welcome email).
        // Shared with the return from checkout, which may get here first: lib/plan-activation.ts.
        const activated = await activateCheckoutSession(sub, "webhook")
        // Someone who left and came back: the win-back stops, their saved work is all still there.
        if (activated.ok) await quiet("reactivated", db.user.findMany({ where: { stripeCustomerId: customerId }, select: { id: true } }).then((rows) => onActivated(rows.map((r) => r.id))))
        await flagFirstMarketCustomer(customerId, sub.metadata?.market)
        // Start work now, not at the first page load (lib/first-run.ts). Background; never fails the webhook.
        await startWork({ stripeCustomerId: customerId })
      } else if (sub.mode === "payment" && sub.metadata?.alphaa_credits) {
        // Usage credits (app/api/stripe/credits): credited once per session id, only when paid.
        if (sub.payment_status === "paid") {
          const credits = Number(sub.metadata.alphaa_credits)
          const userId = (sub.metadata.userId as string | undefined) ?? (await db.user.findFirst({ where: { stripeCustomerId: customerId }, select: { id: true } }))?.id
          if (userId && packFor(credits)) {
            const { grantCredits } = await import("@/lib/credits")
            const added = await grantCredits({ userId, sessionId: sub.id, credits, paymentIntent: (sub.payment_intent as string | null) ?? null, amount: sub.amount_total ?? undefined, currency: sub.currency ?? undefined })
            if (added) await logActivity(userId, "credits_bought", `Bought ${credits} credits`, "They're used only when your plan's included work runs out, and last 12 months.", { credits, sessionId: sub.id })
          } else console.error("[stripe] credits session without a brand or pack", sub.id)
        }
      } else if (sub.mode === "payment" && sub.metadata?.purpose === "concierge_setup") {
        // One-time white-glove setup fee paid — a human owes this customer a
        // completed installation within the stated SLA. Record it and alert
        // the team; the intake details arrived via /api/concierge.
        const user = await db.user.findFirst({ where: { stripeCustomerId: customerId } })
        if (user) {
          await logActivity(
            user.id,
            "concierge_paid",
            "White-glove setup booked",
            "A real person from Agent Winnie will install your code within 2 business days.",
            { checkoutSessionId: sub.id }
          )
          try {
            await resend.emails.send({
              from: fromAs("Agent Winnie"),
              to: SUPPORT_EMAIL,
              subject: `💰 Setup PAID — ${user.businessName || user.email}`,
              text: `${user.businessName || "Unknown business"} (${user.email}) paid the setup fee.\n\nSLA: Install and verify within 2 business days.\nWebsite: ${user.websiteUrl || "not set"}\nIntake details: the "concierge_request" activity for user ${user.id} (or the earlier intake email).`,
            })
            await noteInternal(SUPPORT_EMAIL, "Setup PAID") // a notice to us
          } catch (e) {
            console.error("Concierge notification email failed:", e)
          }
        }
      }
      break
    }
    case "checkout.session.expired": {
      // Unpaid subscription checkout timed out: one reminder (guarantee +
      // refund), deduped per account. Never fail the webhook over email.
      try {
        await sendAbandonedCheckoutEmail(sub)
      } catch (e) {
        console.error("Abandoned checkout email failed:", e)
      }
      break
    }
    case "customer.subscription.updated": {
      // The event's price has metadata but an unexpanded product id; planFromPrice handles both.
      const plan = planFromPrice(planItem(sub.items?.data)?.price)
      // "paused" while a pause the owner asked for is running (Stripe keeps the subscription "active").
      const status = await statusFor(sub).catch(() => sub.status as string)
      await db.user.updateMany({
        where: { stripeSubscriptionId: sub.id },
        data: { subscriptionStatus: status, plan },
      })
      // Cancel scheduled or undone on Stripe's own page, a pause that ended.
      await quiet("updated", onSubscriptionUpdated(sub))
      await saveAdAllowance({ stripeSubscriptionId: sub.id }, sub.id, extraAdAccounts(sub.items?.data))
      // Moved up to Pro: the posts kept from the free check become real drafts (lib/free-check.ts).
      if (/pro|growth|full/i.test(plan)) await revealHeld({ stripeSubscriptionId: sub.id })
      break
    }
    case "customer.subscription.deleted": {
      // Before the row is cleared: record why they left, hold anything scheduled, tell the founders.
      await quiet("deleted", onSubscriptionDeleted(sub))
      await db.user.updateMany({
        where: { stripeSubscriptionId: sub.id },
        data: { subscriptionStatus: "cancelled", plan: "none" },
      })
      await saveAdAllowance({ stripeSubscriptionId: sub.id }, sub.id, 0)
      break
    }
    case "charge.refunded": {
      // A refunded credit pack loses what's left of it (a share of it for a partial refund).
      // Needs "charge.refunded" enabled on the Stripe webhook endpoint.
      if (sub.payment_intent) { // any charge: only one matching a credit purchase in the ledger changes anything
        try {
          const { refundCredits } = await import("@/lib/credits")
          const r = await refundCredits({ paymentIntent: sub.payment_intent as string, chargeId: sub.id, amount: sub.amount ?? 0, amountRefunded: sub.amount_refunded ?? 0 })
          if (r) console.log(`[stripe] refund removed ${r.credits} credits`, r.userId)
        } catch (e) {
          console.error("[stripe] credit refund", e instanceof Error ? e.message : e)
          return NextResponse.json({ error: "retry" }, { status: 500 })
        }
      }
      break
    }
    case "invoice.payment_succeeded": {
      await db.user.updateMany({
        // A paused plan stays paused; a plan that already ended is not switched back on by a late invoice.
        where: { stripeCustomerId: sub.customer as string, stripeSubscriptionId: { not: null }, subscriptionStatus: { notIn: ["paused", "cancelled", "canceled"] } },
        data: { subscriptionStatus: "active" },
      })
      await quiet("paid", onPaymentSucceeded(sub))
      break
    }
    case "invoice.payment_failed": {
      // Reminder emails on day 0, 3 and 7 with the update-card link, a Briefing banner, and a note
      // to the founders on day 7 (lib/retention/run.ts). Stripe's own retries fire this event
      // again; only the first failure emails here, the rest come from /api/cron/retention.
      await quiet("payment failed", onPaymentFailed(sub))
      break
    }
  }

  return NextResponse.json({ received: true })
}

async function startWork(where: { stripeCustomerId: string }) {
  try {
    const users = await db.user.findMany({ where, select: { id: true } })
    const { startFirstRun } = await import("@/lib/first-run")
    for (const u of users) await startFirstRun(u.id, "checkout")
  } catch (e) {
    console.error("[stripe] first run", e instanceof Error ? e.message : e)
  }
}

async function revealHeld(where: { stripeSubscriptionId: string }) {
  try {
    const users = await db.user.findMany({ where, select: { id: true } })
    const { revealHeldImports } = await import("@/lib/first-run")
    for (const u of users) void revealHeldImports(u.id).catch((e) => console.error("[stripe] held imports", e instanceof Error ? e.message : e))
  } catch (e) {
    console.error("[stripe] held imports", e instanceof Error ? e.message : e)
  }
}

const MARKET_NAMES: Record<string, string> = { uk: "United Kingdom", de: "Germany", fr: "France", it: "Italy", ae: "UAE (English)", ar: "UAE (Arabic)" }

// Varun, 2026-10-30: translate the report, weekly briefing and emails for a
// market only once it has its first paying customer. The first paid checkout
// that came through a market page emails the team that reminder, once per market.
async function flagFirstMarketCustomer(customerId: string, market: string | undefined) {
  if (!market || !MARKET_NAMES[market]) return
  try {
    const user = await db.user.findFirst({ where: { stripeCustomerId: customerId } })
    if (!user) return
    const seen = await db.mockActivity.count({ where: { type: "market_customer", metadata: { path: ["market"], equals: market } } })
    await logActivity(user.id, "market_customer", "New customer", `Signed up through the ${MARKET_NAMES[market]} page.`, { market })
    if (seen > 0) return
    await resend.emails.send({
      from: fromAs("Agent Winnie"),
      to: SUPPORT_EMAIL,
      subject: `🌍 First paying customer in ${MARKET_NAMES[market]}: time to translate`,
      text:
        `${user.businessName || user.email} (${user.email}) just became the first paying customer through agentwinnie.ai/${market === "ar" ? "ae/ar" : market}.\n\n` +
        `Reminder you asked for (2026-10-30): now translate the scan report, the weekly briefing and the customer emails for ${MARKET_NAMES[market]}. ` +
        `Until then this customer gets them in English.\n\nAsk Claude: "translate Agent Winnie's report, briefing and emails for ${MARKET_NAMES[market]}".`,
    })
    await noteInternal(SUPPORT_EMAIL, `First paying customer in ${MARKET_NAMES[market]}`) // a notice to us, once per market
  } catch (e) {
    console.error("[stripe] first market customer check failed", market, e)
  }
}
