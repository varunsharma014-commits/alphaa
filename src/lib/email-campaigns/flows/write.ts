// Writes one automated flow (welcome, nurture, cart, win-back…) as drafts for the owner's own email
// platform. Same rules as the monthly email (./../write.ts): facts only, no invented numbers or
// offers, no filler, no AI names, no dashes. A flow that can't be written from real facts throws
// NeedsOwnerNote and the owner is asked one question. Stored as `email_flow` rows (never as
// campaigns, so the monthly cadence is untouched). Never sent by me. Tests: scripts/test-email-flows.ts
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { voiceFor } from "@/lib/voice"
import { withQuota } from "@/lib/quotas"
import { enforce, finishEmail } from "@/lib/guardrails"
import { NeedsOwnerNote } from "../facts-rules"
import { FLOWS, type FlowId } from "./specs"
import { flowProblem, howTo, nums, OFFER, type FlowDraft } from "./rules"
import type { Prisma } from "@prisma/client"

const anthropic = claudeFor("email-flow")
const MODEL = "claude-opus-5-5"
export const EMAIL_FLOW = "email_flow"

export type { FlowDraft }
export type FlowPack = { v: 1; flow: FlowId; name: string; trigger: string; exit: string; at: string; emails: FlowDraft[]; url: string | null; howTo: string }

const Schema = z.object({
  emails: z.array(z.object({
    subject: z.string().describe("About 45 characters, at most 60. Plain, specific, no clickbait"),
    subjectB: z.string().describe("A second subject line to A/B test: a different angle, same limits"),
    preview: z.string().describe("At most 100 characters, adds to the subject"),
    paragraphs: z.array(z.string()).describe("1 to 3 short paragraphs, 40 to 120 words in total. No greeting and no sign-off"),
    button: z.string().describe("Button label, 2 to 5 words. Empty string if this email has no button"),
    ps: z.string().describe("A one or two line PS only when the brief allows one AND the facts give a real dated reason. Else empty string"),
  })),
})

export function writeFlow(...args: Parameters<typeof writeFlowUnmetered>): ReturnType<typeof writeFlowUnmetered> {
  return withQuota(args[0], "content_piece:email", () => enforce(args[0], "email", () => writeFlowUnmetered(...args), {
    texts: (p) => p.emails.flatMap((e) => [e.subject, e.subjectB, e.preview, ...e.paragraphs, e.ps ?? ""]),
    finish: (p, g) => ({ ...p, emails: p.emails.map((e, i) => (i === p.emails.length - 1 ? { ...e, paragraphs: finishEmail(e.paragraphs, g) } : e)) }),
  }))
}

/** `ownerFacts`: what the owner told me for this flow (shipping terms, a real offer…). Without a real reason for the flow's needs, it throws NeedsOwnerNote. */
async function writeFlowUnmetered(userId: string, id: FlowId, opts: { ownerFacts?: string; link?: string | null } = {}): Promise<FlowPack> {
  const spec = FLOWS[id]
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true, state: true, websiteUrl: true, voiceDescription: true } })
  if (!user) throw new Error("no user")
  const biz = user.businessName?.trim() || "our business"
  const known = await (await import("@/lib/learning/facts")).primeFacts(userId).catch(() => "")
  const voice = await voiceFor(userId).catch(() => null)
  const url = opts.link ?? (user.websiteUrl ? (/^https?:\/\//.test(user.websiteUrl) ? user.websiteUrl : `https://${user.websiteUrl}`) : null)
  const facts = [
    `BUSINESS: ${biz}`, user.businessType ? `TYPE: ${user.businessType}` : null,
    user.city?.trim() ? `CITY: ${user.city.trim()}${user.state?.trim() ? `, ${user.state.trim()}` : ""}` : null,
    user.voiceDescription?.trim() ? `ABOUT: ${user.voiceDescription.trim().slice(0, 800)}` : null,
    opts.ownerFacts?.trim() ? `THE OWNER SAYS: ${opts.ownerFacts.trim().slice(0, 1200)}` : null,
    known || null,
  ].filter(Boolean).join("\n")
  // Without anything beyond the name, a flow is filler. Ask one question instead.
  if (facts.split("\n").length < 4 && !opts.ownerFacts?.trim()) throw new NeedsOwnerNote("no_facts")
  if (spec.needs?.length && !opts.ownerFacts?.trim()) throw new NeedsOwnerNote("no_facts")
  const allowed = new Set([...nums(facts), String(new Date().getFullYear()), "1"])
  const ownerOffer = !!opts.ownerFacts && OFFER.test(opts.ownerFacts)
  const prompt = `Write the "${spec.name}" email flow for ${biz}, for its own customers. It will sit in the owner's email platform.
Trigger: ${spec.trigger}. Stops when: ${spec.exit}.
Write exactly ${spec.emails.length} emails, in order:
${spec.emails.map((e, i) => `${i + 1}. (day ${e.delayDays}) ${e.job} Ask: ${e.ask}.${e.ps ? " A PS is allowed only if the facts give a real dated reason." : " No PS."}`).join("\n")}
Rules:
- Use only the facts below. Never invent offers, discounts, prices, dates, awards, reviews, stats or results. The only numbers you may use are in the facts.
- Plain English, short sentences, one idea per email, like a person who runs the business. No dashes, no hype ("best", "leading", "act now", "limited time"). Never mention AI.
- Never open with filler ("just checking in", "thanks for choosing us"). Each email must say something specific to this business in its first sentence.
- Subjects about 45 characters. Give a second subject (subjectB) with a different angle for an A/B test.
- Add no greeting and no sign-off.
${voice ? `\nHOW THE BUSINESS SOUNDS:\n${voice}\n` : ""}
FACTS:
${facts}`
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const msg = await anthropic.messages.parse({ model: MODEL, max_tokens: 6000, output_config: { effort: "low", format: zodOutputFormat(Schema) }, messages: [{ role: "user", content: prompt }] })
      const o = msg.parsed_output
      if (!o) continue
      const why = flowProblem(spec, o.emails, allowed, ownerOffer)
      if (why) { console.warn("[email-flow] rejected draft:", why); continue }
      const emails: FlowDraft[] = o.emails.map((e, i) => ({
        key: spec.emails[i].key, delayDays: spec.emails[i].delayDays, ask: spec.emails[i].ask,
        subject: e.subject.trim().slice(0, 70), subjectB: e.subjectB.trim().slice(0, 70), preview: e.preview.trim().slice(0, 120),
        paragraphs: e.paragraphs.map((p) => p.trim()).filter(Boolean), button: e.button.trim().slice(0, 40),
        ps: spec.emails[i].ps && e.ps.trim() ? e.ps.trim().slice(0, 240) : null,
      }))
      const pack: FlowPack = { v: 1, flow: id, name: spec.name, trigger: spec.trigger, exit: spec.exit, at: new Date().toISOString(), emails, url, howTo: howTo(spec) }
      await db.mockActivity.create({ data: { userId, type: EMAIL_FLOW, title: `Wrote your ${spec.name.toLowerCase()} emails`, metadata: pack as unknown as Prisma.InputJsonValue } })
      return pack
    } catch (err) {
      console.error("[email-flow] write", err instanceof Error ? err.message : err)
    }
  }
  throw new NeedsOwnerNote("rejected")
}

export async function listFlows(userId: string, take = 20): Promise<{ id: string; pack: FlowPack }[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: EMAIL_FLOW }, orderBy: { createdAt: "desc" }, take })
  return rows.map((r) => ({ id: r.id, pack: r.metadata as unknown as FlowPack }))
}
