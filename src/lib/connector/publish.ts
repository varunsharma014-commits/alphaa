// One place that publishes approved work to whichever site is connected:
// the WordPress plugin, or a Webflow / Shopify / Wix app connection. Every
// publish is logged as a "site_change" with the id needed to undo it.
import { withQuota } from "@/lib/quotas"
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { wpCall, pingIndexNow, mdToHtml, mdFaq } from "@/lib/connector/wordpress"
import { imageUrl } from "@/lib/images"
import { slugFor } from "@/lib/seo/slug"
import { htmlForPlatform } from "@/lib/connector/html-adapt"
import { bingSubmitUrls, decryptSecret } from "@/lib/checks/bing-webmaster"
import type { ContentSnapshot, SiteConnector, SiteConnection } from "@/lib/connector/types"
import { webflow } from "@/lib/connector/webflow"
import { shopify } from "@/lib/connector/shopify"
import { wix } from "@/lib/connector/wix"
import { forgetRevokedWebflow, REVOKED_MSG } from "@/lib/connector/connection"
import { articleLd } from "@/lib/schema/build"
import { addChange, contentHash, freshness, withUpdatedNote, type ChangeEntry } from "@/lib/connector/freshness"

/** A revoked Webflow token is deleted the moment Webflow refuses it (401), then the owner gets a plain message. */
async function onSite<T>(userId: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (e) {
    if (await forgetRevokedWebflow(userId, e)) throw new Error(REVOKED_MSG)
    throw e
  }
}

const CONNECTORS: Record<SiteConnection["platform"], SiteConnector> = { webflow, shopify, wix }
export { PLATFORM_NAME } from "@/lib/connector/platforms"
import { PLATFORM_NAME } from "@/lib/connector/platforms"

export type ContentInput = {
  kind: "post" | "page"
  title: string
  markdown: string
  excerpt?: string
  jsonld?: object[]
  imageId?: string | null
}
export type Published = { url: string; changeId: string; platform: keyof typeof PLATFORM_NAME; indexed: boolean; note?: string; /** false = nothing changed on the site; no activity entry, no Undo. */ applied?: boolean }

/** The cover's own alt text (what the picture shows), saved with the image; the title only as a fallback. */
export async function coverAlt(userId: string, imageId: string, fallback: string): Promise<string> {
  const row = await db.mockActivity.findFirst({ where: { id: imageId, userId, type: "post_image" }, select: { metadata: true } }).catch(() => null)
  const alt = (row?.metadata as { alt?: string } | null)?.alt?.trim()
  return (alt || fallback).slice(0, 200)
}

const faqLd = (faq: { q: string; a: string }[]) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) })

/** Tell search engines a URL changed: IndexNow via the WP plugin's key, or Bing Webmaster if connected. */
async function announce(userId: string, siteUrl: string, url: string, viaWp: boolean, legacyKey = false): Promise<boolean> {
  if (viaWp) return pingIndexNow(userId, siteUrl, [url], legacyKey)
  const s = await getAgentSettings(userId)
  if (s.bingKeyEnc && s.bingSite) {
    const r = await bingSubmitUrls(decryptSecret(s.bingKeyEnc), s.bingSite, [url]).catch(() => ({ ok: false }))
    return r.ok
  }
  return false
}

export async function publishContent(userId: string, input: ContentInput, label: string): Promise<Published> {
  // One post/page on the plan's website publish quota (lib/quotas.ts publish:site): a QuotaError when out.
  return withQuota(userId, "publish:site", () => publishUnmetered(userId, input, label))
}

async function publishUnmetered(userId: string, input: ContentInput, label: string): Promise<Published> {
  const s = await getAgentSettings(userId)
  const user = await db.user.findUnique({ where: { id: userId } })
  const html = mdToHtml(input.markdown, { siteUrl: s.wp?.siteUrl ?? s.site?.siteUrl ?? user?.websiteUrl })
  const faq = mdFaq(input.markdown)
  const jsonld: object[] = [...(input.jsonld ?? [])]
  const image = input.imageId ? { url: imageUrl(input.imageId), alt: await coverAlt(userId, input.imageId, input.title) } : undefined
  // Article markup from real data (lib/schema/build.ts): headline, dates, the cover, the business as author/publisher.
  // WordPress (plugin) and Wix (post SEO tags) carry it; Webflow/Shopify can't take page code through our scopes.
  const publishedAt = new Date().toISOString()
  if (input.kind === "post") jsonld.unshift(articleLd({ headline: input.title, datePublished: publishedAt, dateModified: publishedAt, image: image?.url, description: input.excerpt, businessName: user?.businessName ?? null, siteUrl: s.wp?.siteUrl ?? s.site?.siteUrl ?? user?.websiteUrl, logo: s.brand?.logo }))
  if (faq.length) jsonld.push(faqLd(faq))

  let out: Published
  if (s.wp) {
    const r = await wpCall<{ id: string; url: string }>(userId, s.wp, input.kind, { title: input.title, html, jsonld, excerpt: input.excerpt, ...(image ? { image } : {}) })
    out = { url: r.url, changeId: r.id, platform: "wordpress", indexed: await announce(userId, s.wp.siteUrl, r.url, true, s.wp.legacy === true) }
  } else if (s.site) {
    const site = s.site
    // Each platform keeps what its rich text supports (tables/code/images, lib/connector/html-adapt.ts).
    const r = await onSite(userId, () => CONNECTORS[site.platform].publish(site, { kind: input.kind, title: input.title, html: htmlForPlatform(html, site.platform), excerpt: input.excerpt, slug: slugFor(input.title), jsonld, image }))
    out = { url: r.url, changeId: `${s.site.platform}:${r.id}`, platform: s.site.platform, indexed: await announce(userId, s.site.siteUrl, r.url, false), note: r.note }
  } else {
    throw new Error("Your website isn’t connected yet.")
  }
  await db.mockActivity.create({ data: { userId, type: "site_change", title: label, metadata: { op: input.kind, changeId: out.changeId, url: out.url, platform: out.platform, indexed: out.indexed, undone: false, firstPublishedAt: publishedAt, contentHash: contentHash(html) } } })
  return out
}

export async function updateMetaOnSite(userId: string, url: string, title: string, description: string): Promise<Published> {
  const s = await getAgentSettings(userId)
  if (!s.site) throw new Error("Your website isn’t connected yet.")
  const c = CONNECTORS[s.site.platform]
  if (!c.updateMeta) throw new Error(`${PLATFORM_NAME[s.site.platform]} doesn’t let apps change page titles. I’ll email your web person instead.`)
  const site = s.site
  const r = await onSite(userId, () => c.updateMeta!(site, { url, title, description }))
  // The platform could not apply it (Shopify homepage): say so, log nothing, offer no Undo.
  if (r.applied === false || !r.id) return { url: r.url, changeId: "", platform: s.site.platform, indexed: false, note: r.note, applied: false }
  const out: Published = { url: r.url, changeId: `${s.site.platform}:${r.id}`, platform: s.site.platform, indexed: false, note: r.note }
  await db.mockActivity.create({ data: { userId, type: "site_change", title: "Updated your page title and description", metadata: { op: "meta", changeId: out.changeId, url: out.url, platform: out.platform, undone: false } } })
  return out
}

/** A refresh can't go through this site's API: the UI offers "send it to my web person" instead. */
export class CantUpdateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CantUpdateError"
  }
}

export type UpdateContent = { url: string; title: string; html: string; excerpt?: string; jsonld?: object[]; /** One short, true sentence on what changed ("Fixed the links on this page"). Shown after "Updated <date>". */ changeNote?: string }

type PageHistory = { firstPublishedAt: string | null; lastHash: string | null; lastModifiedAt: string | null; log: ChangeEntry[]; isPost: boolean }
/** What the change log already knows about the page at `url`: first publish, last content hash, the changelog. */
export async function pageHistory(userId: string, url: string): Promise<PageHistory> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "site_change" }, orderBy: { createdAt: "desc" }, take: 300 }).catch(() => [])
  const mine = rows.filter((r) => { const m = r.metadata as { url?: string; undone?: boolean; op?: string } | null; return m?.url === url && !m?.undone && (m.op === "post" || m.op === "page" || m.op === "update") })
  const newest = mine[0]?.metadata as { contentHash?: string; changelog?: ChangeEntry[]; dateModified?: string } | undefined
  const first = [...mine].reverse().find((r) => (r.metadata as { op?: string }).op !== "update")
  const m0 = first?.metadata as { firstPublishedAt?: string; op?: string } | undefined
  return { firstPublishedAt: m0?.firstPublishedAt ?? first?.createdAt.toISOString() ?? null, lastHash: newest?.contentHash ?? null, lastModifiedAt: newest?.dateModified ?? m0?.firstPublishedAt ?? null, log: newest?.changelog ?? [], isPost: (m0?.op ?? "post") === "post" }
}

/** Can this site's connection update the page at `url` in place? (null = yes, else the reason.) */
export function updateBlocker(s: { wp?: { siteUrl: string } | null; site?: SiteConnection | null }, url: string): string | null {
  let host = ""
  try {
    host = new URL(url).hostname.replace(/^www\./, "").toLowerCase()
  } catch {
    return "That isn’t a web address."
  }
  const same = (site: string) => {
    try {
      return new URL(/^https?:/i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./, "").toLowerCase() === host
    } catch {
      return false
    }
  }
  if (s.wp) {
    // Plugins older than 1.5 have no "update" route; that's caught when the call is made (the
    // stored version is only refreshed on reconnect, so it can't be trusted here).
    return same(s.wp.siteUrl) ? null : "That page isn’t on the WordPress site you connected."
  }
  if (!s.site) return "Your website isn’t connected yet."
  if (!same(s.site.siteUrl) && !same(s.site.label)) return `That page isn’t on the ${PLATFORM_NAME[s.site.platform]} site you connected.`
  if (!CONNECTORS[s.site.platform].update) return `${PLATFORM_NAME[s.site.platform]} doesn’t let apps update existing pages.`
  return null
}

/**
 * Replace the content of an existing post/page (a refresh) on the connected site. Logged as a
 * site_change (op "update") with the earlier version, so Undo puts it back. One website publish.
 */
export async function updateContentOnSite(userId: string, input: UpdateContent, label: string): Promise<Published> {
  const s = await getAgentSettings(userId)
  const why = updateBlocker(s, input.url)
  if (why) throw new CantUpdateError(why)
  return withQuota(userId, "publish:site", async () => {
    let out: Published
    let prev: unknown = null
    // Real updates only: dateModified and the visible "Updated" line move when the words changed;
    // datePublished stays the first publish.
    const hist = await pageHistory(userId, input.url)
    const hash = contentHash(input.html)
    const fresh = freshness(hist, hash)
    const log = fresh.changed ? addChange(hist.log, { date: fresh.dateModified, note: input.changeNote?.trim().slice(0, 140) ?? "" }) : hist.log
    const html = fresh.changed ? withUpdatedNote(input.html, log) : input.html
    const user = await db.user.findUnique({ where: { id: userId } })
    const article = hist.isPost && s.wp && fresh.datePublished ? [articleLd({ headline: input.title, datePublished: fresh.datePublished!, dateModified: fresh.dateModified, description: input.excerpt, url: input.url, businessName: user?.businessName ?? null, siteUrl: s.wp.siteUrl ?? user?.websiteUrl, logo: s.brand?.logo })] : []
    if (s.wp) {
      let r: { id: string; url: string }
      try {
        r = await wpCall<{ id: string; url: string }>(userId, s.wp, "update", { url: input.url, title: input.title, html, excerpt: input.excerpt, jsonld: [...article, ...(input.jsonld ?? [])] })
      } catch (e) {
        if (e instanceof Error && /no route|rest_no_route/i.test(e.message)) throw new CantUpdateError("Your Agent Winnie WordPress plugin needs updating (1.5 or newer) before it can refresh existing posts. Update it, or send this to your web person.")
        if (e instanceof Error && /no published post or page/i.test(e.message)) throw new CantUpdateError(e.message)
        throw e
      }
      out = { url: r.url || input.url, changeId: r.id, platform: "wordpress", indexed: await announce(userId, s.wp.siteUrl, r.url || input.url, true, s.wp.legacy === true) }
    } else {
      const site = s.site!
      const c = CONNECTORS[site.platform]
      const r = await onSite(userId, () => c.update!(site, { url: input.url, title: input.title, html, excerpt: input.excerpt }))
      prev = r.prev
      out = { url: r.url, changeId: `${site.platform}:${r.id}`, platform: site.platform, indexed: await announce(userId, site.siteUrl, r.url, false), note: r.note }
    }
    await db.mockActivity.create({ data: { userId, type: "site_change", title: label, metadata: { op: "update", changeId: out.changeId, url: out.url, platform: out.platform, indexed: out.indexed, undone: false, ...(fresh.datePublished ? { firstPublishedAt: fresh.datePublished } : {}), dateModified: fresh.dateModified, contentChanged: fresh.changed, contentHash: hash, changelog: log, ...(prev ? { prev: prev as object } : {}) } } })
    return out
  })
}

/** Undo any logged change. WordPress changes go through the plugin; the rest through their connector. */
export async function undoChange(userId: string, changeId: string): Promise<void> {
  const s = await getAgentSettings(userId)
  const [platform, ...rest] = changeId.split(":")
  const rows = await db.mockActivity.findMany({ where: { userId, type: "site_change" }, orderBy: { createdAt: "desc" }, take: 200 })
  const row = rows.find((r) => (r.metadata as { changeId?: string } | null)?.changeId === changeId)
  // A refresh (op "update"): put the earlier version back on the same page; the page stays live.
  const isUpdate = (row?.metadata as { op?: string } | null)?.op === "update" || rest[0] === "update" || /^update-/.test(changeId)
  if (platform in CONNECTORS && s.site?.platform === platform) {
    const site = s.site
    const c = CONNECTORS[platform as SiteConnection["platform"]]
    const id = rest.join(":")
    if (id.startsWith("update:")) {
      const prev = (row?.metadata as { prev?: ContentSnapshot } | null)?.prev
      if (!prev || !c.restore) throw new Error("I don’t have the earlier version of that page any more.")
      await onSite(userId, () => c.restore!(site, id, prev))
    } else {
      await onSite(userId, () => c.undo(site, id))
    }
  } else if (s.wp) {
    await wpCall(userId, s.wp, "undo", { id: changeId })
  } else {
    throw new Error("That site isn’t connected any more.")
  }
  if (row) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...(row.metadata as object), undone: true } } })
  // The draft it came from is no longer live: drop it from "published" counts (keeps the text).
  // An undone refresh only touches the refresh draft: the original post is still live at that URL.
  const url = isUpdate ? undefined : (row?.metadata as { url?: string } | null)?.url
  const drafts = await db.mockActivity.findMany({ where: { userId, type: "post_draft" }, orderBy: { createdAt: "desc" }, take: 50 })
  for (const d of drafts) {
    const m = (d.metadata ?? {}) as { status?: string; url?: string; changeId?: string }
    if (m.status === "published" && (m.changeId === changeId || (url && m.url === url))) {
      await db.mockActivity.update({ where: { id: d.id }, data: { metadata: { ...m, status: "undone" } } })
    }
  }
}
