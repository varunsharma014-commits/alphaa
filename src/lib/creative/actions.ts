// Owner actions on a reviewed creative (POST /api/workspace/creative):
// - "Try another headline": swap a waiting social post to a runner-up (headline + first line),
//   re-draw its picture; the old winner becomes a runner-up, so it can be swapped back.
// - "Improve this post": run the pipeline again on a WAITING post and keep the result as a
//   proposal (creative.improved). Nothing changes until the owner taps "Use this version".
// - Ads "Try another headline": swap a Meta static's image headline (new picture) or Google headline 1.
// Published posts are never touched: every write is one atomic UPDATE limited to draft/scheduled rows.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { writeSocial } from "@/lib/content"
import { getPost } from "@/lib/social/store"
import type { SocialPost } from "@/lib/social/types"
import type { CardLayout } from "@/lib/card-layouts"
import { renderSocialCard } from "@/lib/social-card"
import { pickObject } from "@/lib/card-art"
import type { Visual } from "@/lib/creative/hooks"
import { ensureBrandKit } from "@/lib/brand-kit"
import { postImageFor } from "@/lib/post-images"
import { imageUrl } from "@/lib/images"
import { AD_STRATEGY, type AdStrategy } from "@/lib/ad-strategy/types"
import { firstLine, withHook } from "./checks"
import { defaultText, swapTexts } from "./texts"
import type { CreativeOption, CreativeReview } from "./types"

const WAITING = ["draft", "scheduled"]
export const isWaiting = (p: Pick<SocialPost, "status">) => WAITING.includes(p.status)

/** Merge keys into a waiting social post's metadata in one statement (a publish in between wins). */
async function patchWaiting(userId: string, id: string, patch: Record<string, unknown>): Promise<boolean> {
  const n = await db.$executeRaw`UPDATE "MockActivity" SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb WHERE id = ${id} AND "userId" = ${userId} AND type = 'social_post' AND metadata->>'status' IN ('draft', 'scheduled')`
  return n > 0
}

/** A picture for a new headline in the same way the post's current one was made (text card unless it was a photo/AI/Canva picture). */
async function pictureFor(user: User, p: SocialPost, headline: string, visual?: Visual | null): Promise<string | null> {
  const row = p.imageId ? await db.mockActivity.findFirst({ where: { id: p.imageId, userId: user.id, type: "post_image" }, select: { metadata: true } }) : null
  const m = row?.metadata as { kind?: string; recipe?: { src?: string; layout?: CardLayout } } | null
  const card = !m || m.recipe?.src === "card" || m.kind === "social_card"
  if (card) {
    const brand = await ensureBrandKit(user.id).catch(() => null)
    // Same arrangement as before, only the words change.
    return (await renderSocialCard(user.id, { layout: m ? m.recipe?.layout ?? "classic" : undefined, headline, businessName: user.businessName, brand, object: pickObject(visual?.object, headline, visual?.direction, p.title) }).catch(() => null))?.id ?? null
  }
  return (await postImageFor(user.id, { headline, topic: p.title ?? headline, visual }).catch(() => null))?.id ?? null
}

export type SwapResult = { ok: true; text: string; headline: string; image: string | null; creative: CreativeReview; texts?: SocialPost["texts"] } | { ok: false; error: string; status: number }
/** "Try another headline" on a waiting social post. `option` = index into creative.options. */
export async function swapSocial(user: User, id: string, option: number): Promise<SwapResult> {
  const p = await getPost(user.id, id)
  if (!p) return { ok: false, error: "That post isn’t here any more.", status: 404 }
  if (!isWaiting(p)) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  const c = p.creative
  const opt = c?.options?.[option]
  if (!c || !opt) return { ok: false, error: "There’s no other headline for this post. Try “Improve this post”.", status: 404 }
  const oldHook = c.picked.hook ?? firstLine(p.text)
  const text = opt.hook ? withHook(p.text, opt.hook, oldHook) : p.text
  // Per-platform versions: the new first line on each; an option from the rewrite round brings its own bodies.
  const texts = p.texts ? swapTexts(p.texts, opt, oldHook) : null
  const imageId = await pictureFor(user, p, opt.headline, opt.visual)
  const creative: CreativeReview = { ...c, picked: opt, reason: opt.why, options: [c.picked, ...c.options.filter((_, i) => i !== option)].slice(0, 3), belowBar: c.belowBar && opt.total < c.picked.total }
  const saved = await patchWaiting(user.id, id, { text: texts ? defaultText(texts) || text : text, ...(texts ? { texts } : {}), title: opt.headline, ...(imageId ? { imageId } : {}), creative })
  if (!saved) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  return { ok: true, text: texts ? defaultText(texts) || text : text, headline: opt.headline, image: imageId ? imageUrl(imageId) : p.imageId ? imageUrl(p.imageId) : null, creative, texts }
}

export type Improved = NonNullable<CreativeReview["improved"]>

/**
 * "Improve this post": a new version from the pipeline, kept as a proposal on the post. The text
 * stays as it is (an Autopilot-scheduled post goes out unchanged unless the owner picks the new one).
 */
export async function improveSocial(user: User, id: string): Promise<{ ok: true; improved: Improved; creative: CreativeReview } | { ok: false; error: string; status: number }> {
  const p = await getPost(user.id, id)
  if (!p) return { ok: false, error: "That post isn’t here any more.", status: 404 }
  if (!isWaiting(p)) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  const topic = (p.title?.trim() || firstLine(p.text)).slice(0, 160)
  const sp = await writeSocial(user, topic, `Write a stronger version of this waiting post. Keep its subject, its facts and its call to action; give it a headline and first line that stop the scroll and read in 2 seconds. The current post (don't reuse its opening):\n${p.text.slice(0, 1200)}`)
  const imageId = await pictureFor(user, p, sp.headline, sp.creative?.picked.visual)
  const review: Omit<CreativeReview, "improved"> = sp.creative ?? { v: 1, at: new Date().toISOString(), channel: "social", model: "none", picked: { headline: sp.headline, hook: firstLine(sp.text), total: 0, scores: { scrollStop: 0, shareSave: 0, clarity: 0, payoff: 0, specificity: 0, relevance: 0, voice: 0, truth: 0, platformFit: 0 }, why: "" }, reason: "", options: [], belowBar: true, regenerated: false, rejected: 0 }
  const improved: Improved = { text: sp.text, headline: sp.headline, imageId, ...(sp.texts ? { texts: sp.texts } : {}), review, at: new Date().toISOString() }
  const base: CreativeReview = p.creative ?? { ...review, picked: { ...review.picked, headline: p.title ?? firstLine(p.text), hook: firstLine(p.text), total: 0, why: "" }, options: [], reason: "" }
  const creative: CreativeReview = { ...base, improved }
  const saved = await patchWaiting(user.id, id, { creative })
  if (!saved) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  return { ok: true, improved, creative }
}

/** "Use this version": the proposal becomes the post (text, headline, picture, review). */
export async function applyImproved(user: User, id: string): Promise<SwapResult> {
  const p = await getPost(user.id, id)
  if (!p) return { ok: false, error: "That post isn’t here any more.", status: 404 }
  if (!isWaiting(p)) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  const imp = p.creative?.improved
  if (!imp) return { ok: false, error: "There’s no new version waiting for this post.", status: 404 }
  const creative: CreativeReview = { ...imp.review, improved: null }
  // The new version replaces the platform versions too (none = one text for every platform again).
  const saved = await patchWaiting(user.id, id, { text: imp.text, texts: imp.texts ?? null, title: imp.headline, ...(imp.imageId ? { imageId: imp.imageId } : {}), creative })
  if (!saved) return { ok: false, error: "It already went out, so it can’t change.", status: 409 }
  return { ok: true, text: imp.text, headline: imp.headline, image: imp.imageId ? imageUrl(imp.imageId) : null, creative, texts: imp.texts ?? null }
}

/** Ads "Your first ads" → "Try another headline". `which` = the Meta static index, or "google" (headline 1). */
export async function swapAd(user: User, which: number | "google", option: number): Promise<{ ok: true; headline: string; image: string | null; creative: CreativeReview } | { ok: false; error: string; status: number }> {
  const rows = await db.mockActivity.findMany({ where: { userId: user.id, type: AD_STRATEGY }, orderBy: { createdAt: "desc" }, take: 5 })
  const row = rows.find((r) => (r.metadata as AdStrategy | null)?.status === "ready")
  const plan = row?.metadata as AdStrategy | null
  if (!row || !plan?.statics) return { ok: false, error: "Your ad plan isn’t here any more.", status: 404 }
  const swap = (c: CreativeReview, opt: CreativeOption): CreativeReview => ({ ...c, picked: opt, reason: opt.why, options: [c.picked, ...c.options.filter((_, i) => i !== option)].slice(0, 3), belowBar: c.belowBar && opt.total < c.picked.total })
  if (which === "google") {
    const g = plan.statics.google
    const c = g.review
    const opt = c?.options?.[option]
    if (!c || !opt) return { ok: false, error: "There’s no other headline to try.", status: 404 }
    const k = g.headlines.indexOf(opt.headline)
    const heads = [...g.headlines]
    if (k >= 0) heads.splice(k, 1)
    heads[0] = opt.headline
    heads.push(c.picked.headline)
    g.headlines = Array.from(new Set(heads)).slice(0, 15)
    g.review = swap(c, opt)
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: plan as object } })
    return { ok: true, headline: g.headlines.slice(0, 3).join(" | "), image: null, creative: g.review }
  }
  const m = plan.statics.meta[which]
  const c = m?.creative
  const opt = c?.options?.[option]
  if (!m || !c || !opt) return { ok: false, error: "There’s no other headline to try.", status: 404 }
  const img = await postImageFor(user.id, { headline: opt.headline, topic: m.headline, visual: opt.visual }).catch(() => null)
  m.imageHeadline = opt.headline
  if (img) m.imageId = img.id
  m.creative = swap(c, opt)
  await db.mockActivity.update({ where: { id: row.id }, data: { metadata: plan as object } })
  return { ok: true, headline: opt.headline, image: img ? imageUrl(img.id) : m.imageId ? imageUrl(m.imageId) : null, creative: m.creative }
}
