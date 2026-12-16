// Re-check each topic I wrote a page for, 2, 4 and 8 weeks later (AEO tree "Check (re-run 2, 4, 8
// weeks)"). Posts are written for a tracked question the AIs didn't name the business for (lib/content.ts).
// The weekly question scan (lib/questions.ts) keeps asking it, so the answer is already there: this
// compares how many of the four AIs named the business BEFORE the page and at each checkpoint.
// Pure core + a thin database reader. Never claims the page caused the change: it says what moved.
import { db } from "@/lib/db"
import type { QuestionScan } from "@/lib/questions"

export const CHECK_WEEKS = [2, 4, 8] as const
const WEEK = 7 * 86_400_000

export type ScanAt = { at: Date; scan: Pick<QuestionScan, "questions"> }
export type Checkpoint = { weeks: number; due: boolean; named: number | null; asked: number | null; change: "up" | "same" | "down" | null }
export type TopicRecheck = {
  topic: string
  writtenAt: Date
  before: { named: number; asked: number } | null
  checkpoints: Checkpoint[]
  /** One plain line for the Briefing / weekly report; null when nothing is due yet. */
  line: string | null
  /** What to do next: repeat, change, or leave it. */
  next: "wait" | "repeat" | "change" | "leave"
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()

/** How many of the AIs named the business for this question in one scan (null when it wasn't asked). */
export function namedFor(scan: Pick<QuestionScan, "questions">, topic: string): { named: number; asked: number } | null {
  const q = scan.questions.find((x) => norm(x.q) === norm(topic))
  if (!q) return null
  const answers = Object.values(q.engines).filter((e) => e && e.status !== "error")
  if (!answers.length) return null
  return { named: answers.filter((e) => e?.appeared).length, asked: answers.length }
}

/** Compare the scan before the page with the scan closest to each 2/4/8 week mark. */
export function recheckTopic(topic: string, writtenAt: Date, scans: ScanAt[], now = new Date()): TopicRecheck {
  const sorted = [...scans].sort((a, b) => a.at.getTime() - b.at.getTime())
  const before = [...sorted].reverse().find((s) => s.at <= writtenAt && namedFor(s.scan, topic))
  const base = before ? namedFor(before.scan, topic) : null
  const checkpoints: Checkpoint[] = CHECK_WEEKS.map((weeks) => {
    const target = writtenAt.getTime() + weeks * WEEK
    const due = now.getTime() >= target
    if (!due) return { weeks, due, named: null, asked: null, change: null }
    // The scan nearest the mark, within 4 days either side.
    const near = sorted.filter((s) => s.at > writtenAt && Math.abs(s.at.getTime() - target) <= 4 * 86_400_000 && namedFor(s.scan, topic))
      .sort((a, b) => Math.abs(a.at.getTime() - target) - Math.abs(b.at.getTime() - target))[0]
    const r = near ? namedFor(near.scan, topic) : null
    if (!r) return { weeks, due, named: null, asked: null, change: null }
    const change = !base ? null : r.named > base.named ? "up" : r.named < base.named ? "down" : "same"
    return { weeks, due, named: r.named, asked: r.asked, change }
  })
  const last = [...checkpoints].reverse().find((c) => c.named != null)
  let line: string | null = null
  let next: TopicRecheck["next"] = "wait"
  if (last && base) {
    line = `“${topic}”: ${last.weeks} weeks after the page, ${last.named} of ${last.asked} AIs name you (was ${base.named} of ${base.asked}).`
    next = last.change === "up" ? (last.named === last.asked ? "leave" : "repeat") : last.weeks >= 8 ? "change" : "wait"
  } else if (last) {
    line = `“${topic}”: ${last.weeks} weeks after the page, ${last.named} of ${last.asked} AIs name you.`
    next = "repeat"
  }
  return { topic, writtenAt, before: base, checkpoints, line, next }
}

/** Every post I drafted in the last 10 weeks, re-checked against the question scans. */
export async function topicRechecks(userId: string, now = new Date()): Promise<TopicRecheck[]> {
  const since = new Date(now.getTime() - 10 * WEEK)
  const [drafts, scans] = await Promise.all([
    db.mockActivity.findMany({ where: { userId, type: "post_draft", createdAt: { gte: since } }, select: { createdAt: true, metadata: true }, orderBy: { createdAt: "desc" }, take: 40 }),
    db.mockActivity.findMany({ where: { userId, type: "question_scan", createdAt: { gte: new Date(since.getTime() - 4 * WEEK) } }, select: { createdAt: true, metadata: true }, orderBy: { createdAt: "asc" } }),
  ])
  const scanList: ScanAt[] = scans.filter((s) => s.metadata).map((s) => ({ at: s.createdAt, scan: s.metadata as unknown as QuestionScan }))
  const out: TopicRecheck[] = []
  for (const d of drafts) {
    const topic = (d.metadata as { topic?: string } | null)?.topic
    if (!topic || out.some((o) => norm(o.topic) === norm(topic))) continue
    out.push(recheckTopic(topic, d.createdAt, scanList, now))
  }
  return out.filter((r) => r.line)
}
