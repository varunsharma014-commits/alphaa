// The owner's one-tap approvals, shared by the dashboard briefing, the API
// routes and the no-login links in the weekly briefing email. Each function
// takes our internal user id and checks the item belongs to that user.

import { friendlyError } from "@/lib/errors"
import { checkQuota, refundQuota, withQuota } from "@/lib/quotas"
import { db } from "@/lib/db"
import { claudeFor } from "@/lib/claude"
import { postReviewReply, resolveAccessToken } from "@/lib/gmb"
import { postToGmb, containsPlaceholders } from "@/lib/gbp-poster"
import { logActivity } from "@/lib/activity"
import { pushChange } from "@/lib/connector/push"
import { voiceFor } from "@/lib/voice"
import { hasMarketing } from "@/lib/billing"
import { markPublished, textToPublish } from "@/lib/draft-versions"
import { enforce, finishReview } from "@/lib/guardrails"
import { ownerBannedHit } from "@/lib/owner-edit-check"
import { originalityGate } from "@/lib/originality"
import { getAgentSettings } from "@/lib/agent/settings"
import { track, wentLive } from "@/lib/track"
import { ownerRequest } from "@/lib/usage"
import { gatePost, gateReplyPost } from "@/lib/local-os/client"
import { hasPlaceholders } from "@/lib/brackets"

/** A post with [bracketed] facts left in it can't go out. */
export const BRACKETS_LEFT = "This draft still has [bracketed] facts only you know. Open it and fill them in, or take the bracketed lines out, then approve it."

const anthropic = claudeFor("approvals")

export type ApprovalKind = "review" | "gbp" | "post"
export type ApprovalResult = { ok: true; url?: string | null } | { ok: false; error: string; /** Out of a plan quota: the dashboard offers "Buy more". */ quota?: boolean; /** The owner's text uses one of their banned words: they confirm, then it's sent again (lib/owner-edit-check.ts). */ banned?: string; /** Held by the originality check (lib/originality.ts): "Rewrite these lines". */ held?: boolean; /** The ONLY thing wrong is the missing connection: the caller keeps the approval waiting (lib/needs.ts holdForConnection). */ need?: "google" | "site" }

/** Review replies are written ahead of time (overnight) and kept here until approved. */
export const REVIEW_DRAFT = "review_draft"

/** Google listing posts and review replies are Starter and up (2026-12-24; they were Pro and up from 2026-11-26). */
const PRO_ONLY = "Google listing posts and review replies come with a paid plan."
async function onPro(userId: string): Promise<boolean> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { plan: true, email: true } })
  return !!u && hasMarketing(u)
}

export async function savedReviewDraft(userId: string, reviewId: string): Promise<string | null> {
  const row = await db.mockActivity.findFirst({
    where: { userId, type: REVIEW_DRAFT, metadata: { path: ["reviewId"], equals: reviewId } },
    orderBy: { createdAt: "desc" },
  })
  return (row?.metadata as { text?: string } | null)?.text ?? null
}

/** draftReviewReply, counted against the brand's plan quota (content_piece:review; lib/quotas.ts). Throws a QuotaError when out. */
export function draftReviewReply(...args: Parameters<typeof draftReviewReplyUnmetered>): ReturnType<typeof draftReviewReplyUnmetered> {
  return withQuota(args[0], "content_piece:review", () => draftReviewReplyUnmetered(...args))
}

/**
 * Write (and keep) a reply to a Google review. Nothing is posted. The brand rules apply like every
 * other writer (lib/guardrails.ts enforce): a banned word or a missing "always say" item = written
 * once more; a banned word again = GuardrailError and nothing is saved. The reviews disclaimer is
 * added only when the owner set one for reviews.
 */
async function draftReviewReplyUnmetered(userId: string, reviewId: string): Promise<string | null> {
  const [user, review] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true } }),
    db.gmbReview.findUnique({ where: { id: reviewId }, select: { userId: true, authorName: true, rating: true, comment: true } }),
  ])
  if (!user || !review || review.userId !== userId) return null
  const text = await enforce(userId, "reviews", () => writeReviewReply(userId, user, review), { texts: (t) => [t ?? ""], finish: (t, g) => (t ? finishReview(t, g).text : t) })
  if (!text) return null
  await db.mockActivity.create({
    data: { userId, type: REVIEW_DRAFT, title: `Wrote a reply to ${review.authorName}’s review`, metadata: { reviewId, text } },
  })
  return text
}

/** One model call: the reply text (voice + brand rules reach the prompt through voiceFor). */
async function writeReviewReply(userId: string, user: { businessName: string | null; businessType: string | null }, review: { authorName: string; rating: number; comment: string | null }): Promise<string | null> {
  const voice = await voiceFor(userId).catch(() => null)
  const businessName = user.businessName ?? "our business"
  const prompt = `You are a professional, warm business owner responding to a Google review for ${businessName} (${user.businessType ?? "business"}).

Review from ${review.authorName} (${review.rating}/5 stars):
"${review.comment ?? "(No written comment)"}"

Write a professional, genuine, and warm reply from the business owner.
- If it's a positive review (4-5 stars): thank them warmly, mention something specific from their comment if possible, invite them back.
- If it's a neutral review (3 stars): thank them for the feedback, acknowledge any concerns, show commitment to improvement.
- If it's a negative review (1-2 stars): apologize sincerely, take responsibility, offer to make it right, provide a way to contact you.

Keep it 2-4 sentences. Sound human, not robotic. Do not use markdown. Return only the reply text.${voice ? `\n\n${voice}\nReply in the same language the review is written in if it differs.` : ""}`
  const message = await anthropic.messages.create({ model: "claude-sonnet-4-6", max_tokens: 512, messages: [{ role: "user", content: prompt }] })
  const text = message.content[0]?.type === "text" ? message.content[0].text.trim() : ""
  return text || null
}

/** Post the owner-approved reply to Google, then save it on the review. */
export async function approveReviewReply(userId: string, reviewId: string, rawText?: string, opts: { auto?: boolean } = {}): Promise<ApprovalResult> {
  const review = await db.gmbReview.findUnique({ where: { id: reviewId }, select: { id: true, userId: true, reviewId: true, reply: true, rating: true } })
  if (!review || review.userId !== userId) return { ok: false, error: "That review isn’t here any more." }
  if (review.reply) return { ok: true }
  if (!(await onPro(userId))) return { ok: false, error: PRO_ONLY }
  const text = (rawText ?? (await savedReviewDraft(userId, reviewId)) ?? "").trim()
  if (!text) return { ok: false, error: "There’s no reply to post yet." }
  if (text.length > 4000) return { ok: false, error: "Google allows replies up to 4,000 characters." }
  // The owner's own edit is checked against their banned words (they can confirm and send it anyway).
  const hit = await ownerBannedHit(userId, [text])
  if (hit) return { ok: false, error: hit.message, banned: hit.word }
  // LOCAL-OS: a reply is checked before it posts. A blocker stops it and says why; a 1 to 3 star reply never posts on its own.
  const gate = await gateReplyPost(userId, { stars: review.rating, text, auto: !!opts.auto })
  if (gate?.block) return { ok: false, error: gate.block }
  const integration = await db.integration.findUnique({ where: { userId } })
  if (!integration?.gmbAccountId || !integration.gmbLocationId) return { ok: false, error: "Your Google listing isn’t connected.", need: "google" }
  const result = await postReviewReply(integration, review.reviewId, text)
  if (!result.success) return { ok: false, error: "Google didn’t accept the reply. Nothing was posted." }
  await db.gmbReview.update({ where: { id: review.id }, data: { reply: text } })
  // What I drafted vs what the owner posted: how they edit is what I learn from (lib/learning).
  if (rawText) void learnEdit(userId, "review", review.id, await savedReviewDraft(userId, reviewId).catch(() => null), text)
  await logActivity(userId, "review_reply", "Reply posted to a Google review", text.length > 60 ? `${text.slice(0, 60)}…` : text)
  wentLive(userId, "review") // product events (lib/track.ts)
  return { ok: true }
}

/** Publish a drafted Google Business Profile update (optionally with the owner's edits). */
export async function approveGbpPost(userId: string, postId: string, text?: string): Promise<ApprovalResult> {
  const post = await db.gbpPost.findUnique({ where: { id: postId }, select: { id: true, userId: true, content: true, postType: true, status: true } })
  if (!post || post.userId !== userId) return { ok: false, error: "That post isn’t here any more." }
  if (post.status === "posted") return { ok: true }
  if (!(await onPro(userId))) return { ok: false, error: PRO_ONLY }
  const content = text?.trim() || post.content
  if (containsPlaceholders(content)) return { ok: false, error: "It still has a [placeholder] in it. Tap Edit and fill it in first." }
  const hit = await ownerBannedHit(userId, [content])
  if (hit) return { ok: false, error: hit.message, banned: hit.word }
  const integration = await db.integration.findUnique({ where: { userId } })
  if (!integration?.gmbAccountId || !integration.gmbLocationId) return { ok: false, error: "Your Google listing isn’t connected.", need: "google" }
  // LOCAL-OS: the post is checked before it goes to Google. A scheduled post that fires on its own is not a person reading it today.
  const gate = await gatePost(userId, { text: content, byOwner: post.status !== "scheduled" })
  if (gate?.block) return { ok: false, error: gate.block }
  if (content !== post.content) {
    await db.gbpPost.update({ where: { id: post.id }, data: { content } })
    void learnEdit(userId, "gbp", post.id, post.content, content)
  }
  // One Google post on the plan's publish quota (lib/quotas.ts publish:gbp).
  const q = await checkQuota(userId, "publish:gbp")
  if (!q.allowed) return { ok: false, error: q.message ?? "I've posted all the Google posts your plan covers for now.", quota: true }
  const accessToken = await resolveAccessToken(integration)
  const result = await postToGmb(accessToken, integration.gmbAccountId, integration.gmbLocationId, content, post.postType, (await db.user.findUnique({ where: { id: userId }, select: { websiteUrl: true } }))?.websiteUrl)
  if (!result.success) {
    refundQuota(userId, "publish:gbp")
    await db.gbpPost.update({ where: { id: post.id }, data: { status: "failed" } })
    return { ok: false, error: "Google didn’t take the post this time. Nothing was published. Try again in a minute." }
  }
  await db.gbpPost.update({ where: { id: post.id }, data: { status: "posted", gmbPostId: result.gmbPostId ?? null, postedAt: new Date() } })
  await logActivity(userId, "gbp_post", "Published a Google post on your listing", content.length > 80 ? `${content.slice(0, 80)}…` : content)
  wentLive(userId, "gbp")
  return { ok: true }
}

const NO_SITE = "Your website isn’t connected yet."
/** A site I can publish to (WordPress, Webflow, Shopify, Wix). The custom script alone can't publish. */
async function canPublishToSite(userId: string): Promise<boolean> {
  const s = await getAgentSettings(userId)
  return !!(s.wp || s.site?.platform)
}

/** Publish a drafted website post (a post_draft row) to the connected site. */
export async function approveSitePost(userId: string, draftId: string, text?: string): Promise<ApprovalResult> {
  const [user, draft] = await Promise.all([
    db.user.findUnique({ where: { id: userId } }),
    db.mockActivity.findFirst({ where: { id: draftId, userId, type: "post_draft" } }),
  ])
  if (!user || !draft) return { ok: false, error: "That post isn’t here any more." }
  const m = (draft.metadata ?? {}) as { title?: string; markdown?: string; status?: string; url?: string; refresh?: { url?: string } }
  if (m.status === "published") return { ok: true, url: m.url ?? null }
  // A refresh / link fix of an existing page: update that page in place (lib/seo/refresh.ts).
  if (m.refresh?.url) {
    // A refresh is long-form too: it goes through the originality check (a link fix doesn't).
    const gate = await originalityGate(userId, { draftId })
    if (!gate.ok) return { ok: false, error: gate.error, held: true }
    if (!(await canPublishToSite(userId))) return { ok: false, error: NO_SITE, need: "site" }
    const { publishRefreshDraft } = await import("@/lib/seo/refresh")
    const r = await publishRefreshDraft(userId, draftId)
    return r.ok ? { ok: true, url: r.url } : { ok: false, error: r.error, ...(r.quota ? { quota: true } : {}) }
  }
  // The saved draft (lib/draft-versions.ts) is what goes out; text passed in is saved first. A post
  // still "scheduled" at this point is the cron publishing it under Autopilot (by the agent).
  const by = m.status === "scheduled" ? "agent" : "owner"
  const pub = await textToPublish(userId, draftId, text, by)
  if (!pub.ok) return { ok: false, error: pub.error }
  // Left in [brackets] = it can't go out (lib/connector/push.ts refuses it). Say so now, before the slow originality check.
  if (hasPlaceholders(pub.markdown)) return { ok: false, error: BRACKETS_LEFT }
  if (by === "owner") {
    const hit = await ownerBannedHit(userId, [pub.title, pub.markdown])
    if (hit) return { ok: false, error: hit.message, banned: hit.word }
  }
  // Too close to another page = held as a draft with the reason (Autopilot and the owner alike).
  const gate = await originalityGate(userId, { draftId, text: pub.markdown })
  if (!gate.ok) return { ok: false, error: gate.error, held: true }
  // Everything else is right and there is nowhere to publish it: the approval can wait for the site.
  if (!(await canPublishToSite(userId))) return { ok: false, error: NO_SITE, need: "site" }
  const res = await pushChange(user, { op: "post", title: pub.title, text: pub.markdown, draftId })
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
  if (!res.ok || !data.url) return { ok: false, error: friendlyError(data.error, "Your website didn’t accept it. Nothing changed. Try again in a minute."), ...(res.status === 429 ? { quota: true } : {}) }
  await markPublished(userId, draftId, by).catch(() => {})
  wentLive(userId, "site")
  // When it went live, for the content calendar (lib/calendar/items.ts).
  const fresh = await db.mockActivity.findUnique({ where: { id: draftId } }).catch(() => null)
  if (fresh) await db.mockActivity.update({ where: { id: draftId }, data: { metadata: { ...(fresh.metadata as object), publishedAt: new Date().toISOString() } } }).catch(() => null)
  return { ok: true, url: data.url }
}

export async function approve(userId: string, kind: ApprovalKind, id: string, text?: string): Promise<ApprovalResult> {
  const r = kind === "review" ? await approveReviewReply(userId, id, text) : kind === "gbp" ? await approveGbpPost(userId, id, text) : await approveSitePost(userId, id, text)
  // An approval from the email link has no signed-in request, so wentLive() can't see it was the owner.
  if (r.ok && !ownerRequest()) void track(userId, "draft_approved", { kind, via: "email" })
  return r
}

/** What the owner is approving, for the no-login approval page. */
export async function approvalPreview(userId: string, kind: ApprovalKind, id: string): Promise<{ title: string; text: string; done: boolean } | null> {
  if (kind === "review") {
    const r = await db.gmbReview.findUnique({ where: { id }, select: { userId: true, authorName: true, rating: true, reply: true } })
    if (!r || r.userId !== userId) return null
    const text = r.reply ?? (await savedReviewDraft(userId, id))
    return text ? { title: `Your reply to ${r.authorName}’s ${r.rating}-star review`, text, done: !!r.reply } : null
  }
  if (kind === "gbp") {
    const p = await db.gbpPost.findUnique({ where: { id }, select: { userId: true, content: true, status: true } })
    return p && p.userId === userId ? { title: "An update for your Google listing", text: p.content, done: p.status === "posted" } : null
  }
  const d = await db.mockActivity.findFirst({ where: { id, userId, type: "post_draft" } })
  const m = (d?.metadata ?? {}) as { title?: string; markdown?: string; status?: string; refresh?: { kind?: string } }
  const title = m.refresh?.kind === "links" ? `The broken links fixed on “${m.title ?? "your page"}”` : m.refresh ? `An update to your page “${m.title ?? "your page"}”` : `A new post for your website: “${m.title ?? "New post"}”`
  return d ? { title, text: m.markdown ?? "", done: m.status === "published" } : null
}

/** The owner changed my draft before approving it: keep what changed (lib/learning/store.ts). Never throws. */
async function learnEdit(userId: string, kind: "review" | "gbp", itemId: string, before: string | null, after: string): Promise<void> {
  try {
    const { recordEdit } = await import("@/lib/learning/store")
    await recordEdit(userId, kind, itemId, before, after)
  } catch { /* learning never blocks an approval */ }
}
