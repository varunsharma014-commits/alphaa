// The real work behind each chat tool (lib/chat/exec.ts Deps). Every function calls a server
// function a page button already calls, as the brand that is open: the writers (quota + brand
// rules inside), the workspace readers (real rows only), the calendar rules, the guardrails store.
// Nothing here publishes: approving is lib/workspace/approve-item.ts, run only from the confirm tap.
import { isNeedsOwnerNote, OWNER_QUESTION } from "@/lib/email-campaigns/facts-rules"
import { aiAnswersNow } from "@/lib/questions"
import { AI_ANSWERS_LABEL, AI_ENGINES_LABEL, answersValue } from "@/lib/ai-measure"
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import type { Block } from "@/lib/agent/types"
import { hasPro } from "@/lib/billing"
import { imageUrl } from "@/lib/images"
import { getHeadline, getGoing, getDone } from "@/lib/workspace/briefing"
import { getAiCards } from "@/lib/workspace/ai-cards"
import { buildBriefing } from "@/lib/agent/briefing"
import { makeFromIdea } from "@/lib/workspace/make"
import { holdItem } from "@/lib/workspace/approve-item"
import { moveItem } from "@/lib/calendar/move"
import { getPost, savePost } from "@/lib/social/store"
import { REVIEW_DRAFT, savedReviewDraft } from "@/lib/approvals"
import { bannedIn, getGuardrails, normalizeGuardrails, normalizeTag, saveGuardrails, EMPTY_GUARDRAILS } from "@/lib/guardrails"
import { getAgentSettings } from "@/lib/agent/settings"
import { checkQuota } from "@/lib/quotas"
import { once } from "@/lib/draft-dedupe"
import { ctxActor } from "@/lib/usage"
import type { Deps, GoKind, ItemState, WaitingItem, Written } from "./exec"
import type { NumberTopic, ToolInput } from "./tools"
import { listTestimonials } from "@/lib/reputation/testimonials"
import { citeLine, usable } from "@/lib/reputation/testimonials-rules"
import { latestMentions, requestsFor } from "@/lib/backlinks/mentions"
import { gatePitch } from "@/lib/local-os/client"
import { pressRelease, partnerPitch, referralAsk, webinarPlan, testimonialAsk, crisisReply, type Kit, type KitFacts } from "@/lib/pr/kit"

const DAY = 86_400_000
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s)
const within = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))])
const stat = (value: string, label: string): Block => ({ kind: "stat", value, label })
const delta = (now: number, prev: number | null) => (prev == null ? "" : now === prev ? ", same as the 30 days before" : `, ${now > prev ? "up" : "down"} from ${prev} the 30 days before`)

async function numbers(user: User, topic: NumberTopic): Promise<{ data: unknown; blocks: Block[] }> {
  if (topic === "calls_leads") {
    const h = await getHeadline(user)
    if (h.total === null) return { data: { counted: false, why: h.missing }, blocks: [] }
    return {
      data: { counted: true, days: h.days, total: h.total, previous_30_days: h.prev, parts: h.parts, not_counted_yet: h.missing },
      blocks: [stat(String(h.total), `calls and leads in the last ${h.days} days${delta(h.total, h.prev)}`), ...(h.parts.length > 1 ? [{ kind: "receipt" as const, title: "Where they came from", items: h.parts.map((p) => `${p.label}: ${p.value}`) }] : [])],
    }
  }
  if (topic === "ai_answers") {
    const [cards, answers] = await Promise.all([getAiCards(user), aiAnswersNow(user.id)])
    const checked = cards.filter((c) => c.state !== "unknown")
    return {
      // The primary number first, worded as everywhere else (lib/ai-measure.ts); per AI is the detail.
      data: { primary: answers ? { label: AI_ANSWERS_LABEL, value: answersValue(answers), checked_at: answers.at } : { label: AI_ANSWERS_LABEL, value: "not measured yet: my weekly check has not run" }, per_ai_detail_label: AI_ENGINES_LABEL, engines: cards.map((c) => ({ ai: c.name, names_the_business: c.state === "unknown" ? "not checked yet" : c.state, question_asked: c.questionFull ?? c.question, other_businesses_named: c.names.slice(0, 6), checked_at: c.at })) },
      blocks: checked.length ? [...(answers ? [stat(answersValue(answers), AI_ANSWERS_LABEL)] : []), { kind: "verdicts" as const, items: cards.map((c) => ({ engine: c.engine, state: c.state === "yes" ? "found" as const : c.state === "no" ? "missing" as const : "unknown" as const })) }] : [],
    }
  }
  if (topic === "rankings") {
    const rows = await db.keywordRanking.findMany({ where: { userId: user.id, date: { gte: new Date(Date.now() - 28 * DAY) } }, select: { query: true, clicks: true, impressions: true, position: true }, take: 3000 })
    if (!rows.length) {
      const integ = await db.integration.findUnique({ where: { userId: user.id }, select: { gscSiteUrl: true } })
      return { data: { connected: !!integ?.gscSiteUrl, searches: [], note: integ?.gscSiteUrl ? "Search Console is connected but has no rows for the last 28 days yet." : "Search Console is not connected, so I can't see Google searches yet." }, blocks: [] }
    }
    const by = new Map<string, { clicks: number; impressions: number; pos: number; n: number }>()
    for (const r of rows) {
      const x = by.get(r.query) ?? { clicks: 0, impressions: 0, pos: 0, n: 0 }
      x.clicks += r.clicks; x.impressions += r.impressions; x.pos += r.position; x.n++
      by.set(r.query, x)
    }
    const top = [...by.entries()].map(([query, x]) => ({ query, clicks: x.clicks, impressions: x.impressions, position: Math.round((x.pos / x.n) * 10) / 10 })).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 8)
    const clicks = [...by.values()].reduce((a, x) => a + x.clicks, 0)
    return {
      data: { days: 28, total_clicks: clicks, searches_seen: by.size, top },
      blocks: [stat(String(clicks), "clicks from Google searches in the last 28 days"), { kind: "receipt", title: "Your top Google searches", sub: "last 28 days", items: top.map((t) => `${clip(t.query, 60)} · place ${t.position} · ${t.clicks} ${t.clicks === 1 ? "click" : "clicks"}`) }],
    }
  }
  if (topic === "reviews") {
    const [held, listing, waiting, newest] = await Promise.all([
      db.gmbReview.count({ where: { userId: user.id } }),
      // Google's own average and total for the listing, not my average of the reviews I hold.
      import("@/lib/proof/measure").then((m) => m.ratingPart(user.id, new Date())).catch(() => null),
      db.gmbReview.count({ where: { userId: user.id, reply: null } }),
      db.gmbReview.findMany({ where: { userId: user.id }, orderBy: { publishedAt: "desc" }, take: 3, select: { id: true, authorName: true, rating: true, comment: true, reply: true, publishedAt: true } }),
    ])
    const count = listing?.v.count || held
    if (!count) return { data: { reviews: 0, note: "No Google reviews are synced. The Google listing may not be connected." }, blocks: [] }
    const mean = listing?.v.avg != null ? Math.round(listing.v.avg * 10) / 10 : null
    return {
      data: { reviews: count, average_rating: mean, waiting_for_a_reply: waiting, newest: newest.map((r) => ({ id: r.id, rating: r.rating, replied: !!r.reply, date: r.publishedAt.toISOString().slice(0, 10), customer_review: r.comment ? clip(r.comment, 240) : null })) },
      blocks: [stat(mean ? `${mean} ★` : String(count), mean ? `average over ${count} Google ${count === 1 ? "review" : "reviews"}` : "Google reviews"), ...(waiting ? [stat(String(waiting), waiting === 1 ? "review waiting for a reply" : "reviews waiting for a reply")] : [])],
    }
  }
  if (topic === "customer_economics") {
    const { getUnitEconomics } = await import("@/lib/customer-value")
    const u = await getUnitEconomics(user)
    return { data: { cost_per_customer: u.e.cac, lifetime_value: u.e.ltv, ltv_to_cac: u.e.ltvToCac, payback_months: u.e.paybackMonths, currency: u.currency, i_still_need: u.e.need, plain_lines: u.lines }, blocks: u.lines.length ? [{ kind: "receipt" as const, title: "Your customer numbers", items: u.lines.slice(0, 5) }] : [] }
  }
  if (topic === "promotions") {
    const [{ getPromoPlan }, { promoLines }] = await Promise.all([import("@/lib/calendar/promos-server"), import("@/lib/calendar/promos")])
    const p = await getPromoPlan(user.id)
    const lines = promoLines(p, 4)
    return { data: { dates: p.slots.slice(0, 6), i_still_need: p.need, margin_pct: p.marginPct, margin_floor_pct: p.floorPct }, blocks: lines.length ? [{ kind: "receipt" as const, title: "Coming up", items: lines }] : [] }
  }
  if (topic === "competitor_offers") {
    const { lastOfferChanges } = await import("@/lib/competitor-offers")
    const rows = await lastOfferChanges(user.id)
    return { data: { competitors: rows, note: rows.length ? "Only what their own pages show on the date read; no price comparison is made." : "I haven't read any competitor price or offer pages yet. I do it once a week." }, blocks: [] }
  }
  if (topic === "ads") {
    const [{ getAdsData }, { getRoas, roasLine }] = await Promise.all([import("@/lib/workspace/ads"), import("@/lib/roas/sources")])
    const [ads, roas] = await Promise.all([within(getAdsData(user), 25_000), within(getRoas(user), 25_000)])
    if (!ads) return { data: { note: "The ad numbers didn't load just now." }, blocks: [] }
    if (!ads.metaConnected && !ads.googleConnected) return { data: { connected: false, note: "No ad account is connected yet." }, blocks: [] }
    const line = roas ? roasLine(roas, 30) : null
    return {
      data: { live: ads.live, monthly_limit: ads.budget, results: ads.results.map((r) => ({ platform: r.platform, days: r.days, spend: r.spend, clicks: r.clicks, leads: r.leads, cost_per_lead: r.perLead })), return_on_ad_spend_30_days: line ?? "No tracked sales yet, so there is no return number." },
      blocks: ads.results.length ? [{ kind: "receipt", title: "Your ads", sub: line ?? undefined, items: ads.results.map((r) => `${r.platform} · ${r.days} days: ${r.spend} spent, ${r.clicks} clicks${r.leads ? `, ${r.leads} leads` : ""}${r.perLead ? ` (${r.perLead} each)` : ""}`) }] : [],
    }
  }
  if (topic === "scheduled") {
    const going = await getGoing(user)
    return {
      data: { items: going.map((g) => ({ kind: g.kind === "gbp" ? "google" : g.kind === "site" ? "blog" : "social", id: g.id, title: g.title, when: g.when, at: g.at, where: g.lane })) },
      blocks: going.length ? [{ kind: "receipt", title: "Going out soon", sub: `${going.length} scheduled`, items: going.map((g) => `${g.when} · ${g.lane}: ${clip(g.big || g.title, 60)}`) }] : [],
    }
  }
  const done = await getDone(user.id, 7)
  return {
    data: { days: 7, done: done.map((d) => ({ what: d.text, when: d.when, kind: d.kind })) },
    blocks: done.length ? [{ kind: "log", title: `${done.length} ${done.length === 1 ? "thing" : "things"} I did in the last 7 days`, open: true, items: done.map((d) => ({ text: d.text, at: d.when, href: d.href ?? d.open })) }] : [],
  }
}

async function waiting(user: User): Promise<WaitingItem[]> {
  const out: WaitingItem[] = []
  const b = await buildBriefing(user.id, { v2: true }).catch(() => null)
  for (const it of b?.inbox ?? []) {
    if (it.kind === "review" && it.text) out.push({ kind: "review", id: it.id, title: it.title, text: it.text, status: "draft", customer_review: it.quote })
    else if (it.kind === "gbp") out.push({ kind: "google", id: it.id, title: "Google post", text: it.text, status: "draft" })
    else if (it.kind === "post") out.push({ kind: "blog", id: it.id, title: it.title, text: it.text, status: "draft" })
    else if (it.kind === "social") for (const p of it.posts) out.push({ kind: "social", id: p.id, title: clip(p.text.split("\n")[0], 80), text: p.text, status: "draft", at: p.when })
  }
  if (hasPro(user)) {
    const { listCampaigns } = await import("@/lib/email-campaigns/store")
    const draft = (await listCampaigns(user.id, 6).catch(() => [])).find((r) => r.c.status === "draft" && !r.c.via)
    if (draft) out.push({ kind: "email", id: draft.id, title: draft.c.subject, text: draft.c.paragraphs.join("\n\n"), status: "draft" })
  }
  for (const g of await getGoing(user).catch(() => [])) out.push({ kind: g.kind === "gbp" ? "google" : g.kind === "site" ? "blog" : "social", id: g.id, title: g.title, text: g.text, status: "scheduled", at: g.at })
  return out
}

async function write(user: User, kind: "social" | "google" | "blog" | "email", topic: string): Promise<Written> {
  if (kind === "email") {
    const { writeCampaign } = await import("@/lib/email-campaigns/write")
    const { createCampaign, listCampaigns, updateCampaign } = await import("@/lib/email-campaigns/store")
    // Same as the Email & Flows "write" action: one draft at a time, the new one replaces the old.
    const made = await once(`email-write:${user.id}`, async () => {
      const existing = await listCampaigns(user.id, 10)
      const c = await writeCampaign(user.id, { topic, avoid: existing.filter((r) => r.c.status === "handed").slice(0, 4).map((r) => r.c.subject) }).catch((e) => {
        // The writer found nothing real to build on: a sentence the chat can say, with the one question.
        if (isNeedsOwnerNote(e)) throw new Error(`I only write customer emails from real facts, and I need one from you first. ${OWNER_QUESTION}`)
        throw e
      })
      for (const d of existing.filter((r) => r.c.status === "draft")) await updateCampaign(d.id, { status: "deleted" })
      return createCampaign(user.id, { v: 1, status: "draft", ...c })
    })
    return { kind: "email", id: made.id, title: made.c.subject, text: made.c.paragraphs.join("\n\n"), image: null }
  }
  const made = await once(`chat-write:${user.id}:${kind}:${topic.toLowerCase().slice(0, 80)}`, () => makeFromIdea(user, { title: topic, format: kind }))
  return { kind: made.kind, id: made.id, title: made.title, text: made.text, image: made.image, accounts: made.accounts }
}

async function item(user: User, kind: GoKind, id: string): Promise<ItemState | null> {
  if (kind === "social") {
    const p = await getPost(user.id, id).catch(() => null)
    if (!p) return null
    return { kind, id, status: p.status === "draft" || p.status === "failed" ? "draft" : p.status === "scheduled" ? "scheduled" : "done", title: p.title || clip(p.text.split("\n")[0], 80), text: p.text, image: p.imageId ? imageUrl(p.imageId) : null, at: p.scheduledFor ?? null }
  }
  if (kind === "gbp") {
    const g = await db.gbpPost.findFirst({ where: { id, userId: user.id } })
    if (!g) return null
    return { kind, id, status: g.status === "posted" ? "done" : g.status === "scheduled" ? "scheduled" : "draft", title: "Google post", text: g.content, at: g.scheduledFor?.toISOString() ?? null }
  }
  if (kind === "site") {
    const d = await db.mockActivity.findFirst({ where: { id, userId: user.id, type: "post_draft" } })
    if (!d) return null
    const m = (d.metadata ?? {}) as { title?: string; markdown?: string; status?: string; scheduledFor?: string; imageId?: string | null }
    return { kind, id, status: m.status === "published" ? "done" : m.status === "scheduled" ? "scheduled" : "draft", title: m.title ?? "New post", text: m.markdown ?? "", image: m.imageId ? imageUrl(m.imageId) : null, at: m.scheduledFor ?? null }
  }
  if (kind === "review") {
    const r = await db.gmbReview.findFirst({ where: { id, userId: user.id }, select: { authorName: true, rating: true, reply: true } })
    if (!r) return null
    return { kind, id, status: r.reply ? "done" : "draft", title: `Your reply to ${r.authorName}’s ${r.rating}-star review`, text: r.reply ?? (await savedReviewDraft(user.id, id)) ?? "" }
  }
  const { getCampaign } = await import("@/lib/email-campaigns/store")
  const row = await getCampaign(user.id, id).catch(() => null)
  if (!row || row.c.status === "deleted") return null
  return { kind, id, status: row.c.status === "draft" && !row.c.via ? "draft" : "done", title: row.c.subject, text: row.c.paragraphs.join("\n\n") }
}

async function saveText(user: User, kind: "social" | "gbp" | "review", id: string, text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (kind === "social") {
    const p = await getPost(user.id, id)
    if (!p || p.status !== "draft") return { ok: false, error: "That post isn’t a draft any more." }
    // One text for every platform now: the older per-platform versions would still be sent otherwise.
    await savePost(user.id, { ...p, text, texts: null })
    return { ok: true }
  }
  if (kind === "gbp") {
    const r = await db.gbpPost.updateMany({ where: { id, userId: user.id, status: "draft" }, data: { content: text } })
    return r.count ? { ok: true } : { ok: false, error: "That update isn’t a draft any more." }
  }
  const review = await db.gmbReview.findFirst({ where: { id, userId: user.id, reply: null }, select: { id: true } })
  if (!review) return { ok: false, error: "That review already has a reply." }
  await db.mockActivity.create({ data: { userId: user.id, type: REVIEW_DRAFT, title: "Rewrote a review reply", metadata: { reviewId: id, text } } })
  return { ok: true }
}

async function rule(user: User, op: "add" | "remove", list: "banned_word" | "always_say" | "hashtag", raw: string): Promise<{ ok: true; changed: boolean; items: string[] } | { ok: false; error: string }> {
  const g = normalizeGuardrails((await getAgentSettings(user.id)).guardrails ?? EMPTY_GUARDRAILS)
  const key = list === "banned_word" ? "banned" : list === "always_say" ? "alwaysSay" : "hashtags"
  const value = list === "hashtag" ? normalizeTag(raw) : raw.replace(/\s+/g, " ").trim()
  if (!value) return { ok: false, error: list === "hashtag" ? "That isn’t a hashtag I can use (letters and numbers only)." : "That’s empty." }
  const cur = g[key]
  const has = cur.some((x) => x.toLowerCase() === value.toLowerCase())
  if (op === "add" ? has : !has) return { ok: true, changed: false, items: cur }
  if (op === "add" && cur.length >= 40) return { ok: false, error: "That list is full (40). Remove one first." }
  const next = op === "add" ? [...cur, value] : cur.filter((x) => x.toLowerCase() !== value.toLowerCase())
  const saved = await saveGuardrails(user.id, { ...g, [key]: next })
  return { ok: true, changed: true, items: saved[key] }
}

async function social(user: User, i: import("./tools").ToolInput<"social_help">): Promise<{ data: unknown; blocks: Block[] }> {
  const copy = (text: string): Block => ({ kind: "chips", items: [{ label: "Copy it", action: { type: "copy", text, done: "Copied." }, primary: true }] })
  const facts = { business: user.businessName ?? "", owner: user.fullName?.split(" ")[0] ?? null, what: null, website: user.websiteUrl, city: user.city }
  if (i.what === "mentions") {
    const { latestMentions } = await import("@/lib/social/listen")
    const m = await latestMentions(user.id, 14)
    if (!m) return { data: { found: false, note: "I haven't searched the web for mentions yet. My weekly check does it; nothing found so far." }, blocks: [] }
    const top = m.mentions.slice(0, 8)
    return { data: { at: m.at, mentions: top.map((x) => ({ page: x.host, title: x.title, about: x.about === "you" ? "you" : `a rival (${x.who})`, do: x.action, why: x.why, draft: x.draft })) }, blocks: top.length ? [{ kind: "receipt", title: "Where you were named", sub: "on the web, not social comments", items: top.map((x) => `${x.host}: ${clip(x.title, 70)} (${x.action === "reply" ? "reply" : x.action === "thank" ? "thank them" : "just logged"})`) }] : [] }
  }
  if (i.what === "creator_brief") {
    const { creatorBrief } = await import("@/lib/creators/brief")
    if (!i.creator || !i.platform || !i.deal || !i.message) return { data: { error: "I need the creator's name, the platform, the kind of deal (paid, free product, affiliate or ambassador) and the one message. Ask for what is missing." }, blocks: [] }
    const b = creatorBrief(facts, { creator: i.creator, platform: i.platform, deal: i.deal, message: i.message, deliverables: i.deliverables ?? undefined })
    return { data: { title: b.title, todo: b.todo }, blocks: [{ kind: "doc", title: b.title, meta: "draft · I never send it, you do", text: b.body }, copy(b.body)] }
  }
  if (i.what === "check_disclosure") {
    const { disclosureProblems } = await import("@/lib/creators/brief")
    if (!i.text) return { data: { error: "Ask the owner to paste the creator's caption." }, blocks: [] }
    const p = disclosureProblems(i.text, { business: user.businessName ?? undefined, video: i.platform === "tiktok" || i.platform === "youtube" })
    return { data: { ok: !p.some((x) => x.level === "fix"), problems: p }, blocks: [{ kind: "receipt", title: p.length ? "Fix before it goes live" : "Disclosure looks clear", items: p.length ? p.map((x) => x.text) : ["A clear label near the start of the caption."] }] }
  }
  const c = await import("@/lib/social/community")
  const cf = { business: user.businessName ?? "", type: user.businessType, city: user.city, state: user.state }
  if (i.what === "community") {
    const t = c.weeklyCommunity(cf)
    return { data: { tasks: t.map((x) => ({ where: x.where, what: x.what, search: x.search?.url ?? null, rule: x.rule })), you_do_the_joining: true }, blocks: [{ kind: "receipt", title: "In the groups this week", sub: "you join and answer; I did the searching", items: t.map((x) => `${x.where}: ${x.what}`) }, { kind: "chips", items: t.filter((x) => x.search).map((x) => ({ label: `${x.where}: ${x.search!.label}`, action: { type: "link" as const, href: x.search!.url } })) }] }
  }
  if (!i.text) return { data: { error: "Ask the owner to paste the group's question." }, blocks: [] }
  const a = c.answerShell(i.text, cf)
  return { data: { draft: a.draft, todo: a.todo }, blocks: [{ kind: "doc", title: "Answer for the group", meta: "draft · you post it", text: a.draft }, copy(a.draft)] }
}

async function reputation(user: User, i: ToolInput<"reputation">): Promise<{ data: unknown; blocks: Block[] }> {
  if (i.topic === "testimonials") {
    const all = await listTestimonials(user.id, 50)
    const ok = usable(all)
    return {
      data: { saved: all.length, usable: ok.map((t) => ({ id: t.id, quote: t.quote, line: citeLine(t) })), waiting_for_consent: all.filter((t) => t.consent !== "granted" && !t.withdrawn).map((t) => ({ id: t.id, consent: t.consent, quote: clip(t.quote, 160) })) },
      blocks: ok.length ? [{ kind: "receipt", title: "Customer quotes I can use", sub: `${ok.length} with the customer’s OK`, items: ok.slice(0, 6).map((t) => clip(citeLine(t), 140)) }] : [],
    }
  }
  if (i.topic === "link_requests") {
    const snap = await latestMentions(user.id)
    if (!snap) return { data: { note: "I haven’t searched for mentions yet. It runs monthly." }, blocks: [] }
    const reqs = requestsFor(user, snap)
    return {
      data: { searched: snap.at.slice(0, 10), pages_checked: snap.checked, unlinked: snap.unlinked.length, requests: reqs.map((r) => ({ page: r.mention.url, subject: r.subject, body: r.body, todo: r.todo })), notes: snap.notes },
      blocks: reqs.slice(0, 3).map((r) => ({ kind: "doc" as const, title: `Link request: ${r.mention.host}`, meta: "draft · you send it, I never email a site", text: r.body })),
    }
  }
  const f: KitFacts = { business: user.businessName ?? "our business", owner: user.fullName, city: user.city, website: user.websiteUrl, news: i.kit === "press_release" ? i.detail : null }
  const kit: Kit | null =
    i.kit === "press_release" ? pressRelease(f)
    : i.kit === "partner_pitch" ? partnerPitch(f, i.detail?.trim() || "[partner]")
    : i.kit === "referral_ask" ? referralAsk(f)
    : i.kit === "webinar_plan" ? webinarPlan(f, i.detail?.trim() || "[topic]")
    : i.kit === "testimonial_ask" ? testimonialAsk(f)
    : i.kit === "crisis_reply" ? crisisReply(f)
    : null
  if (!kit) return { data: { error: "Say which kit: press_release, partner_pitch, referral_ask, webinar_plan, testimonial_ask or crisis_reply." }, blocks: [] }
  // LOCAL-OS: a note for the owner to send is checked first (facts only, anything offered is disclosed, partners agreed). The owner's own words count as facts.
  const gate = await gatePitch(user.id, { text: kit.body, facts: [i.detail ?? "", user.fullName ?? "", user.websiteUrl ?? "", f.date ?? ""] })
  if (gate?.block) return { data: { held: true, error: gate.block }, blocks: [] }
  return { data: { title: kit.title, todo: kit.todo }, blocks: [{ kind: "doc", title: kit.title, meta: "draft · you send it, I never do", text: kit.body }] }
}

export function realDeps(user: User): Deps {
  return {
    social: (i) => social(user, i),
    numbers: (topic) => numbers(user, topic),
    reputation: (i) => reputation(user, i),
    waiting: () => waiting(user),
    write: (kind, topic) => write(user, kind, topic),
    item: (kind, id) => item(user, kind, id),
    saveText: (kind, id, text) => saveText(user, kind, id, text),
    bannedHit: async (text) => bannedIn(text, (await getGuardrails(user.id))?.banned ?? []),
    rewriteRoom: async () => {
      const q = await checkQuota(user, "content_piece:draft")
      return q.allowed ? null : q.message ?? "I’ve done all the rewrites your plan covers for now."
    },
    hold: async (kind, id, op) => {
      const r = await holdItem(user, kind, id, op)
      return r.ok ? { ok: true, at: r.scheduledFor ?? null } : { ok: false, error: r.error }
    },
    move: async (kind, id, at) => {
      const r = await moveItem(user, kind, id, at, false)
      return r.ok ? { ok: true, at: r.at } : { ok: false, error: r.error, needsOk: r.needsOk }
    },
    rule: (op, list, value) => rule(user, op, list, value),
    log: (e) => logChat(user.id, e.tool, e.ok, e.summary, e.input),
  }
}

/**
 * Every tool call and every confirmed action is one ledger row: type "chat_tool", actor "chat",
 * and the person who was signed in (`person`) for the team audit trail. Best effort.
 */
export async function logChat(userId: string, tool: string, ok: boolean, summary: string, input?: unknown): Promise<void> {
  try {
    const a = ctxActor()
    let brief = ""
    try { brief = JSON.stringify(input ?? {}).slice(0, 600) } catch { brief = "" }
    await db.mockActivity.create({
      data: { userId, type: "chat_tool", title: clip(summary, 180), metadata: { tool, ok, input: brief, actor: "chat", person: a ? { clerkId: a.clerkId, role: a.role, email: a.email ?? null, name: a.name ?? null } : null } },
    })
  } catch (err) {
    console.error("[chat] tool call not logged:", err instanceof Error ? err.message : err)
  }
}
