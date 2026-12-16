// The pure rules for a written flow (no DB, no AI): what makes a flow draft unusable, and the one
// paragraph that tells the owner how to wire it in their own email platform. Tests: scripts/test-email-flows.ts
import { fillerIn } from "../facts-rules"
import { checkEmail, fixes } from "../qa"
import type { FlowSpec } from "./specs"

export type FlowDraft = { subject: string; subjectB: string; preview: string; paragraphs: string[]; button: string; ps: string | null; key: string; delayDays: number; ask: string }
type Written = { subject: string; subjectB: string; preview: string; paragraphs: string[]; button: string; ps?: string | null }

export const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."))
const BANNED = /\b(best|#1|number one|leading|world[- ]class|guarantee[ds]?|act now|limited time|don[’']t miss|chatgpt|gemini|perplexity|claude)\b/i
export const OFFER = /[$€£]\s?\d|\d+\s?%|\b\d+\s?off\b|\b(discount|coupon|promo code|for free|free (gift|consultation|consult|trial|shipping|session|estimate|quote|check))\b/i

/** Why a written flow can't be used (null = fine). Pure: tested offline. `allowed` = numbers in the facts; `ownerOffer` = the owner gave an offer. */
export function flowProblem(spec: FlowSpec, emails: Written[], allowed: Set<string>, ownerOffer = false): string | null {
  if (emails.length !== spec.emails.length) return `needs ${spec.emails.length} emails, got ${emails.length}`
  for (let i = 0; i < emails.length; i++) {
    const e = emails[i]
    const all = [e.subject, e.subjectB, e.preview, e.button, e.ps ?? "", ...e.paragraphs].join(" ")
    const words = e.paragraphs.join(" ").split(/\s+/).filter(Boolean).length
    if (!e.paragraphs.length || words < 25 || words > 180) return `email ${i + 1} length`
    if (BANNED.test(all)) return `email ${i + 1} banned word`
    if (/[—–]/.test(all)) return `email ${i + 1} dash`
    if (/\[[^\]]+\]|\{\{|\}\}/.test(all)) return `email ${i + 1} placeholder`
    const f = fillerIn(all); if (f) return `email ${i + 1} filler ${f}`
    const bad = nums(all).find((n) => !allowed.has(n)); if (bad) return `email ${i + 1} number ${bad}`
    if (!ownerOffer && OFFER.test(all)) return `email ${i + 1} offer`
    if (spec.emails[i].ask !== "none" && spec.emails[i].ask !== "reply" && !e.button.trim()) return `email ${i + 1} needs a button`
    if (e.subject.trim().toLowerCase() === e.subjectB.trim().toLowerCase()) return `email ${i + 1} subjects are the same`
    if (fixes(checkEmail({ subject: e.subject, paragraphs: e.paragraphs, hasUnsubscribe: true, hasAddress: true })).length) return `email ${i + 1} qa`
  }
  return null
}

/** One plain paragraph the owner follows in their own platform. */
export function howTo(spec: FlowSpec): string {
  const steps = spec.emails.map((e, i) => `Email ${i + 1}: ${e.delayDays <= 0 && e.delayDays > -0.01 ? "straight away" : e.delayDays < 0 ? `${Math.abs(e.delayDays)} day before` : e.delayDays < 1 ? "about an hour later" : `${e.delayDays} days later`}`).join(", ")
  return `In your email platform, make an automation that starts when: ${spec.trigger.toLowerCase()}. Add the emails in order (${steps}). Stop it when: ${spec.exit.toLowerCase()}. Send half the audience each subject line to see which wins.`
}

