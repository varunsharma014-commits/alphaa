import { checkQuota, isQuotaError, quotaBody, refundQuota } from "@/lib/quotas"
import { trustedSchemas } from "@/lib/schema-generator"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { wpCall, pingIndexNow, faqToHtml, mdToHtml, mdFaq } from "@/lib/connector/wordpress"
import { parseMeta } from "@/lib/content"
import { imageUrl } from "@/lib/images"
import { blogCoverFor } from "@/lib/blog-cover"
import { publishContent, updateMetaOnSite, coverAlt, PLATFORM_NAME } from "@/lib/connector/publish"
import type { AgentSettings } from "@/lib/agent/settings"
import { articleLd } from "@/lib/schema/build"

/** Webflow / Shopify / Wix: posts, pages and page titles go through the platform's API. */
async function viaConnector(userId: string, s: AgentSettings, input: PushInput) {
  const name = PLATFORM_NAME[s.site!.platform]
  try {
    if (input.op === "post" || input.op === "page") {
      let text = input.text ?? ""
      if (hasBrackets(text)) return NextResponse.json({ error: BRACKETS }, { status: 400 })
      // FAQ drafts ("Q: … / A: …") become ### question + answer paragraphs.
      if (/^Q:/im.test(text)) text = text.split("\n").map((l) => l.replace(/^Q:\s*/i, "### ").replace(/^A:\s*/i, "")).join("\n")
      const draft = input.draftId ? await db.mockActivity.findFirst({ where: { id: input.draftId, userId, type: "post_draft" } }) : null
      const title = input.title?.trim() || "New post"
      const dm = draft?.metadata as { imageId?: string | null; excerpt?: string } | null
      // A post with no cover yet (older drafts, text pasted in chat) gets one now: blog templates
      // often require a picture on every post, and the platform rejects the publish without it.
      const imageId = dm?.imageId ?? (input.op === "post" ? (await blogCoverFor(userId, { title }).catch(() => null))?.id : undefined)
      const r = await publishContent(userId, { kind: input.op, title, markdown: text, excerpt: dm?.excerpt || undefined, imageId }, `Published “${title}” to your ${name} site`)
      if (draft) await db.mockActivity.update({ where: { id: draft.id }, data: { metadata: { ...(draft.metadata as object), status: "published", url: r.url } } })
      return NextResponse.json({ url: r.url, changeId: r.changeId, indexed: r.indexed, note: r.note })
    }
    if (input.op === "meta") {
      const { title, description } = parseMeta(input.text ?? "")
      if (hasBrackets(`${title} ${description}`)) return NextResponse.json({ error: BRACKETS }, { status: 400 })
      const r = await updateMetaOnSite(userId, input.url ?? s.site!.siteUrl, title, description)
      if (r.applied === false) return NextResponse.json({ notApplied: true, url: r.url, note: r.note ?? `${name} doesn’t let apps change that.` })
      return NextResponse.json({ url: r.url, changeId: r.changeId, indexed: false, note: r.note })
    }
    return NextResponse.json({ error: `${name} doesn’t let apps change that part of your site. Tap “Email it to my web person” and I’ll send them exactly what to do.` }, { status: 400 })
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    return NextResponse.json({ error: `${name} didn’t accept it: ${err instanceof Error ? err.message : err}. Nothing changed.` }, { status: 502 })
  }
}
import { generateLlmsTxt } from "@/lib/llms-txt"
import { hasPlaceholders } from "@/lib/brackets"
import type { User } from "@prisma/client"

export type PushInput = z.infer<typeof pushBody>

// Publishes one approved change to the owner's WordPress site through the
// plugin. Content for schema and llms.txt is read from our own records, never
// taken from the browser. Every change is logged with an id for undo.
export const pushBody = z.object({
  op: z.enum(["page", "schema", "llms", "robots", "post", "meta", "sitemap", "headers"]),
  title: z.string().max(200).optional(),
  text: z.string().max(30_000).optional(),
  url: z.string().url().max(500).optional(), // meta: which page
  locationId: z.string().max(40).optional(), // page: a location page gets that location's LocalBusiness data
  draftId: z.string().max(40).optional(), // post: the post_draft row to mark published
})

const faqLd = (faq: { q: string; a: string }[]) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) })
// Markdown links/images/callouts are not placeholders (lib/brackets.ts).
const hasBrackets = hasPlaceholders
const BRACKETS = "Fill in the [bracketed] details first. They’re facts only you know. Tap the draft to edit it."

type PushResult = { ok: boolean; id: string; url: string; shadowed?: boolean }

export async function pushChange(user: User, input: PushInput): Promise<NextResponse> {
  // Long-form posts and pages go through the originality check first (lib/originality.ts; the
  // saved result is reused while the text is unchanged). Held = 409 with the reason.
  if (input.op === "post" || input.op === "page") {
    const { originalityGate } = await import("@/lib/originality")
    const gate = await originalityGate(user.id, { draftId: input.op === "post" ? input.draftId : null, text: input.text })
    if (!gate.ok) return NextResponse.json({ error: gate.error, originality: true }, { status: 409 })
  }
  // A refresh draft is an update of an existing page, never a new post (lib/seo/refresh.ts).
  if (input.op === "post" && input.draftId) {
    const d = await db.mockActivity.findFirst({ where: { id: input.draftId, userId: user.id, type: "post_draft" }, select: { metadata: true } })
    if ((d?.metadata as { refresh?: { url?: string } } | null)?.refresh?.url) {
      const { publishRefreshDraft } = await import("@/lib/seo/refresh")
      const r = await publishRefreshDraft(user.id, input.draftId)
      return r.ok ? NextResponse.json({ url: r.url, changeId: r.changeId, indexed: false, note: r.note }) : NextResponse.json({ error: r.error, ...(r.quota ? { quota: true } : {}) }, { status: r.quota ? 429 : 502 })
    }
  }
  const s = await getAgentSettings(user.id)
  // LOCAL-OS: a local page is checked before it goes live (the area must be one the business serves, quotes need consent). A blocker holds it with the reason.
  if (input.op === "page" && input.locationId) {
    const { gatePage } = await import("@/lib/local-os/client")
    const gate = await gatePage(user.id, { targetArea: s.locations?.find((l) => l.id === input.locationId)?.city })
    if (gate?.block) return NextResponse.json({ error: gate.block, localOs: true }, { status: 409 })
  }
  if (!s.wp && s.site) return viaConnector(user.id, s, input)
  if (!s.wp) return NextResponse.json({ error: "Your website isn’t connected yet." }, { status: 400 })

  let result: PushResult
  let label: string
  // Posts and pages count against the plan's website publish quota (lib/quotas.ts publish:site).
  let counted = false
  const room = async () => {
    const q = await checkQuota(user, "publish:site")
    counted = q.allowed
    return q
  }
  try {
    if (input.op === "page") {
      const text = input.text ?? ""
      if (hasBrackets(text)) return NextResponse.json({ error: BRACKETS }, { status: 400 })
      let html: string, faq: { q: string; a: string }[]
      if (/^Q:/im.test(text)) ({ html, faq } = faqToHtml(text))
      else { html = mdToHtml(text, { siteUrl: s.wp.siteUrl }); faq = mdFaq(text) }
      if (!html.trim()) return NextResponse.json({ error: "That draft is empty." }, { status: 400 })
      const title = input.title?.trim() || faq[0]?.q || "New page"
      const jsonld: object[] = faq.length ? [faqLd(faq)] : []
      if (input.locationId) {
        const loc = s.locations?.find((l) => l.id === input.locationId)
        if (loc) jsonld.push({
          "@context": "https://schema.org", "@type": "LocalBusiness",
          name: `${user.businessName ?? loc.name}, ${loc.city}`,
          address: { "@type": "PostalAddress", streetAddress: loc.street, addressLocality: loc.city, addressRegion: loc.state, postalCode: loc.zip },
          ...(loc.phone ? { telephone: loc.phone } : {}),
          ...(user.websiteUrl ? { parentOrganization: { "@type": "Organization", name: user.businessName, url: user.websiteUrl } } : {}),
        })
      }
      const q = await room()
      if (!q.allowed) return NextResponse.json(...quotaBody(q))
      result = await wpCall<PushResult>(user.id, s.wp, "page", { title, html, jsonld })
      label = `Published “${title}” to your website`
    } else if (input.op === "post") {
      const text = input.text ?? ""
      if (hasBrackets(text)) return NextResponse.json({ error: BRACKETS }, { status: 400 })
      const title = input.title?.trim() || "New post"
      const faq = mdFaq(text)
      const draft = input.draftId ? await db.mockActivity.findFirst({ where: { id: input.draftId, userId: user.id, type: "post_draft" } }) : null
      const dm = draft?.metadata as { imageId?: string | null; excerpt?: string } | null
      const imageId = dm?.imageId
      const jsonld: object[] = [articleLd({ headline: title, datePublished: new Date().toISOString(), image: imageId ? imageUrl(imageId) : null, description: dm?.excerpt, businessName: user.businessName, siteUrl: s.wp.siteUrl, logo: s.brand?.logo })]
      if (faq.length) jsonld.push(faqLd(faq))
      const q = await room()
      if (!q.allowed) return NextResponse.json(...quotaBody(q))
      const alt = imageId ? await coverAlt(user.id, imageId, title) : title
      result = await wpCall<PushResult>(user.id, s.wp, "post", { title, html: mdToHtml(text, { siteUrl: s.wp.siteUrl }), jsonld, ...(dm?.excerpt ? { excerpt: dm.excerpt } : {}), ...(imageId ? { image: { url: imageUrl(imageId), alt } } : {}) })
      label = `Published the post “${title}”`
      if (input.draftId) {
        const row = await db.mockActivity.findFirst({ where: { id: input.draftId, userId: user.id, type: "post_draft" } })
        if (row) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...(row.metadata as object), status: "published", url: result.url } } })
      }
    } else if (input.op === "meta") {
      const { title, description } = parseMeta(input.text ?? "")
      if (!title && !description) return NextResponse.json({ error: "I need a title or a description to publish." }, { status: 400 })
      if (hasBrackets(`${title} ${description}`)) return NextResponse.json({ error: BRACKETS }, { status: 400 })
      result = await wpCall<PushResult>(user.id, s.wp, "meta", { url: input.url ?? s.wp.siteUrl, title, description })
      label = "Updated your page title and description"
    } else if (input.op === "sitemap") {
      result = await wpCall<PushResult>(user.id, s.wp, "sitemap")
      label = "Turned on your sitemap"
    } else if (input.op === "headers") {
      result = await wpCall<PushResult>(user.id, s.wp, "headers")
      label = "Added basic security headers to your site"
    } else if (input.op === "schema") {
      const latest = await db.schemaMarkup.findFirst({ where: { userId: user.id }, orderBy: { generatedAt: "desc" } })
      // Profiles the owner confirmed become sameAs on the main entity.
      const profiles = s.profiles ?? []
      // The plugin prints these in every page's header: only site-wide blocks (an FAQPage belongs on its own page only).
      const siteWide = trustedSchemas(latest?.schemas).filter((x) => (!x.pageUrl || x.pageUrl === "/") && x.type !== "FAQPage")
      const blocks = siteWide.map((x) => x.jsonLd).filter(Boolean).map((b, i) => {
        if (i !== 0 || !profiles.length || typeof b !== "object") return b
        const o = b as Record<string, unknown>
        const prev = Array.isArray(o.sameAs) ? (o.sameAs as string[]) : o.sameAs ? [String(o.sameAs)] : []
        return { ...o, sameAs: Array.from(new Set([...prev, ...profiles])) }
      })
      if (!blocks.length) return NextResponse.json({ error: "I haven’t written your structured facts yet." }, { status: 400 })
      result = await wpCall<PushResult>(user.id, s.wp, "schema", { blocks })
      label = "Added your structured facts to your website’s header"
    } else if (input.op === "llms") {
      result = await wpCall<PushResult>(user.id, s.wp, "llms", { text: generateLlmsTxt(user) })
      label = "Published llms.txt on your website"
    } else {
      result = await wpCall<PushResult>(user.id, s.wp, "robots")
      label = "Opened robots.txt to AI search assistants"
    }
  } catch (err) {
    if (counted) refundQuota(user.id, "publish:site")
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: `Your website didn’t accept it: ${msg}. Nothing changed.` }, { status: 502 })
  }

  const indexed = ["page", "post", "schema", "meta"].includes(input.op) ? await pingIndexNow(user.id, s.wp.siteUrl, [result.url], s.wp.legacy === true) : false
  await db.mockActivity.create({
    data: { userId: user.id, type: "site_change", title: label, metadata: { op: input.op, changeId: result.id, url: result.url, indexed, undone: false } },
  })
  return NextResponse.json({ url: result.url, changeId: result.id, indexed, shadowed: !!result.shadowed })
}
