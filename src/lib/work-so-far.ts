// What the agent has really done for this brand so far, for the cancel screen
// (Settings → Plan & billing). Counts of real rows only; a count that can't be read is 0 and
// the screen leaves that line out. Nothing here is estimated.
import { db } from "@/lib/db"
import { getEngineEvidence, ENGINE_KEYS } from "@/lib/engine-evidence"

export type WorkSoFar = {
  /** When the account started (ISO). */
  since: string
  /** Website posts, Google posts and social posts I wrote (published or not). */
  posts: number
  /** Review replies I posted. */
  replies: number
  /** AI checks I ran (weekly question checks + four-AI checks). */
  checks: number
  /** Finished drafts still waiting for the owner's OK. */
  waiting: number
  /** How many of the four AIs name the business now; null = not checked yet. */
  naming: number | null
}

const safe = <T,>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback)

export async function workSoFar(user: Parameters<typeof getEngineEvidence>[0] & { id: string; createdAt: Date }): Promise<WorkSoFar> {
  const act = (type: string, status?: string) =>
    safe(db.mockActivity.count({ where: { userId: user.id, type, ...(status ? { metadata: { path: ["status"], equals: status } } : {}) } }), 0)
  const [sitePosts, socialPosts, googlePosts, replies, questionScans, audits, siteWaiting, socialWaiting, googleWaiting, evidence] = await Promise.all([
    act("post_draft"), act("social_post"), safe(db.gbpPost.count({ where: { userId: user.id } }), 0),
    act("review_reply"), act("question_scan"), safe(db.audit.count({ where: { userId: user.id } }), 0),
    act("post_draft", "ready"), act("social_post", "draft"), safe(db.gbpPost.count({ where: { userId: user.id, status: "draft" } }), 0),
    safe(getEngineEvidence(user).then((e) => e as unknown as Record<string, { state?: string } | undefined>), null),
  ])
  const states = evidence ? ENGINE_KEYS.map((k) => evidence[k]?.state) : []
  const known = states.filter((s) => s && s !== "unknown")
  return {
    since: user.createdAt.toISOString(),
    posts: sitePosts + socialPosts + googlePosts,
    replies,
    checks: questionScans + audits,
    waiting: siteWaiting + socialWaiting + googleWaiting,
    naming: known.length ? states.filter((s) => s === "found" || s === "partial").length : null,
  }
}
