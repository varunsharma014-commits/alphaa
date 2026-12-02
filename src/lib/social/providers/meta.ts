// Meta: one Facebook Login brings the owner's Facebook Pages and the Instagram business
// accounts linked to them. Page tokens from a long-lived user token don't expire.
// Needs META_APP_ID / META_APP_SECRET and, for customers outside the app's roles, App Review
// for pages_manage_posts, pages_read_engagement, instagram_content_publish (docs/growth-platform-applications.md).
import { api } from "../oauth"
import type { Provider } from "../types"
import { dec, enc } from "../store"
import { META_DIALOG, META_GRAPH as G } from "../graph-version"

/**
 * Round 1 of Meta App Review covers exactly these five (docs/meta-app-review-submission.md).
 * Nothing else is asked for by default: no business_management, no ads scopes.
 */
export const ROUND1_SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish"]
/** Round 2 (post + Page insights): asked for only once Meta approved them and META_INSIGHTS_IN_LOGIN=1. */
export const INSIGHT_SCOPES = ["instagram_manage_insights", "read_insights"]
/** Either of these on the granted token = the owner shared ad accounts on this login. */
export const ADS_SCOPES = ["ads_management", "ads_read"]
/** The scopes the plain (no Login configuration) dialog asks for. */
export const loginScopes = (): string[] => [...ROUND1_SCOPES, ...(process.env.META_INSIGHTS_IN_LOGIN === "1" ? INSIGHT_SCOPES : [])]
const id = () => process.env.META_APP_ID!
const secret = () => process.env.META_APP_SECRET!

type Page = { id: string; name: string; access_token: string; picture?: { data?: { url?: string } }; instagram_business_account?: { id: string; username?: string; profile_picture_url?: string } }
type PageList = { data?: Page[]; paging?: { cursors?: { after?: string }; next?: string } }

// Facebook Login for Business configuration (META_LOGIN_CONFIG_ID): the dialog takes config_id
// instead of scope, so what is asked is whatever that configuration lists in the Meta dashboard.
// For round 1 it must list exactly the five ROUND1_SCOPES. The code gives the token directly.
const CONFIG = () => process.env.META_LOGIN_CONFIG_ID || ""
/** Meta's own cap is far lower in practice; this only stops a paging loop that never ends. */
const MAX_PAGE_CALLS = 20

/** Every Page this login can post to: /me/accounts, following `after` cursors past the first 50. */
async function allPages(token: string): Promise<Page[]> {
  const out: Page[] = []
  let after: string | null = null
  for (let i = 0; i < MAX_PAGE_CALLS; i++) {
    const q = new URLSearchParams({ fields: "id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}", limit: "50", access_token: token })
    if (after) q.set("after", after)
    const r: PageList = await api<PageList>(`${G}/me/accounts?${q}`)
    out.push(...(r.data ?? []))
    after = r.paging?.next ? r.paging.cursors?.after ?? null : null
    if (!after || !(r.data ?? []).length) break
  }
  return out
}

export const meta: Provider = {
  authUrl({ state, redirectUri }) {
    const q = new URLSearchParams({ client_id: id(), redirect_uri: redirectUri, state, response_type: "code" })
    if (CONFIG()) {
      q.set("config_id", CONFIG())
      q.set("override_default_response_type", "true")
    } else q.set("scope", loginScopes().join(","))
    return `${META_DIALOG}?${q}`
  },

  async connect({ code, redirectUri, userId }) {
    const short = await api<{ access_token: string }>(`${G}/oauth/access_token?${new URLSearchParams({ client_id: id(), client_secret: secret(), redirect_uri: redirectUri, code })}`)
    // A business (system-user) token never expires; a plain user token is swapped for a long-lived one.
    const long = CONFIG()
      ? short
      : await api<{ access_token: string }>(`${G}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: id(), client_secret: secret(), fb_exchange_token: short.access_token })}`)
    const pages = await allPages(long.access_token)
    // The app-scoped id of the person who logged in: Meta's deauthorize and data deletion callbacks
    // name the person by it (lib/social/meta-disconnect.ts). An id, no profile data.
    const me = await api<{ id?: string }>(`${G}/me?${new URLSearchParams({ fields: "id", access_token: long.access_token })}`).catch(() => ({ id: undefined }))
    const who: Record<string, string> = me.id && /^\d+$/.test(me.id) ? { metaUserId: me.id } : {}
    const out: Awaited<ReturnType<Provider["connect"]>> = []
    for (const p of pages) {
      out.push({ platform: "facebook", externalId: p.id, name: p.name, avatar: p.picture?.data?.url ?? null, tokenEnc: enc(p.access_token), ...(who.metaUserId ? { extra: who } : {}) })
      const ig = p.instagram_business_account
      if (ig) out.push({ platform: "instagram", externalId: ig.id, name: ig.username ? `@${ig.username}` : p.name, handle: ig.username ?? null, avatar: ig.profile_picture_url ?? null, tokenEnc: enc(p.access_token), extra: { pageId: p.id, ...who } })
    }
    if (!out.length) throw new Error("No Facebook Pages came back. Make sure you picked your business Page when Facebook asked.")
    // Ads (lib/metaads): ONLY when the owner really granted an ads permission on this login. A
    // posting-only login (round 1) never reads /me/adaccounts and its user token is not kept.
    // It never throws, so posting connects even if this part fails.
    if (CONFIG() && userId) {
      try {
        const { grantedScopes } = await import("../meta-insights")
        const granted = await grantedScopes(long.access_token)
        if (ADS_SCOPES.some((s) => granted.includes(s))) {
          const { saveMetaAdsAccess } = await import("@/lib/metaads/connect")
          await saveMetaAdsAccess(userId, long.access_token)
        }
      } catch (err) {
        console.error("[social/meta] ads access", err instanceof Error ? err.message : "failed")
      }
    }
    return out
  },

  async publish(account, post) {
    const token = dec(account.tokenEnc)
    // A brand library video (lib/library): Facebook pulls it from our signed URL; Instagram as a Reel.
    if (post.videoUrl) return publishVideo(account.platform, account.externalId, token, post.text, post.videoUrl)
    if (account.platform === "facebook") {
      if (post.imageUrl) {
        const r = await api<{ id: string; post_id?: string }>(`${G}/${account.externalId}/photos`, { method: "POST", body: new URLSearchParams({ url: post.imageUrl, message: post.text, access_token: token }) })
        const pid = r.post_id ?? r.id
        return { externalId: pid, url: `https://www.facebook.com/${pid}` }
      }
      const r = await api<{ id: string }>(`${G}/${account.externalId}/feed`, { method: "POST", body: new URLSearchParams({ message: post.text, access_token: token }) })
      return { externalId: r.id, url: `https://www.facebook.com/${r.id}` }
    }
    // Instagram needs an image (JPEG) and a two-step container → publish.
    if (!post.imageUrl) throw new Error("Instagram posts need an image.")
    const c = await api<{ id: string }>(`${G}/${account.externalId}/media`, { method: "POST", body: new URLSearchParams({ image_url: post.imageUrl, caption: post.text.slice(0, 2200), access_token: token }) })
    // Wait for Instagram to finish the picture. Publishing an unfinished container fails with an
    // unclear error, so after the last look I stop and say so instead of carrying on.
    let ready = false
    for (let i = 0; i < IG_IMAGE_POLLS && !ready; i++) {
      const s = await api<{ status_code?: string }>(`${G}/${c.id}?fields=status_code&access_token=${encodeURIComponent(token)}`)
      if (s.status_code === "FINISHED") { ready = true; break }
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error("Instagram couldn’t process the image. Nothing was posted there. Try again, or swap the picture.")
      if (i < IG_IMAGE_POLLS - 1) await new Promise((r) => setTimeout(r, 2000))
    }
    if (!ready) throw new Error("Instagram was still processing the picture after 20 seconds, so I stopped. Nothing was posted there. Try again in a minute.")
    const m = await api<{ id: string }>(`${G}/${account.externalId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: c.id, access_token: token }) })
    const link = await api<{ permalink?: string }>(`${G}/${m.id}?fields=permalink&access_token=${encodeURIComponent(token)}`).catch(() => ({ permalink: undefined }))
    return { externalId: m.id, url: link.permalink ?? null }
  },
}

const IG_IMAGE_POLLS = 10

async function publishVideo(platform: string, accountId: string, token: string, text: string, videoUrl: string): Promise<{ url: string | null; externalId: string | null }> {
  if (platform === "facebook") {
    const r = await api<{ id: string }>(`${G}/${accountId}/videos`, { method: "POST", body: new URLSearchParams({ file_url: videoUrl, description: text, access_token: token }), signal: AbortSignal.timeout(120_000) })
    return { externalId: r.id, url: `https://www.facebook.com/${accountId}/videos/${r.id}` }
  }
  const c = await api<{ id: string }>(`${G}/${accountId}/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", video_url: videoUrl, caption: text.slice(0, 2200), share_to_feed: "true", access_token: token }) })
  // Video takes a while to process: up to ~4 minutes.
  for (let i = 0; i < 48; i++) {
    const s = await api<{ status_code?: string }>(`${G}/${c.id}?fields=status_code&access_token=${encodeURIComponent(token)}`)
    if (s.status_code === "FINISHED") break
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error("Instagram couldn’t process the video. Reels need MP4 or MOV, 3 seconds to 15 minutes.")
    if (i === 47) throw new Error("Instagram was still processing the video after 4 minutes, so I stopped. Nothing was posted there. Try again in a few minutes.")
    await new Promise((r) => setTimeout(r, 5000))
  }
  const m = await api<{ id: string }>(`${G}/${accountId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: c.id, access_token: token }) })
  const link = await api<{ permalink?: string }>(`${G}/${m.id}?fields=permalink&access_token=${encodeURIComponent(token)}`).catch(() => ({ permalink: undefined }))
  return { externalId: m.id, url: link.permalink ?? null }
}
