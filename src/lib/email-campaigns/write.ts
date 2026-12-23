// Writes one customer email in the owner's voice. Facts only: the business profile, the owner's
// own note for this email, pages that really exist on their site, the next date on their calendar,
// what customers praise in reviews and the services they confirmed (./facts.ts). A draft is
// rejected (one retry) if it uses a number, price or offer that isn't in the facts, names another
// AI, uses hype words or opens with filler ("we wanted to check in"). There is NO filler template
// (owner, 2026-12-01): with no real reason to open, or two rejected drafts, the writer throws
// NeedsOwnerNote and the owner is asked ONE question instead (./facts-rules.ts).
import { draftProblem } from "@/lib/email-os/client"
import { withQuota } from "@/lib/quotas"
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { voiceFor } from "@/lib/voice"
import { enforce, finishEmail } from "@/lib/guardrails"
import type { Campaign } from "./store"
import { emailAngles, publishedPosts } from "./facts"
import { angleLines, enoughFacts, fillerIn, leadAngle, NeedsOwnerNote } from "./facts-rules"

const anthropic = claudeFor("email-campaign")
const MODEL = "claude-opus-5-5"

const Schema = z.object({
  subject: z.string().describe("Subject line, at most 60 characters, plain, no clickbait, no emoji unless the voice uses them"),
  preview: z.string().describe("Inbox preview text, at most 100 characters, adds to the subject"),
  paragraphs: z.array(z.string()).describe("2 to 4 short paragraphs, 70 to 150 words in total. No greeting (I add 'Hi <name>,') and no sign-off (I add it)."),
  link: z.number().int().describe("Index of the LINK the button should open"),
  button: z.string().describe("Button label, 2 to 5 words"),
})

type Link = { label: string; url: string }

const host = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "")
const withHttps = (u: string) => (/^https?:\/\//.test(u) ? u : `https://${u}`)
const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."))
const BANNED = /\b(best|#1|number one|leading|world[- ]class|guarantee[ds]?|act now|limited time|don[’']t miss|chatgpt|gemini|perplexity|claude)\b/i

/** writeCampaign, counted against the brand's plan quota (content_piece:email; lib/quotas.ts). Throws a QuotaError when out. */
export function writeCampaign(...args: Parameters<typeof writeCampaignUnmetered>): ReturnType<typeof writeCampaignUnmetered> {
  // Brand guardrails (lib/guardrails.ts): banned words rejected + one retry, the email disclaimer as the last paragraph.
  return withQuota(args[0], "content_piece:email", () => enforce(args[0], "email", () => writeCampaignUnmetered(...args), {
    texts: (c) => [c.subject, c.preview, ...c.paragraphs, c.cta?.label ?? ""],
    finish: (c, g) => ({ ...c, paragraphs: finishEmail(c.paragraphs, g) }),
  }))
}

/** `link`: the page this email is about (Repurpose a blog post, lib/repurpose.ts): the button always opens it. `context`: that page's own words (facts the email may use). */
async function writeCampaignUnmetered(userId: string, opts: { topic?: string; avoid?: string[]; link?: { label: string; url: string }; context?: string; numbersFrom?: string } = {}): Promise<Omit<Campaign, "v" | "status">> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true, state: true, websiteUrl: true, voiceDescription: true } })
  if (!user) throw new Error("no user")
  const biz = user.businessName?.trim() || "our business"
  const links: Link[] = []
  if (opts.link && /^https:\/\//.test(opts.link.url)) links.push({ label: opts.link.label.slice(0, 140), url: opts.link.url })
  if (user.websiteUrl) links.push({ label: "Your website (homepage)", url: withHttps(user.websiteUrl) })
  for (const p of await publishedPosts(userId).catch(() => [])) if (links.length < 5 && !links.some((l) => l.url === p.url)) links.push({ label: `Blog post: ${p.title}`, url: p.url })
  const voice = await voiceFor(userId).catch(() => null)
  const topic = opts.topic?.trim().slice(0, 600) || undefined
  // The real material: no reason to open = no email. The owner is asked one question instead.
  const angles = await emailAngles(userId, { topic, context: opts.context, linkLabel: opts.link?.label })
  if (!enoughFacts(angles)) throw new NeedsOwnerNote("no_facts")
  const lead = leadAngle(angles)
  const known = await (await import("@/lib/learning/facts")).primeFacts(userId)
  const facts = [
    `BUSINESS: ${biz}`,
    user.businessType ? `TYPE: ${user.businessType}` : null,
    user.city?.trim() ? `CITY: ${user.city.trim()}${user.state?.trim() ? `, ${user.state.trim()}` : ""}` : null,
    user.voiceDescription?.trim() ? `ABOUT (the owner's description): ${user.voiceDescription.trim().slice(0, 800)}` : null,
    ...angleLines(angles),
    // What the owner confirmed about the business (lib/learning/facts.ts): usable facts, and their numbers are allowed.
    known || null,
    links.length ? `LINKS:\n${links.map((l, i) => `${i}: ${l.label} ${l.url}`).join("\n")}` : null,
  ].filter(Boolean).join("\n")
  const year = new Date().getFullYear()
  // numbersFrom: the full linked page (already checked against the facts) may lend its numbers too.
  const allowed = new Set([...nums(facts), ...nums(opts.numbersFrom ?? ""), String(year), String(year + 1), "24/7", "1"])

  const prompt = `Write one short email from ${biz} to its own past customers.
Goal: give them one real reason to open it and to come back or get in touch. ${topic ? "Build it around the owner's note." : lead?.kind === "page" ? "Build it around the page this email is about." : lead?.kind === "season" ? "Build it around the date coming up on the calendar: what it means for a customer of this business, and what to do before it. State the date exactly as given." : lead?.kind === "post" ? "Build it around the article they just published: the one thing a customer learns from it. The button opens it." : "Build it around what customers praise in their reviews, as the reason to come back. Say customers often mention it; never quote a customer or give a count."}
The subject line and the first sentence carry that reason. A customer must learn something specific about ${biz} from the first sentence.
Rules:
- Never open with filler: no "we wanted to check in", "just checking in", "thanks for choosing us", "a quick hello", "we're here whenever you need us", "hope you're well".
- Name what the business offers only from the facts below.
- Use only the facts below. Never invent offers, discounts, prices, dates, awards, reviews, stats or results. The only numbers you may use are ones in the facts.
- Write like a person who runs the business, not an ad. Plain English, short sentences, no dashes, no hype words ("best", "leading", "act now", "limited time").
- Never mention AI, ChatGPT or any AI tool.
${opts.avoid?.length ? `- Don't repeat these recent subjects or their angle: ${opts.avoid.map((s) => `"${s}"`).join(", ")}\n` : ""}${voice ? `\nHOW THE BUSINESS SOUNDS:\n${voice}\n` : ""}
FACTS:
${facts}`

  const check = (o: z.infer<typeof Schema>): string | null => {
    const all = [o.subject, o.preview, o.button, ...o.paragraphs].join(" ")
    if (!o.paragraphs.length || o.paragraphs.length > 5) return "paragraphs"
    const words = o.paragraphs.join(" ").split(/\s+/).length
    if (words < 40 || words > 200) return "length"
    if (o.subject.length > 80 || !o.subject.trim()) return "subject"
    if (BANNED.test(all)) return "banned"
    if (/[—–]/.test(all)) return "dash"
    if (/\[[^\]]+\]/.test(all)) return "placeholder"
    if (fillerIn(all)) return `filler ${fillerIn(all)}`
    const badNum = nums(all).find((n) => !allowed.has(n))
    if (badNum) return `number ${badNum}`
    const offer = /[$€£]\s?\d|\d+\s?%|\b\d+\s?off\b|\b(discount|coupon|promo code|for free|free (gift|consultation|consult|trial|shipping|session|estimate|quote|check))\b/i.exec(all)
    if (offer && !(topic && /[$€£%]|off|discount|coupon|promo|free/i.test(topic))) return `offer ${offer[0]}`
    return null
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const msg = await anthropic.messages.parse({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(Schema) },
        messages: [{ role: "user", content: prompt }],
      })
      const o = msg.parsed_output
      if (!o) continue
      const why = check(o) ?? draftProblem({ subject: o.subject, preview: o.preview, paragraphs: o.paragraphs, cta: links[0] ? { label: o.button, url: (links[o.link] ?? links[0]).url } : undefined }, biz)
      if (why) { console.warn("[email-campaign] rejected draft:", why); continue }
      const link = opts.link && links[0]?.url === opts.link.url ? links[0] : links[o.link] ?? links[0]
      return {
        subject: o.subject.trim().slice(0, 80),
        preview: o.preview.trim().slice(0, 120),
        paragraphs: o.paragraphs.map((p) => p.trim()).filter(Boolean),
        cta: link ? { label: o.button.trim().slice(0, 40) || "Visit us", url: link.url } : undefined,
        topic,
      }
    } catch (err) {
      console.error("[email-campaign] write", err instanceof Error ? err.message : err)
    }
  }
  // Two drafts rejected: never a filler template. The owner's own line gives me something real to write from.
  throw new NeedsOwnerNote("rejected")
}
