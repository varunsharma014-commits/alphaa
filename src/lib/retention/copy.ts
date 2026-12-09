import { PATIENCE_LINE } from "@/lib/offer-copy"
import { DATA_KEPT_DAYS, STAY_MONTHS, STAY_PERCENT, reasonLabel, type OfferKey } from "./rules"

// Every word the retention emails say (pure: rendered by scripts/render-all-emails.tsx and the
// tests, sent by ./emails.ts). First person, plain English, no dashes, numbers only from the
// account's own rows.

export const fmtDay = (ms: number | string) => new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
const biz = (b: string | null | undefined) => b?.trim() || "your business"

export type Notice = { subject: string; preview: string; paragraphs: string[]; bullets?: string[]; button?: { label: string; url: string } | null; after?: string | null }

/** Failed payment, day 0 / 3 / 7. Day 0 uses the older PaymentFailureEmail; 3 and 7 use these words. */
export function dunningCopy(step: number, o: { business?: string | null; amount?: string | null; updateUrl: string }): Notice {
  const amount = o.amount ? ` of ${o.amount}` : ""
  if (step >= 7) {
    return {
      subject: "Last reminder: your payment still has not gone through.",
      preview: "Update your card today so your marketing does not stop.",
      paragraphs: [
        `A week ago the payment${amount} for ${biz(o.business)} was declined, and the retries since then failed too.`,
        "If the card is not updated, your plan ends and I stop the work: no new posts, no review replies, no weekly AI checks. Everything I made for you stays saved.",
        "It takes about a minute to fix.",
      ],
      button: { label: "Update the card", url: o.updateUrl },
      after: "If something else is going on, reply to this email. A real person reads it.",
    }
  }
  return {
    subject: "Your payment still has not gone through.",
    preview: "The card on file was declined again. Update it in about a minute.",
    paragraphs: [
      `The payment${amount} for ${biz(o.business)} was declined three days ago and I have not been able to collect it since.`,
      "I am still working for you. To keep it that way, update the card. Most of the time it is an expired card or a bank block.",
    ],
    button: { label: "Update the card", url: o.updateUrl },
  }
}

const CARD: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover" }
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export function cardCopy(o: { business?: string | null; brand: string; last4: string; expMonth: number; expYear: number; updateUrl: string }): Notice {
  return {
    subject: "Your card ends soon.",
    preview: `The card ending ${o.last4} stops working at the end of ${MONTHS[o.expMonth - 1]}.`,
    paragraphs: [
      `The ${CARD[o.brand] ?? "card"} ending ${o.last4} that pays for ${biz(o.business)} stops working at the end of ${MONTHS[o.expMonth - 1]} ${o.expYear}.`,
      "Add the new card now and nothing is interrupted.",
    ],
    button: { label: "Update the card", url: o.updateUrl },
  }
}

export function pauseReminderCopy(o: { business?: string | null; resumesAt: number; billingUrl: string }): Notice {
  return {
    subject: `Your plan starts again on ${fmtDay(o.resumesAt)}.`,
    preview: "Your pause ends in 3 days. Nothing to do if you are ready.",
    paragraphs: [
      `The pause on ${biz(o.business)} ends on ${fmtDay(o.resumesAt)}. I start working again that day and your card is charged as usual at your next billing date.`,
      "Everything is where you left it: your voice, your drafts and your AI check history.",
      "Not ready yet? You can cancel before then in Plan & billing.",
    ],
    button: { label: "Open Plan & billing", url: o.billingUrl },
  }
}

export function cancelConfirmCopy(o: { business?: string | null; endsAt: number | null; billingUrl: string }): Notice {
  return {
    subject: o.endsAt ? `Your plan ends on ${fmtDay(o.endsAt)}.` : "Your plan is set to end.",
    preview: "You will not be charged again. You can change your mind until then.",
    paragraphs: [
      o.endsAt ? `I have set the plan for ${biz(o.business)} to end on ${fmtDay(o.endsAt)}. You will not be charged again, and I keep working until that day.` : `I have set the plan for ${biz(o.business)} to end. You will not be charged again.`,
      `After it ends I stop new work. Anything already published stays live, and I keep your data for ${DATA_KEPT_DAYS} days in case you come back.`,
      "Changed your mind? One tap puts everything back.",
    ],
    button: { label: "Keep my plan", url: o.billingUrl },
  }
}

/** Win-back, day 30 / 60 / 90 after the plan ended. `changes` and `saved` are real lists; empty ones are left out. */
export function winbackCopy(step: number, o: { business?: string | null; plan?: string | null; changes: string[]; saved: string[]; backUrl: string }): { subject: string; preview: string; blocks: ({ kind: "p"; text: string } | { kind: "bullets"; items: string[] })[]; cta: { label: string; href: string }; after?: string } {
  const blocks: ({ kind: "p"; text: string } | { kind: "bullets"; items: string[] })[] = []
  const when = step >= 90 ? "three months" : step >= 60 ? "two months" : "a month"
  blocks.push({ kind: "p", text: `It has been ${when} since the plan for ${biz(o.business)} ended.` })
  if (o.changes.length) {
    blocks.push({ kind: "p", text: "Here is what changed since you left:" })
    blocks.push({ kind: "bullets", items: o.changes })
  }
  if (o.saved.length) {
    blocks.push({ kind: "p", text: "Your work is still saved:" })
    blocks.push({ kind: "bullets", items: o.saved })
  }
  blocks.push({ kind: "p", text: step >= 90 ? "This is my last note. If you want to start again, everything comes back the moment you do." : "If you start again, everything comes back as you left it and I pick up the same day." })
  return {
    subject: step >= 90 ? "My last note about your Agent Winnie account." : o.changes.length ? "What changed since you left." : "Your work is still here.",
    preview: o.changes.length ? o.changes[0] : "Everything I made for you is still saved.",
    blocks,
    cta: { label: "Pick up where you left off", href: o.backUrl },
    after: PATIENCE_LINE,
  }
}

// ── Notes to the founders ────────────────────────────────────────────────────

export type AccountLine = { business: string | null; email: string; plan: string; daysIn: number; website?: string | null }
const who = (a: AccountLine) => `${a.business || a.website || a.email} (${a.email}), ${a.plan}, day ${a.daysIn}`
const OFFER_TEXT: Record<OfferKey | "annual", string> = { discount: `${STAY_PERCENT}% off the next ${STAY_MONTHS} months`, pause: "a pause", downgrade: "the move to Starter", annual: "yearly billing" }

export function founderCopy(kind: "reason" | "offer" | "cancel" | "cancel_stripe" | "undo" | "ended" | "dunning7" | "reactivated", a: AccountLine, o: { reason?: string | null; note?: string | null; offer?: OfferKey | "annual"; months?: number; endsAt?: number | null; summary?: string[]; amount?: string | null } = {}): { subject: string; lines: string[] } {
  const name = a.business || a.website || a.email
  const reason = o.reason ? [`Reason: ${reasonLabel(o.reason)}${o.note ? `. "${o.note}"` : ""}`] : []
  const summary = o.summary?.length ? ["", "Account so far:", ...o.summary.map((s) => `- ${s}`)] : []
  switch (kind) {
    case "reason": return { subject: `Cancel started: ${name}`, lines: [who(a), ...reason, "They are on the offer screen now. Nothing has been cancelled yet.", ...summary] }
    case "offer": return { subject: `Stayed: ${name} took ${OFFER_TEXT[o.offer ?? "discount"]}`, lines: [who(a), ...reason, `Accepted: ${OFFER_TEXT[o.offer ?? "discount"]}${o.months ? ` (${o.months} month${o.months === 1 ? "" : "s"})` : ""}.`] }
    case "cancel": return { subject: `Cancelled: ${name}${o.endsAt ? ` (ends ${fmtDay(o.endsAt)})` : ""}`, lines: [who(a), ...reason, o.endsAt ? `Ends ${fmtDay(o.endsAt)}. They can undo it until then.` : "Set to end.", ...summary] }
    case "cancel_stripe": return { subject: `Cancelled in Stripe: ${name}${o.endsAt ? ` (ends ${fmtDay(o.endsAt)})` : ""}`, lines: [who(a), "Cancelled outside the app (Stripe's page), so there is no reason on file.", ...summary] }
    case "undo": return { subject: `Changed their mind: ${name} is staying`, lines: [who(a), "They undid the cancel. The plan carries on."] }
    case "ended": return { subject: `Plan ended: ${name}`, lines: [who(a), ...reason, "Work has stopped. Win-back emails go out at day 30, 60 and 90 unless they unsubscribe or come back.", ...summary] }
    case "dunning7": return { subject: `Payment failing for 7 days: ${name}`, lines: [who(a), `The charge${o.amount ? ` of ${o.amount}` : ""} has failed for a week. They got the reminders on day 0, 3 and 7. A personal note may save this one.`] }
    case "reactivated": return { subject: `Came back: ${name}`, lines: [who(a), "A former customer started a plan again. Their data was kept, so everything is back."] }
  }
}
