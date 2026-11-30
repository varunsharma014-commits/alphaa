// Where the learning lives. ONE MockActivity row per brand (type "learning_log", updated in
// place so it never floods the activity lists): the last edits (what I wrote → what the owner
// published) and the last feedback taps. Style rules live on the voice (settings voice.learned,
// read by voiceText); facts in settings `facts` (lib/learning/facts.ts). The "3 rejections in a
// row" flag is its own row (type "health_flag") for the founder health digest.
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { learnFromFills } from "./facts"
import type { Fact } from "./facts-rules"
import { KIND_NAME, decideRule, isSuppressed, plannerAvoidText, rejectionStreak, summarizeEdit, suppressedTopics, type EditRecord, type FeedbackRecord, type LearnKind, type LearnedRule, type Reason, type Verdict } from "./rules"

export const LEARNING_LOG = "learning_log"
export const HEALTH_FLAG = "health_flag"
const MAX_EDITS = 40
const MAX_FEEDBACK = 120

export type LearningLog = { edits: EditRecord[]; feedback: FeedbackRecord[]; /** When rules were last distilled. */ rulesAt?: string; /** When the owner last saw the "I noticed…" card. */ noticedSeenAt?: string }

async function row(userId: string) {
  return db.mockActivity.findFirst({ where: { userId, type: LEARNING_LOG }, orderBy: { createdAt: "asc" } })
}
export async function getLog(userId: string): Promise<LearningLog> {
  const m = (await row(userId))?.metadata as Partial<LearningLog> | null
  return { ...m, edits: m?.edits ?? [], feedback: m?.feedback ?? [] }
}
// One writer at a time per brand, so two saves in the same second can't drop each other's entry.
const chains = new Map<string, Promise<unknown>>()
async function patchLog(userId: string, fn: (l: LearningLog) => LearningLog): Promise<LearningLog> {
  const run = async () => {
    const r = await row(userId)
    const cur = (r?.metadata as Partial<LearningLog> | null) ?? {}
    const next = fn({ ...cur, edits: cur.edits ?? [], feedback: cur.feedback ?? [] })
    if (r) await db.mockActivity.update({ where: { id: r.id }, data: { metadata: next as object } })
    else await db.mockActivity.create({ data: { userId, type: LEARNING_LOG, title: "What I learned from your edits and feedback", metadata: next as object } })
    return next
  }
  const p = (chains.get(userId) ?? Promise.resolve()).catch(() => null).then(run)
  chains.set(userId, p)
  try { return await p } finally { if (chains.get(userId) === p) chains.delete(userId) }
}

const FROM: Record<LearnKind, string> = { blog: "a website post you edited", social: "a social post you edited", gbp: "a Google post you edited", review: "a review reply you edited", email: "a customer email you edited" }

/**
 * The owner changed something I wrote (called where an edit is saved or published). Two things
 * are learned: any [placeholder] they filled becomes a fact, and the style of the change is kept
 * for the weekly rule distillation. Never throws, never blocks the save.
 */
export async function recordEdit(userId: string, kind: LearnKind, itemId: string, before: string | null | undefined, after: string | null | undefined): Promise<Fact[]> {
  try {
    if (!before?.trim() || !after?.trim() || before.trim() === after.trim()) return []
    const facts = await learnFromFills(userId, before, after, FROM[kind])
    const rec = summarizeEdit(kind, itemId, before, after)
    if (rec) await patchLog(userId, (l) => ({ ...l, edits: [...l.edits.filter((e) => e.id !== rec.id), rec].slice(-MAX_EDITS) }))
    return facts
  } catch (err) {
    console.error("[learning] edit not recorded", err instanceof Error ? err.message : err)
    return []
  }
}

/** Ledger rows that mean "the owner approved or published something". */
const APPROVAL_TYPES = ["review_reply", "gbp_post", "site_change", "social_published", "email_campaign_handoff", "email_campaign_scheduled"]

export type FeedbackInput = { kind: LearnKind; itemId: string; verdict: Verdict; reason?: Reason; note?: string; topic?: string }
/** One tap of feedback on a draft. A second tap on the same item replaces the first (a reason added after a delete). */
export async function recordFeedback(userId: string, input: FeedbackInput): Promise<{ flagged: boolean }> {
  const id = `${input.kind}:${input.itemId}`
  const rec: FeedbackRecord = { id, kind: input.kind, itemId: input.itemId, verdict: input.verdict, ...(input.reason ? { reason: input.reason } : {}), ...(input.note?.trim() ? { note: input.note.trim().slice(0, 300) } : {}), ...(input.topic?.trim() ? { topic: input.topic.trim().slice(0, 160) } : {}), at: new Date().toISOString() }
  const log = await patchLog(userId, (l) => {
    const old = l.feedback.find((f) => f.id === id)
    // A reason for an item already rejected keeps its place in time (and its topic).
    const merged = old && old.verdict !== "up" && rec.verdict !== "up" ? { ...old, ...rec, at: old.at, topic: rec.topic ?? old.topic } : rec
    return { ...l, feedback: [...l.feedback.filter((f) => f.id !== id), merged].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_FEEDBACK) }
  })
  if (rec.verdict === "up") return { flagged: false }
  // A thumbs down is a rejection for the founder health digest too (lib/retention/health.ts counts
  // "draft_deleted" events in a row). Deletes already write their own event where they happen.
  if (rec.verdict === "down") void import("@/lib/track").then((m) => m.track(userId, "draft_deleted", { kind: rec.kind, id: rec.itemId, thumbsDown: true, reason: rec.reason ?? null }, { once: `down:${id}` })).catch(() => null)
  return { flagged: await flagIfStreak(userId, log).catch(() => false) }
}

/** Three rejections in a row and nothing approved since: one flag per 14 days for the founder health digest. */
async function flagIfStreak(userId: string, log: LearningLog): Promise<boolean> {
  const newest = [...log.feedback].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3)
  if (newest.length < 3) return false
  const first = newest[newest.length - 1].at
  const approvals = await db.mockActivity.findMany({ where: { userId, type: { in: APPROVAL_TYPES }, createdAt: { gt: new Date(first) } }, select: { createdAt: true }, take: 5 })
  const s = rejectionStreak(log.feedback, approvals.map((a) => a.createdAt.toISOString()))
  if (!s.flagged) return false
  const recent = await db.mockActivity.findFirst({ where: { userId, type: HEALTH_FLAG, createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) }, metadata: { path: ["reason"], equals: "rejections" } }, select: { id: true } })
  if (recent) return true
  await db.mockActivity.create({
    data: {
      userId,
      type: HEALTH_FLAG,
      title: "Rejected 3 drafts in a row",
      description: s.items.map((i) => `${KIND_NAME[i.kind]}${i.reason ? ` (${i.reason.replace("_", " ")})` : ""}`).join(", "),
      metadata: { reason: "rejections", severity: "warn", items: s.items.map((i) => ({ kind: i.kind, itemId: i.itemId, verdict: i.verdict, reason: i.reason ?? null, note: i.note ?? null, topic: i.topic ?? null, at: i.at })), at: new Date().toISOString() },
    },
  })
  return true
}

/** For the week planner and the ideas: topics to stop proposing + prompt lines. Never throws. */
export async function plannerLearning(userId: string): Promise<{ suppressed: string[]; avoidText: string; skip: (title: string) => boolean }> {
  try {
    const log = await getLog(userId)
    const suppressed = suppressedTopics(log.feedback)
    return { suppressed, avoidText: plannerAvoidText(suppressed, log.feedback), skip: (t) => isSuppressed(t, suppressed) }
  } catch {
    return { suppressed: [], avoidText: "", skip: () => false }
  }
}

// ── Style rules on the voice ───────────────────────────────────────────────────────────────────

export async function learnedRules(userId: string): Promise<LearnedRule[]> {
  return (await getAgentSettings(userId)).voice?.learned ?? []
}
export async function saveLearnedRules(userId: string, rules: LearnedRule[]): Promise<boolean> {
  const v = (await getAgentSettings(userId)).voice
  if (!v) return false
  await saveAgentSettings(userId, { voice: { ...v, learned: rules } })
  return true
}
/** Keep / Don't do that. */
export async function decideLearnedRule(userId: string, id: string, keep: boolean): Promise<LearnedRule[]> {
  const rules = decideRule(await learnedRules(userId), id, keep)
  await saveLearnedRules(userId, rules)
  return rules
}
export const markRulesAt = (userId: string) => patchLog(userId, (l) => ({ ...l, rulesAt: new Date().toISOString() }))
export const markNoticedSeen = (userId: string) => patchLog(userId, (l) => ({ ...l, noticedSeenAt: new Date().toISOString() }))
