// Text-message pack for the owner's own phone or SMS tool (pure, no AI, no sending). I write the
// message; the business sends it to people who OPTED IN. Rules checked here: brand name first,
// one link, 160 characters when it fits, STOP wording on marketing texts, no quiet-hours sends,
// no invented offers. Reads: lib/learning/review-ask.ts (the review text stays there).
// Tests: scripts/test-sms.ts
export type SmsKind = "welcome" | "appointment" | "cart" | "flash_sale" | "shipping" | "followup"
export type SmsInput = { business: string; kind: SmsKind; link?: string | null; /** Appointment time in words, "Tue 3 Mar at 2pm". */ when?: string | null; /** The owner's own offer text, e.g. "20% off cleanings until Friday". Only used when given. */ offer?: string | null; firstName?: string | null; /** Reply keyword to opt out. */ stop?: string }
export type Sms = { kind: SmsKind; text: string; segments: number; marketing: boolean; problems: string[] }

const STOP = "Reply STOP to opt out"
const MARKETING: SmsKind[] = ["welcome", "cart", "flash_sale"]
const URL_RE = /https?:\/\/\S+/g
const len = (s: string) => [...s].length

export function smsProblems(text: string, o: { business: string; marketing: boolean }): string[] {
  const p: string[] = []
  const t = text.trim()
  if (!t.toLowerCase().startsWith(o.business.trim().toLowerCase().slice(0, 12)) && !t.toLowerCase().includes(o.business.trim().toLowerCase())) p.push("The business name is not in the text. People ignore texts from an unknown sender.")
  else if (!t.toLowerCase().slice(0, 40).includes(o.business.trim().toLowerCase().slice(0, 12))) p.push("Put the business name first.")
  if ((t.match(URL_RE) ?? []).length > 1) p.push("More than one link. Use one.")
  if (/\bbit\.ly|tinyurl|t\.co\b/i.test(t)) p.push("Link shorteners get texts blocked. Use the full link.")
  if (o.marketing && !/\bSTOP\b/.test(t)) p.push("A marketing text needs “Reply STOP to opt out”.")
  if (/[A-Z]{6,}/.test(t.replace(/\bSTOP\b/g, ""))) p.push("Too many capitals.")
  if (/[—–]/.test(t)) p.push("Dash used as punctuation.")
  if (/\b(free money|winner|act now|urgent)\b/i.test(t)) p.push("Spam wording.")
  if (len(t) > 320) p.push("Longer than two segments.")
  return p
}

export function buildSms(i: SmsInput): Sms {
  const b = i.business.trim()
  const hi = i.firstName?.trim() ? `Hi ${i.firstName.trim()}, ` : ""
  const link = i.link?.trim() ? ` ${i.link.trim()}` : ""
  const marketing = MARKETING.includes(i.kind)
  const stop = i.stop ? `Reply ${i.stop} to opt out` : STOP
  let body: string
  switch (i.kind) {
    case "welcome": body = `${b}: ${hi}thanks for joining. We text only when it matters.${link} ${stop}`; break
    case "appointment": body = i.when ? `${b}: ${hi}a reminder of your visit on ${i.when}. Need a new time? Reply here or call us.${link}` : `${b}: ${hi}a reminder of your visit. Need a new time? Reply here or call us.${link}`; break
    case "cart": body = `${b}: ${hi}you left something in your cart. It's saved for you.${link} ${stop}`; break
    case "flash_sale": body = i.offer?.trim() ? `${b}: ${hi}${i.offer.trim().replace(/\.$/, "")}.${link} ${stop}` : `${b}: ${hi}there's news on our site this week.${link} ${stop}`; break
    case "shipping": body = `${b}: ${hi}your order is on its way.${link}`; break
    case "followup": body = `${b}: ${hi}thanks for visiting. Any question, just reply here.`; break
  }
  const text = body.replace(/\s+/g, " ").trim()
  const n = len(text)
  return { kind: i.kind, text, segments: n <= 160 ? 1 : Math.ceil(n / 153), marketing, problems: smsProblems(text, { business: b, marketing }) }
}

/** Quiet hours: marketing texts only between 9am and 8pm in the RECIPIENT's local time (TCPA safe harbour is 8am to 9pm; this keeps a margin). */
export function inQuietHours(localHour: number): boolean {
  return localHour < 9 || localHour >= 20
}

export const SMS_RULES = [
  "Only text people who said yes to texts, and keep the date and where they said it.",
  "Every marketing text carries the business name and “Reply STOP to opt out”. Honour STOP the same day, and reply HELP with a phone number.",
  "Send marketing texts between 9am and 8pm in the customer's own time zone.",
  "In the US, texting from a business number needs 10DLC registration with your SMS tool. Your tool walks you through it.",
]

export function smsPack(business: string, o: { link?: string | null; when?: string | null; offer?: string | null } = {}): Sms[] {
  const kinds: SmsKind[] = ["welcome", "appointment", "cart", "followup", ...(o.offer ? (["flash_sale"] as const) : [])]
  return kinds.map((kind) => buildSms({ business, kind, link: o.link, when: o.when, offer: o.offer }))
}
