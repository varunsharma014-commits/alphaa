import { db } from "@/lib/db"

// "What you would lose", in the owner's real numbers (cancel step 1, the founders' cancel email,
// the win-back emails). Counts only, straight from the rows; a number I can't read is null and
// the screen leaves that line out. Nothing is estimated.

export type Trend = { first: { named: number; answers: number; at: string }; latest: { named: number; answers: number; at: string }; checks: number }
export type Loss = {
  since: string
  /** Blog posts, Google updates and social posts I wrote. */
  written: number
  published: number
  reviewsReplied: number
  aiChecks: number
  /** Finished work waiting for their OK right now. */
  waiting: number | null
  voice: boolean
  trend: Trend | null
}

const NAMED = /named in (\d+) of (\d+) answers/

/** First and newest weekly question check ("named in X of Y answers"), from the rows' own titles. */
export async function answerTrend(userId: string): Promise<Trend | null> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "question_scan" }, orderBy: { createdAt: "asc" }, select: { title: true, createdAt: true } })
  const pts = rows.map((r) => ({ m: NAMED.exec(r.title), at: r.createdAt })).filter((p) => p.m).map((p) => ({ named: Number(p.m![1]), answers: Number(p.m![2]), at: p.at.toISOString() }))
  if (!pts.length) return null
  return { first: pts[0], latest: pts[pts.length - 1], checks: pts.length }
}

/** "named in 2 of 40 answers in my first check, 5 of 40 in the newest" or null with under two checks. */
export function trendLine(t: Trend | null): string | null {
  if (!t) return null
  if (t.checks < 2) return `I have run 1 weekly check so far: AI named you in ${t.latest.named} of ${t.latest.answers} answers.`
  return `In my first check AI named you in ${t.first.named} of ${t.first.answers} answers. In the newest one it was ${t.latest.named} of ${t.latest.answers}, after ${t.checks} weekly checks.`
}

export async function lossFor(user: { id: string; createdAt: Date }): Promise<Loss> {
  const userId = user.id
  const count = (type: string | string[]) => db.mockActivity.count({ where: { userId, type: Array.isArray(type) ? { in: type } : type } })
  const [drafts, social, gbp, gbpPosted, socialOut, sitePublished, reviews, scans, audits, voiceRow, trend, waiting] = await Promise.all([
    count("post_draft"),
    count("social_post"),
    db.gbpPost.count({ where: { userId } }),
    db.gbpPost.count({ where: { userId, status: "posted" } }),
    count("social_published"),
    db.mockActivity.count({ where: { userId, type: "post_draft", metadata: { path: ["status"], equals: "published" } } }),
    count("review_reply"),
    count("question_scan"),
    db.audit.count({ where: { userId } }),
    db.mockActivity.findFirst({ where: { userId, type: "voice_learned" }, select: { id: true } }),
    answerTrend(userId).catch(() => null),
    waitingCount(userId),
  ])
  return {
    since: user.createdAt.toISOString(),
    written: drafts + social + gbp,
    published: gbpPosted + socialOut + sitePublished,
    reviewsReplied: reviews,
    aiChecks: scans + audits,
    waiting,
    voice: !!voiceRow,
    trend,
  }
}

/** Items in the owner's inbox right now (the same list the Briefing shows), or null if it can't be read in time. */
async function waitingCount(userId: string): Promise<number | null> {
  try {
    const { buildBriefing } = await import("@/lib/agent/briefing")
    const b = await Promise.race([buildBriefing(userId, { v2: true }), new Promise<null>((r) => setTimeout(() => r(null), 5000))])
    if (!b) return null
    return b.inbox.reduce((n, i) => n + (i.kind === "review" || i.kind === "gbp" || i.kind === "post" ? 1 : i.kind === "social" ? i.posts.length : 0), 0)
  } catch {
    return null
  }
}

/** The lines for a screen or an email: only numbers above zero. */
export function lossLines(l: Loss): string[] {
  const n = (v: number, one: string, many: string) => `${v.toLocaleString("en-US")} ${v === 1 ? one : many}`
  const out: string[] = []
  if (l.written > 0) out.push(`${n(l.written, "post", "posts")} written for you`)
  if (l.published > 0) out.push(`${n(l.published, "post", "posts")} published`)
  if (l.reviewsReplied > 0) out.push(`${n(l.reviewsReplied, "review reply", "review replies")} posted`)
  if (l.aiChecks > 0) out.push(`${n(l.aiChecks, "AI check", "AI checks")} run across ChatGPT, Gemini, Claude and Perplexity`)
  if (l.waiting && l.waiting > 0) out.push(`${n(l.waiting, "finished draft", "finished drafts")} waiting for your OK`)
  return out
}
