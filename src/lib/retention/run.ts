import { db } from "@/lib/db"
import type { User } from "@prisma/client"
import { sendPaymentFailureEmail } from "@/lib/email"
import { formatCharge } from "@/emails/PaymentFailureEmail"
import { isReviewer } from "@/lib/email-gate"
import { isTestBrand } from "@/lib/email-rules"
import { isEmailSuppressed } from "@/lib/unsubscribe"
import { track } from "@/lib/track"
import { allRetention, getRetention, updateRetention } from "./store"
import { subFacts } from "./stripe"
import { billingUrl, founderNote, sendNotice, sendWinback } from "./emails"
import { cardCopy, dunningCopy, pauseReminderCopy } from "./copy"
import { cardExpiringSoon, cardKey, cancelScheduled, dunningDue, pauseLive, pauseTick, winbackDue, DAY, type RetentionState } from "./rules"

// What Stripe's webhook and the hourly /api/cron/retention do with the retention state:
// cancel scheduled / undone, plan ended (win-back starts), failed payment (reminders on day 0, 3
// and 7), paid again, pause start / reminder / end, the card heads-up. All idempotent: every step
// is recorded in the brand's retention row before the next one can run.

type SubEvent = { id: string; status: string; cancel_at_period_end?: boolean | null; cancel_at?: number | null; pause_collection?: { resumes_at?: number | null } | null; items?: { data?: { current_period_end?: number | null }[] } | null }

const brandsOn = (subId: string) => db.user.findMany({ where: { stripeSubscriptionId: subId } })

/** What User.subscriptionStatus should read for this subscription event ("paused" while a pause is running). */
export async function statusFor(sub: SubEvent): Promise<string> {
  if (!sub.pause_collection) return sub.status
  const users = await brandsOn(sub.id)
  for (const u of users) {
    const s = await getRetention(u.id)
    if (pauseTick(s.pause, Date.now()).status === "paused") return "paused"
  }
  return sub.status
}

/** customer.subscription.updated: a cancel scheduled or undone outside the app, a pause that ended. */
export async function onSubscriptionUpdated(sub: SubEvent): Promise<void> {
  const users = await brandsOn(sub.id)
  const ending = !!sub.cancel_at_period_end || !!sub.cancel_at
  const end = sub.cancel_at ?? sub.items?.data?.[0]?.current_period_end ?? null
  for (const u of users) {
    const before = await getRetention(u.id)
    const now = Date.now()
    const had = cancelScheduled(before.cancel, now)
    if (ending && !had) {
      // Cancelled on Stripe's own page: no reason on file.
      await updateRetention(u.id, (s) => { s.cancel = { at: new Date().toISOString(), endsAt: end ? new Date(end * 1000).toISOString() : null, reason: null, via: "stripe" } })
      void track(u.id, "cancel_confirmed", { via: "stripe" })
      void founderNote(u.id, "cancel_stripe", { endsAt: end ? end * 1000 : null, withSummary: true })
    } else if (!ending && had) {
      await updateRetention(u.id, (s) => { if (s.cancel && !s.cancel.undoneAt) s.cancel.undoneAt = new Date().toISOString() })
      if (before.cancel?.via !== "app" || !before.cancel?.undoneAt) void track(u.id, "cancel_undone", { via: "stripe" })
    }
    // Stripe lifted the pause (its own schedule, or the dashboard).
    if (!sub.pause_collection && pauseLive(before.pause, now) && now >= Date.parse(before.pause!.startsAt)) {
      await updateRetention(u.id, (s) => { if (s.pause && !s.pause.endedAt) { s.pause.endedAt = new Date().toISOString(); s.pause.endedBy = "schedule" } })
      void track(u.id, "pause_resumed", { by: "schedule" })
    }
  }
}

/** customer.subscription.deleted: the plan is over. Scheduled work is held, win-back starts. Call BEFORE the row is cleared. */
export async function onSubscriptionDeleted(sub: SubEvent): Promise<void> {
  const users = await brandsOn(sub.id)
  for (const u of users) {
    const before = await getRetention(u.id)
    if (before.churn && !before.churn.reactivatedAt && Date.now() - Date.parse(before.churn.at) < DAY) continue // the same event again
    const reason = before.cancel && !before.cancel.undoneAt ? before.cancel.reason : null
    await updateRetention(u.id, (s) => {
      s.churn = { at: new Date().toISOString(), plan: u.plan, reason, sent: [] }
      s.dunning = s.dunning && !s.dunning.resolvedAt ? { ...s.dunning, resolvedAt: new Date().toISOString() } : s.dunning
      if (s.pause && !s.pause.endedAt) { s.pause.endedAt = new Date().toISOString(); s.pause.endedBy = "cancelled" }
    })
    await holdScheduled(u.id)
    void track(u.id, "plan_ended", { plan: u.plan, reason })
    void founderNote(u.id, "ended", { reason, note: before.cancel?.note, withSummary: true })
  }
}

/** A plan started on an account that had left: stop the win-back, tell the founders. Data was never removed. */
export async function onActivated(userIds: string[]): Promise<void> {
  for (const id of userIds) {
    const s = await getRetention(id)
    if (!s.churn || s.churn.reactivatedAt) continue
    await updateRetention(id, (x) => { if (x.churn) x.churn.reactivatedAt = new Date().toISOString(); x.cancel = null })
    void track(id, "reactivated")
    void founderNote(id, "reactivated")
  }
}

type Invoice = { id?: string | null; customer?: string | { id: string } | null; amount_due?: number | null; currency?: string | null; next_payment_attempt?: number | null; billing_reason?: string | null }
const custId = (i: Invoice) => (typeof i.customer === "string" ? i.customer : i.customer?.id) ?? null
// The currency Stripe charged (EUR, GBP, AED customers too), never a bare "$".
const money = (cents: number | null | undefined, cur: string | null | undefined) => (cents ? formatCharge(cents, cur) : null)

/** invoice.payment_failed: start (or continue) the reminders. Stripe's retries fire this again; only step 0 of a new failure emails here. */
export async function onPaymentFailed(inv: Invoice): Promise<void> {
  const customer = custId(inv)
  if (!customer) return
  const users = await db.user.findMany({ where: { stripeCustomerId: customer } })
  for (const u of users) {
    const s = await updateRetention(u.id, (x) => {
      if (!x.dunning || x.dunning.resolvedAt) x.dunning = { failedAt: new Date().toISOString(), invoiceId: inv.id ?? null, amount: money(inv.amount_due, inv.currency), sent: [] }
    })
    if (s.dunning && s.dunning.sent.length === 0) void track(u.id, "payment_failed", { amount: s.dunning.amount })
    await runDunning(u, s, { retryAt: inv.next_payment_attempt ? inv.next_payment_attempt * 1000 : null })
  }
}

/** invoice.payment_succeeded: the reminders stop. */
export async function onPaymentSucceeded(inv: Invoice): Promise<void> {
  const customer = custId(inv)
  if (!customer) return
  const users = await db.user.findMany({ where: { stripeCustomerId: customer }, select: { id: true } })
  for (const u of users) {
    const s = await getRetention(u.id)
    if (!s.dunning || s.dunning.resolvedAt) continue
    await updateRetention(u.id, (x) => { if (x.dunning && !x.dunning.resolvedAt) x.dunning.resolvedAt = new Date().toISOString() })
    void track(u.id, "payment_recovered")
  }
}

/** Send the reminder that is due (day 0, 3 or 7), once. The step is recorded only when the email went out. */
export async function runDunning(u: User, s: RetentionState, o: { retryAt?: number | null; dryRun?: boolean } = {}): Promise<number | null> {
  const due = dunningDue(s.dunning, Date.now())
  if (!due) return null
  if (o.dryRun) return due.step
  let sent = false
  if (due.step === 0) {
    sent = await sendPaymentFailureEmail(u.email, {
      firstName: u.fullName?.trim().split(/\s+/)[0] || null,
      businessName: u.businessName?.trim() || null,
      amount: s.dunning?.amount ?? "your plan",
      retryDate: o.retryAt ? new Date(o.retryAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null,
      updateUrl: billingUrl(),
    }).then(() => true, (e) => { console.error("[retention] payment email", e instanceof Error ? e.message : e); return false })
  } else {
    sent = await sendNotice(u, "payment", dunningCopy(due.step, { business: u.businessName, amount: s.dunning?.amount, updateUrl: billingUrl() }))
  }
  if (!sent) return null
  await updateRetention(u.id, (x) => { if (x.dunning) { x.dunning.sent = [...x.dunning.sent, due.step]; if (due.founder) x.dunning.founderAt = new Date().toISOString() } })
  if (due.founder) void founderNote(u.id, "dunning7", { amount: s.dunning?.amount })
  return due.step
}

/** Nothing goes out for a brand whose plan is paused or over: scheduled items go back to waiting. */
export async function holdScheduled(userId: string): Promise<number> {
  let n = 0
  try {
    const g = await db.gbpPost.updateMany({ where: { userId, status: "scheduled" }, data: { status: "draft" } })
    n += g.count
    const { listPosts, savePost } = await import("@/lib/social/store")
    for (const p of await listPosts(userId, 100)) {
      if (p.status !== "scheduled") continue
      p.status = "draft"
      await savePost(userId, p)
      n++
    }
    const { holdSitePost } = await import("@/lib/workspace/site-posts")
    const site = await db.mockActivity.findMany({ where: { userId, type: "post_draft", metadata: { path: ["status"], equals: "scheduled" } }, select: { id: true } })
    for (const d of site) if ((await holdSitePost(userId, d.id, "stop")).ok) n++
  } catch (e) {
    console.error("[retention] hold scheduled", userId, e instanceof Error ? e.message : e)
  }
  return n
}

export type TickResult = { pauses: number; reminders: number; dunning: number; cards: number; winback: number; held: number; notes: string[] }

/** The hourly pass over every brand with retention state (and, weekly per brand, the card check). */
export async function retentionTick(o: { dryRun?: boolean } = {}): Promise<TickResult> {
  const out: TickResult = { pauses: 0, reminders: 0, dunning: 0, cards: 0, winback: 0, held: 0, notes: [] }
  const now = Date.now()
  const states = await allRetention()
  const users = states.size ? await db.user.findMany({ where: { id: { in: [...states.keys()] } } }) : []
  const skip = (u: User) => isReviewer(u.email) || isTestBrand({ name: u.businessName, url: u.websiteUrl })

  for (const u of users) {
    const s = states.get(u.id)!
    try {
      // Pause: work stops when the paid period ends, starts again when the pause is over.
      const t = pauseTick(s.pause, now)
      if (s.pause && !s.pause.endedAt && u.stripeSubscriptionId?.startsWith("sub_")) {
        if (t.status === "paused" && u.subscriptionStatus === "active") {
          out.pauses++
          if (!o.dryRun) { await db.user.update({ where: { id: u.id }, data: { subscriptionStatus: "paused" } }); out.held += await holdScheduled(u.id) }
        }
        if (t.remind) {
          out.reminders++
          if (!o.dryRun && (await sendNotice(u, "billing_notice", pauseReminderCopy({ business: u.businessName, resumesAt: Date.parse(s.pause.resumesAt), billingUrl: billingUrl() })))) {
            await updateRetention(u.id, (x) => { if (x.pause) x.pause.remindedAt = new Date().toISOString() })
          }
        }
        if (t.end) {
          out.pauses++
          if (!o.dryRun) {
            await updateRetention(u.id, (x) => { if (x.pause && !x.pause.endedAt) { x.pause.endedAt = new Date().toISOString(); x.pause.endedBy = "schedule" } })
            await db.user.updateMany({ where: { id: u.id, subscriptionStatus: "paused" }, data: { subscriptionStatus: "active" } })
            void track(u.id, "pause_resumed", { by: "schedule" })
          }
        }
      }
      // Failed payment: day 3 and day 7 (day 0 went out with the webhook).
      if (s.dunning && !s.dunning.resolvedAt && ["past_due", "unpaid"].includes(u.subscriptionStatus)) {
        const step = await runDunning(u, s, { dryRun: o.dryRun })
        if (step !== null) { out.dunning++; out.notes.push(`dunning day ${step}: ${u.id}`) }
      }
      // Win-back: day 30, 60, 90 after the plan ended; stops when they come back or unsubscribe.
      const paying = !!u.stripeSubscriptionId && ["active", "trialing", "past_due", "paused"].includes(u.subscriptionStatus)
      if (s.churn && !s.churn.reactivatedAt && !s.churn.stoppedAt && !skip(u)) {
        const step = winbackDue(s.churn, now, { paying })
        if (step !== null) {
          if (await isEmailSuppressed(u.email)) {
            if (!o.dryRun) await updateRetention(u.id, (x) => { if (x.churn) x.churn.stoppedAt = new Date().toISOString() })
          } else {
            const r = await sendWinback(u, s.churn, step, o.dryRun)
            if (r === "sent") {
              out.winback++
              out.notes.push(`win-back day ${step}: ${u.id}`)
              if (!o.dryRun) await updateRetention(u.id, (x) => { if (x.churn) x.churn.sent = [...x.churn.sent, step] })
            }
          }
        }
      }
    } catch (e) {
      console.error("[retention] tick", u.id, e instanceof Error ? e.message : e)
    }
  }

  // Card ending this month or next: one heads-up per card. Stripe is read once a week per paying brand.
  const paying = await db.user.findMany({ where: { subscriptionStatus: "active", stripeSubscriptionId: { startsWith: "sub_" } } })
  for (const u of paying) {
    if (skip(u)) continue
    const s = states.get(u.id) ?? {}
    if (s.cardCheckedAt && now - Date.parse(s.cardCheckedAt) < 7 * DAY) continue
    if (cancelScheduled(s.cancel, now)) continue
    try {
      if (o.dryRun) continue
      const f = await subFacts(u.stripeSubscriptionId)
      if (!f) continue
      const key = f.card ? cardKey(f.card) : null
      const due = !!f.card && cardExpiringSoon(f.card.expMonth, f.card.expYear, now) && !(s.cardNotices ?? []).includes(key!)
      const sent = due ? await sendNotice(u, "billing_notice", cardCopy({ business: u.businessName, ...f.card!, updateUrl: billingUrl() })) : false
      if (sent) out.cards++
      await updateRetention(u.id, (x) => { x.cardCheckedAt = new Date().toISOString(); if (sent && key) x.cardNotices = [...(x.cardNotices ?? []), key].slice(-10) })
    } catch (e) {
      console.error("[retention] card check", u.id, e instanceof Error ? e.message : e)
    }
  }
  return out
}
