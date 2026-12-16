// "What needs an answer": the engagement sorter (engage.ts) fed with what Winnie can really read:
// Google reviews with no reply and the latest web mentions (listen.ts). Social comments and DMs
// are not read in V1. Pure sorter + one DB reader. Winnie drafts; the owner posts.
// Tests: scripts/test-social-gaps.ts
import { db } from "@/lib/db"
import { classifyIncoming, replyLate, type EngageKind } from "./engage"
import { latestMentions } from "./listen"

export type AnswerItem = { id: string; source: string; who: string; text: string; kind: EngageKind; urgent: boolean; moveToPrivate: boolean; draft: string | null; why: string; late: string | null; hoursOld: number }
export type RawIncoming = { id: string; source: string; who: string; text: string; at: string; stars?: number | null }

/** Sort what came in: urgent first (complaints, leads), then oldest first. Spam and "no action" drop out. Pure. */
export function sortAnswers(rows: RawIncoming[], ctx: { business: string; ownerName?: string | null; phone?: string | null }, now = new Date()): AnswerItem[] {
  const out: AnswerItem[] = []
  for (const r of rows) {
    let c = classifyIncoming(r.text || "", ctx)
    // A low star rating is a complaint even when the words are mild.
    if (r.stars != null && r.stars <= 2 && c.kind !== "spam") c = classifyIncoming(`${r.text} not happy`, ctx)
    if (c.kind === "spam" || c.kind === "other") continue
    const hoursOld = Math.max(0, (now.getTime() - new Date(r.at).getTime()) / 36e5)
    out.push({ id: r.id, source: r.source, who: r.who, text: r.text.slice(0, 280), kind: c.kind, urgent: c.urgent, moveToPrivate: c.moveToPrivate, draft: c.draft, why: c.reason, late: replyLate(c.kind, hoursOld), hoursOld })
  }
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.hoursOld - a.hoursOld)
}

/** One line for the home screen. null = nothing waits. */
export function answerLine(a: AnswerItem[]): { title: string; text: string } | null {
  const urgent = a.filter((x) => x.urgent)
  if (!urgent.length) return null
  const complaints = urgent.filter((x) => x.kind === "complaint").length
  const leads = urgent.filter((x) => x.kind === "lead").length
  const parts = [complaints ? `${complaints} unhappy ${complaints === 1 ? "customer" : "customers"}` : "", leads ? `${leads} ${leads === 1 ? "person" : "people"} asking to buy or book` : ""].filter(Boolean)
  return { title: `${urgent.length} ${urgent.length === 1 ? "thing needs" : "things need"} your answer today`, text: `${parts.join(" and ")}. I sorted them and wrote a reply for each. You post them, so they come from you.` }
}

export async function answerQueue(userId: string, ctx: { business: string; ownerName?: string | null; phone?: string | null }): Promise<AnswerItem[]> {
  const [reviews, mentions] = await Promise.all([
    db.gmbReview.findMany({ where: { userId, reply: null, publishedAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, select: { id: true, authorName: true, rating: true, comment: true, publishedAt: true }, take: 40 }).catch(() => []),
    latestMentions(userId).catch(() => null),
  ])
  const rows: RawIncoming[] = [
    ...reviews.map((r) => ({ id: r.id, source: "Google review", who: r.authorName, text: r.comment ?? "", at: r.publishedAt.toISOString(), stars: r.rating })),
    ...(mentions?.mentions ?? []).filter((m) => m.about === "you" && m.action !== "log").map((m) => ({ id: m.url, source: m.host, who: m.host, text: `${m.title}. ${m.snippet}`, at: mentions!.at })),
  ]
  return sortAnswers(rows, ctx)
}
