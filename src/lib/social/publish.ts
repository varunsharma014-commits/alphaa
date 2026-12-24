// Publish one queued post to every account it targets, record each result, and log it.
import { db } from "@/lib/db"
import { imageUrl } from "@/lib/images"
import { tallyUsage } from "@/lib/usage"
import { requireQuota, refundQuota } from "@/lib/quotas"
import { getPost, listAccounts, patchAccount, savePost } from "./store"
import { meta } from "./providers/meta"
import { linkedin } from "./providers/linkedin"
import { tiktok } from "./providers/tiktok"
import { x } from "./providers/x"
import { finishSocial, getGuardrails } from "@/lib/guardrails"
import { refreshHousePost, variantFor } from "@/lib/image-variants"
import { formatForPlatform } from "@/lib/image-formats"
import { PLATFORM_NAME, type Provider, type PostResult, type SocialPlatform, type SocialPost } from "./types"
import { wentLive } from "@/lib/track"
import { isExpired, ownerError, rawOf } from "./errors"
import { gateSocialStep } from "@/lib/social-os/run"

export const providerFor = (p: SocialPlatform): Provider => (p === "facebook" || p === "instagram" ? meta : p === "linkedin" ? linkedin : p === "tiktok" ? tiktok : x)

export async function publishPost(userId: string, postId: string, opts: { /** The owner tapped Post now (their OK). The cron never sets this. */ ownerAction?: boolean } = {}): Promise<SocialPost | null> {
  const post = await getPost(userId, postId)
  if (!post || post.status === "publishing" || post.status === "published") return post
  // SOCIAL-OS v1.0 gate (lib/social-os): plan cadence, channel, approval, one picture, video basics. A blocker holds the post
  // as a draft with the reason; a scheduled post is not retried every 10 minutes. SOCIAL_OS_ENFORCE=off shows it as a warning only.
  const g = await gateSocialStep("publish", userId, post, { ownerOk: opts.ownerAction || post.ownerOk === true }).catch(() => null)
  if (g?.block) {
    post.status = "draft"
    post.results = [{ accountId: post.accountIds[0] ?? "", platform: "facebook", ok: false, error: g.block.slice(0, 240) }]
    await savePost(userId, post)
    return post
  }
  // One social post (any number of its platforms) on the plan's publish quota. A retry of the
  // accounts that failed last time isn't counted again. Out of room: a QuotaError, and the post
  // stays as it was (a scheduled one goes out when room opens again).
  const firstTry = !(post.results ?? []).some((r) => r.ok)
  if (firstTry) await requireQuota(userId, "publish:social")
  // agentwinnie.ai's own posts: a retired black & white house card goes out in the colour house style.
  await refreshHousePost(userId, post, (x) => savePost(userId, x)).catch(() => null)
  post.status = "publishing"
  await savePost(userId, post)

  let bytes: Buffer | null = null
  if (post.imageId) {
    const img = await db.mockActivity.findFirst({ where: { id: post.imageId, userId, type: "post_image" }, select: { metadata: true } })
    const b64 = (img?.metadata as { b64?: string } | null)?.b64
    bytes = b64 ? Buffer.from(b64, "base64") : null
  }
  let videoUrl: string | null = null
  if (post.videoAssetId) {
    const { getAsset } = await import("@/lib/library/store")
    const { signedAssetUrl } = await import("@/lib/library/open")
    const v = await getAsset(userId, post.videoAssetId)
    if (v && v.kind === "video" && v.status === "ok") videoUrl = signedAssetUrl(v)
  }
  const input = { text: post.text, imageUrl: bytes && post.imageId ? imageUrl(post.imageId) : null, imageBytes: bytes, title: post.title ?? null, videoUrl }
  const accounts = await listAccounts(userId)
  // Brand guardrails: the owner's mandatory hashtags (common + per platform) and social disclaimer,
  // inside each platform's own limit (X 280, Instagram 2,200…). Already-present ones aren't repeated.
  const rules = await getGuardrails(userId).catch(() => null)
  const done = new Map((post.results ?? []).filter((r) => r.ok).map((r) => [r.accountId, r]))
  const results: PostResult[] = []
  for (const id of post.accountIds) {
    if (done.has(id)) { results.push(done.get(id)!); continue } // retry only what failed
    const acc = accounts.find((a) => a.id === id)
    if (!acc) { results.push({ accountId: id, platform: "facebook", ok: false, error: "That account was disconnected." }); continue }
    try {
      // The platform's own version when the writer made one (Instagram / Facebook / LinkedIn), else the shared text.
      const base = post.texts?.[acc.platform]?.trim() || input.text
      const text = rules ? finishSocial(base, rules, acc.platform).text : base
      // The picture in this platform's size (Instagram/Facebook feed 4:5, LinkedIn 1200×675…).
      // No recipe (Canva, older posts) or a failed draw = the post's own picture, as before.
      const v = post.imageId && bytes ? await variantFor(userId, post.imageId, formatForPlatform(acc.platform)).catch(() => null) : null
      const pic = v ? { imageUrl: imageUrl(v.id), imageBytes: v.bytes } : {}
      const r = await providerFor(acc.platform).publish(acc, { ...input, ...pic, text }, (patch) => patchAccount(userId, acc.id, patch))
      results.push({ accountId: id, platform: acc.platform, ok: true, url: r.url, externalId: r.externalId })
    } catch (err) {
      // The platform's own words stay in the log; the owner reads a sentence (lib/social/errors.ts).
      console.error(`[social/publish] ${acc.platform}:`, rawOf(err).slice(0, 300))
      if (isExpired(err)) await patchAccount(userId, acc.id, { status: "expired" })
      results.push({ accountId: id, platform: acc.platform, ok: false, error: ownerError(err, PLATFORM_NAME[acc.platform]).slice(0, 240) })
    }
  }
  const ok = results.filter((r) => r.ok).length
  if (firstTry && !ok) refundQuota(userId, "publish:social") // nothing went out
  post.results = results
  post.status = ok === results.length && ok > 0 ? "published" : ok > 0 ? "partial" : "failed"
  if (ok) post.publishedAt = new Date().toISOString()
  if (ok) wentLive(userId, "social") // product events (lib/track.ts)
  await savePost(userId, post)
  for (const r of results) if (r.ok) tallyUsage(userId, `posted_${r.platform}`)
  if (ok) {
    const where = Array.from(new Set(results.filter((r) => r.ok).map((r) => PLATFORM_NAME[r.platform])))
    await db.mockActivity.create({ data: { userId, type: "social_published", title: `Posted to ${where.join(", ")}`, metadata: { postId, url: results.find((r) => r.ok && r.url)?.url ?? null, platforms: where } } })
  }
  return post
}
