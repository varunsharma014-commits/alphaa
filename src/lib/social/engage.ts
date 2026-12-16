// Sorts incoming comments and messages into what the owner should do with each one. Pure rules,
// no sending: Winnie drafts the reply, the owner posts it. Complaints move to private. Tests:
// scripts/test-marketing-checks.ts
export type EngageKind = "lead" | "complaint" | "question" | "praise" | "spam" | "other"
export type Engage = { kind: EngageKind; reason: string; /** True when the owner should answer today. */ urgent: boolean; /** Public replies must not argue. Complaints move to a private thread. */ moveToPrivate: boolean; draft: string | null }

const SPAM = /(https?:\/\/|www\.)|\b(crypto|forex|whatsapp me|telegram|dm me for|earn \$|promote your|buy followers|guaranteed returns|sugar)\b|[\u{1F4B0}\u{1F4B8}]/iu
const LEAD = /\b(price|prices|pricing|quote|cost|how much|book|booking|available|availability|appointment|order|do you (deliver|ship|offer|do|serve)|where are you|what time|open (today|now|sunday|saturday)|can i get|interested|sign me up|phone|number)\b/i
const COMPLAINT = /\b(refund|terrible|awful|worst|rude|never again|scam|rip[- ]?off|disappointed|waste|broken|late|didn'?t (show|arrive|work|come)|still waiting|unacceptable|complain|ignored|angry|not happy|poor service)\b/i
const QUESTION = /\?\s*$|\b(how|what|when|where|why|which|can you|could you|do you)\b/i
const PRAISE = /\b(love|loved|amazing|great|awesome|best|thank|thanks|fantastic|wonderful|perfect|recommend|brilliant|excellent|beautiful)\b/i

export function classifyIncoming(text: string, ctx: { business: string; ownerName?: string | null; phone?: string | null } ): Engage {
  const t = text.trim()
  if (!t) return { kind: "other", reason: "empty", urgent: false, moveToPrivate: false, draft: null }
  // A message that is mostly a link, or a pitch, is not a customer.
  if (SPAM.test(t) && !COMPLAINT.test(t)) return { kind: "spam", reason: "A link or a pitch, not a customer. Don't reply, and hide it if it keeps coming.", urgent: false, moveToPrivate: false, draft: null }
  const sign = ctx.ownerName?.trim() ? `, ${ctx.ownerName.trim()}` : ""
  if (COMPLAINT.test(t)) return {
    kind: "complaint", reason: "A customer is unhappy. Reply once, calmly, and move it to a private message. Never argue in public.", urgent: true, moveToPrivate: true,
    draft: `I'm sorry this went wrong, and thank you for telling us. I'd like to put it right. Could you message us the details${ctx.phone ? ` or call ${ctx.phone}` : ""}? We read every one${sign}.`,
  }
  if (LEAD.test(t)) return {
    kind: "lead", reason: "Someone is asking to buy or book. Reply fast: the first business to answer wins most of the time.", urgent: true, moveToPrivate: false,
    draft: ctx.phone ? `Thanks for asking. We can help. Send us a message here or call ${ctx.phone} and we'll sort the details with you.` : `Thanks for asking. We can help. Send us a message here and we'll sort the details with you.`,
  }
  if (PRAISE.test(t) && !/\?/.test(t)) return { kind: "praise", reason: "A kind word. A short, specific thank you keeps the thread alive.", urgent: false, moveToPrivate: false, draft: `Thank you, that really made our day. We'd love to see you again.` }
  if (QUESTION.test(t)) return { kind: "question", reason: "A question. Answer it in the thread, so the next person sees the answer.", urgent: false, moveToPrivate: false, draft: null }
  return { kind: "other", reason: "No action needed.", urgent: false, moveToPrivate: false, draft: null }
}

/** Hours until the owner should have answered. Returns null when it is not late. */
export function replyLate(kind: EngageKind, hoursOld: number): string | null {
  const limit = kind === "lead" || kind === "complaint" ? 4 : 24
  return hoursOld > limit ? `Waiting ${Math.round(hoursOld)} hours. ${kind === "lead" || kind === "complaint" ? "Answer today." : "Answer when you can."}` : null
}

/** What the complaints in a batch are about. Counts only, so the owner can fix the cause. */
export function complaintCauses(texts: string[]): { cause: string; count: number }[] {
  const causes: [string, RegExp][] = [
    ["Late or missed", /\b(late|didn'?t (show|arrive|come)|still waiting|delay)/i], ["Price or billing", /\b(price|charge|bill|refund|rip[- ]?off|overcharg)/i],
    ["Quality of the work", /\b(broken|poor|awful|terrible|waste|didn'?t work|not as)/i], ["Staff or tone", /\b(rude|ignored|attitude|unprofessional)/i],
  ]
  return causes.map(([cause, re]) => ({ cause, count: texts.filter((t) => re.test(t)).length })).filter((c) => c.count > 0).sort((a, b) => b.count - a.count)
}
