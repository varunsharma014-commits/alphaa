// The shared local checks (local-os-core.mjs, copied from the shared source, never edited here) for ONE customer's local work:
// review requests, Google posts, review replies, listing edits, local pages, partner and press notes, and saved Google data.
// Nothing is inherited from Winnie or another customer. A check with no data to judge is "unchecked": it is counted and shown, never passed.
// Each workflow is stopped only by the codes scoped to it (blocks_review_ask, blocks_gbp_post, blocks_reply_post, blocks_listing_edit,
// blocks_page_publish, blocks_pr_pitch, blocks_sync). A blocker stops the action and says why in plain words; warnings ride along.
// Set LOCAL_OS_ENFORCE=off to show blockers as warnings only (a kill switch, not the default).
// One rule does not depend on that switch: a reply to a 1 to 3 star review never posts on its own (see autoReplyAllowed).
// Tests: scripts/test-local-os.ts
import { gateGbpPost, gateListingEdit, gatePagePublish, gatePrPitch, gateReply, gateReviewAsk, gateSync, type LocalConfig, type LocalReport } from "./local-os-core.mjs"

export const enforcing = () => process.env.LOCAL_OS_ENFORCE !== "off"

/** The only replies that may post without a person tapping approve: 4 and 5 stars. Never 1 to 3, whatever Autopilot says, whatever LOCAL_OS_ENFORCE says. */
export const autoReplyAllowed = (stars: number): boolean => stars >= 4

type Ctx = { detail: string; text?: string }
const clip = (s: string) => (s.length > 90 ? `${s.slice(0, 90).trimEnd()}…` : s)

/** What the owner is told, in my words. Each is the rulebook's "what the customer sees" line where it has one. */
const SAY: Record<string, (x: Ctx) => string> = {
  ERR_LOCAL_NAP_MISMATCH: ({ detail }) => `Your name, address or phone is not the same everywhere (${clip(detail)}). Callers may reach the wrong line, so I have not published the page. I have a fix ready for you to approve.`,
  ERR_LOCAL_NAME_KEYWORD_STUFFED: () => "Your Google listing name has extra keywords. Google can suspend profiles for that. I suggest your plain business name.",
  ERR_LOCAL_PROFILE_INCOMPLETE: ({ detail }) => `Your Google listing is missing something (${clip(detail)}). I can help you fill it in.`,
  ERR_LOCAL_BOOKING_LINK_BROKEN: () => "Your booking link has a problem, or it has no tracking tags, so I could not tell which bookings came from Google. I can fix the link.",
  ERR_LOCAL_DUPLICATE_LISTING: () => "It looks like your business is listed twice on one site. Two listings split your reviews. I can show you which ones.",
  ERR_LOCAL_STOCK_PHOTO: () => "This photo looks like a stock image. Only real photos of your place and people go on the profile. Do you have a real one I can use?",
  ERR_LOCAL_REVIEW_UNANSWERED_7D: ({ detail }) => `You have a review waiting for a reply (${clip(detail)}). I drafted one. Read it and tap approve.`,
  ERR_LOCAL_NEGATIVE_AUTOPOST: () => "This reply needs your approval before it goes out. I never post replies to bad reviews on my own.",
  ERR_LOCAL_REPLY_REVEALS_PRIVATE_DETAIL: () => "I held this reply. It mentions a detail about the person or what they booked, and replies must not reveal that. Here is a version without it: ask me and I will rewrite it.",
  ERR_LOCAL_REPLY_PUBLIC_ARGUMENT: () => "I held this reply. It argues with the reviewer in public. I can write a calm one that offers to talk by phone.",
  ERR_LOCAL_INCENTIVISED_REVIEW_ASK: () => "I will not send that review request. Offering something for a review breaks platform rules. Here is a plain thank-you ask instead.",
  ERR_LOCAL_REVIEW_GATING: () => "I will not send a review request only to happy customers, or one that asks for a rating first. The same plain ask goes to everyone.",
  ERR_LOCAL_FAKE_OR_SELF_REVIEW: () => "I will not use a pre-written review, and reviews cannot be posted from owner, staff or Winnie accounts. Customers write their own words.",
  ERR_LOCAL_QUOTE_NO_CONSENT: () => "I cannot use that quote yet. I have no note that the customer said yes. Here is a short message you can send to ask.",
  ERR_LOCAL_INVENTED_CLAIM: ({ detail }) => `I held this. It makes a claim I cannot find in your own facts (${clip(detail.replace(/^not in owner facts: /, ""))}). Tell me what is true and I will use that.`,
  ERR_LOCAL_AREA_PAGE_NO_SERVICE: () => "I have not published this page. It targets an area you do not serve. Tell me which areas you really cover.",
  ERR_LOCAL_PROFILE_STALE_30D: () => "You have not posted to your Google listing in a month. A weekly post shows the profile is alive. I can draft one.",
  ERR_LOCAL_RATING_DROP: ({ detail }) => `Your rating has slipped (${clip(detail)}). I can show you what the newest reviews say and draft replies.`,
  ERR_LOCAL_YELP_SOLICITATION: () => "I will not draft a review ask for Yelp. Yelp does not allow businesses to ask for reviews. Google is the place to ask.",
  ERR_LOCAL_STAFF_QUOTA_OR_SCRIPT: () => "I held that ask. It tells the customer what to write, names a person, or ties reviews to a staff quota. Google does not allow any of those. Here is a neutral version.",
  ERR_LOCAL_ON_PREMISES_REQUEST: () => "I do not suggest handing customers a tablet or asking at the desk. Ask after they leave, on their own phone. Here is a text for you to send.",
  ERR_LOCAL_POST_CONTACT_INFO: () => "Your post has a phone number, email or social handle typed into the text. Google can remove it. Use the Call now button instead and I will leave the number out of the words.",
  ERR_LOCAL_DESC_PROMO_OR_LINK: () => "Your description has a link or a price or sale. Google does not allow either in the description. I can move the offer into an Offer post.",
  ERR_LOCAL_REGULATED_POST: () => "This post mentions a regulated product or claim. I held it for you to check against Google's policy before it goes out.",
  ERR_LOCAL_AI_FAKE_PHOTO: () => "This photo looks AI-generated and shows your place or team. Only real photos go on the profile. Do you have a real one I can use?",
  ERR_LOCAL_INSIDER_REVIEW: () => "This ask goes to someone close to the business. I will not ask them for a review unless they say clearly that they are family or staff.",
  ERR_LOCAL_SUPPRESSION_OR_REMOVAL_DEAL: () => "I cannot draft that reply. It threatens legal action or offers something to take a review down. Here is a calm reply that offers to talk by phone.",
  ERR_LOCAL_UNDISCLOSED_PAID_MENTION: () => "You offered the writer something in return. I need a line in the note that says so, so readers know. I will add one.",
  ERR_LOCAL_PARTNER_NO_CONSENT: () => "You mentioned a partner, but I have no note that they agreed. Here is a short message to ask them first.",
  ERR_LOCAL_API_CACHE_30D: ({ detail }) => `My saved Google data is old (${clip(detail)}). I cannot keep it past 30 days. I will refresh it before I go on.`,
  ERR_LOCAL_MISSING_ASK_CONSENT: () => "I have no record that this person agreed to texts or email. Here is a short way to ask for permission first.",
  ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY: () => "This is a health business, so I use a short thank-you with only your phone number. I will not mention anything about the visit or the person.",
}
export const sayCode = (code: string, x: Ctx = { detail: "" }) => (SAY[code] ?? (() => "I could not check this."))(x)

export type LocalGate = {
  /** Plain text when the action must stop, else null. */
  block: string | null
  /** Plain lines shown with the result; they never stop it. */
  warnings: string[]
  /** How many checks had nothing to judge, so were not counted as passed. */
  unchecked: number
  /** Classifier checks with no verdict yet: a person has to look at it (the owner approving does this for their own posts). */
  needsPerson: boolean
  report: LocalReport
}
export function summarise(report: LocalReport, enforce = enforcing()): LocalGate {
  const say = (f: { code: string; detail: string }) => sayCode(f.code, { detail: f.detail })
  const blockers = enforce ? report.blockers.map(say) : []
  const warnings = [...report.warnings, ...(enforce ? [] : report.blockers)].map(say)
  return { block: blockers.length ? blockers.join(" ") : null, warnings, unchecked: report.unchecked.length, needsPerson: report.requires_human_approval, report }
}

// ---------- what I really know about this business (nothing is added to the database for this) ----------
const HEALTH = /\b(dent|doctor|physician|clinic|medical|physio|chiropract|therap|psycholog|counsel|optomet|pharmac|hospital|health|acupunct|naturopath|dermat|surgeon|veterinar|vet\b|midwi|nurs)/i
const AGE = /\b(vape|vaping|tobacco|cannabis|dispensar|liquor|firearm|casino|gambl|bar\b|brewery|distiller)/i
const LEGAL = /\b(law|lawyer|attorney|legal|notary|paralegal)/i
const FINANCE = /\b(financ|mortgage|loan|insur|invest|accountant|bookkeep|tax\b|broker|credit)/i
/** The business type I saved, read as a regulated vertical. A guess from a word list: undefined when there is no type to read, "none" only when the type is known and matches nothing. */
export function verticalOf(businessType: string | null | undefined): NonNullable<LocalConfig["regulated_vertical"]> | undefined {
  const t = (businessType ?? "").trim()
  if (!t) return undefined
  return HEALTH.test(t) ? "health" : AGE.test(t) ? "age_restricted" : LEGAL.test(t) ? "legal" : FINANCE.test(t) ? "finance" : "none"
}

/** Zero-detail thank-yous for a health business: a thank-you and the phone number only. Rotated by the caller. */
export const healthPool = (phone: string | null | undefined): string[] => (phone ? [`Thank you for taking the time to write. You can reach the office at ${phone}.`, `Thank you for your kind words. Our office number is ${phone}.`, `Thank you for writing. If you would like to talk, call the office at ${phone}.`] : [])

export type Known = {
  user: { businessName: string | null; businessType: string | null; city: string | null; websiteUrl: string | null }
  phone?: string | null
  facts?: { label: string; value: string }[]
  quotes?: { id: string; consent: "granted" | "asked" | "none"; withdrawn: boolean }[]
  lastSyncedAt?: Date | string | null
}
/** The per-brand local config, built only from what the app stores. A field that does not exist is left out, so the check using it is "unchecked". */
export function buildLocalConfig(k: Known): LocalConfig {
  const c: LocalConfig = {}
  const v = verticalOf(k.user.businessType)
  if (v) c.regulated_vertical = v
  if (k.user.businessName) c.exact_nap = { name: k.user.businessName, ...(k.phone ? { phone: k.phone } : {}) }
  if (k.facts) c.owner_facts_allowlist = [...k.facts.map((f) => ({ fact: `${f.label} ${f.value}`.trim() })), ...(k.user.businessName ? [{ fact: k.user.businessName }] : []), ...(k.user.city ? [{ fact: k.user.city }] : [])]
  if (k.quotes) c.consent_records = { customer_quotes: k.quotes.map((q) => ({ quote_id: q.id, written_consent_date: q.consent === "granted" ? "on file" : undefined, withdrawn: q.withdrawn || q.consent !== "granted" })) }
  if (v === "health") c.health_reply_pool = healthPool(k.phone)
  return c
}
// Not stored today, so always unchecked or left to the safe default: business_type, hidden_address, locale, consent for text and email asks
// (I store no customer contacts), the insider list, partner consent records, platform policy checks, GBP API authorisation date.

async function known(userId: string): Promise<Known> {
  const [{ db }, { getAgentSettings }, { listTestimonials }] = await Promise.all([import("@/lib/db"), import("@/lib/agent/settings"), import("@/lib/reputation/testimonials")])
  const [user, s, quotes, integ] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessName: true, businessType: true, city: true, websiteUrl: true } }),
    getAgentSettings(userId),
    listTestimonials(userId).catch(() => []),
    db.integration.findUnique({ where: { userId }, select: { lastSyncedAt: true } }).catch(() => null),
  ])
  return {
    user: user ?? { businessName: null, businessType: null, city: null, websiteUrl: null },
    phone: s.locations?.find((l) => l.phone)?.phone ?? null,
    facts: s.known?.facts?.map((f) => ({ label: f.label, value: f.value })),
    quotes: quotes.map((q) => ({ id: q.id, consent: q.consent, withdrawn: q.withdrawn })),
    lastSyncedAt: integ?.lastSyncedAt ?? null,
  }
}
/** Never throws: if it cannot judge, it reports nothing and does not block. */
async function safely<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn() } catch (e) { console.error("[local-os]", e instanceof Error ? e.message : e); return null }
}

// ---------- the gates, one per workflow ----------
export type AskChannel = "email" | "sms" | "print_card"
/** A review request I wrote. Google only; Yelp never; the same neutral ask for everyone. The owner sends it, so consent for a text or email is theirs to hold: not stored here, so unchecked. */
export function gateAsk(text: string, channel: AskChannel, link: string | null, enforce?: boolean, names: (string | null | undefined)[] = []): LocalGate {
  // The business and owner names are theirs, not my wording: "Free Spirit Yoga" is not an offer of something free.
  const words = names.filter((n): n is string => !!n && n.trim().length > 1).reduce((t, n) => t.split(n).join(" "), text)
  return summarise(gateReviewAsk({ channel, text: words, links: link ? [link] : [] }, {}, {}), enforce)
}

/** A Google post or photo before it goes out. `byOwner` = the owner read it and tapped post (counts as the person who reads it against Google's policy); an automatic post never does. */
export async function gatePost(userId: string, i: { text: string; byOwner: boolean; image?: { taken_on_site?: boolean; generated_by?: string; source?: string; kind?: string } }, enforce?: boolean): Promise<LocalGate | null> {
  return safely(async () => {
    const config = buildLocalConfig(await known(userId))
    return summarise(gateGbpPost({ text: i.text, human_review: i.byOwner ? { by: "owner" } : null, ...(i.image ? { image: i.image } : {}) }, config, {}), enforce)
  })
}

/** A reply before it posts to Google. auto = no person is tapping approve. */
export async function gateReplyPost(userId: string, i: { stars: number; text: string; auto: boolean; spamCheckDone?: boolean }, enforce?: boolean): Promise<LocalGate | null> {
  return safely(async () => {
    const config = buildLocalConfig(await known(userId))
    return summarise(gateReply({ stars: i.stars, text: i.text, post_mode: i.auto ? "auto" : "manual", approval: i.auto ? null : "owner", spam_check_done: i.spamCheckDone, regulated_vertical: config.regulated_vertical }, config, {}), enforce)
  })
}

/** A change to the profile name or description. Winnie does not write these to Google today; this is ready for the day it does. */
export function gateListing(i: { signageName?: string | null; proposedName?: string | null; proposedDescription?: string | null }, enforce?: boolean): LocalGate {
  return summarise(gateListingEdit({ signage_name: i.signageName ?? undefined, proposed_profile_name: i.proposedName ?? undefined, proposed_description: i.proposedDescription ?? undefined }, {}, {}), enforce)
}

/** A local page before it goes live on the owner's website. */
export async function gatePage(userId: string, i: { targetArea?: string | null; quotes?: { id: string }[] }, enforce?: boolean): Promise<LocalGate | null> {
  return safely(async () => {
    const config = buildLocalConfig(await known(userId))
    return summarise(gatePagePublish({ ...(i.targetArea ? { page: { target_area: i.targetArea } } : {}), ...(i.quotes?.length ? { quotes: i.quotes } : {}) }, config, {}), enforce)
  })
}

/** A partner or press note I wrote for the owner to send. `facts` are the owner's own words used in it (news, date, phone), which count as owner facts. */
export async function gatePitch(userId: string, i: { text: string; offer?: string | null; disclosureLine?: string | null; facts?: string[] }, enforce?: boolean): Promise<LocalGate | null> {
  return safely(async () => {
    const config = buildLocalConfig(await known(userId))
    const allow = config.owner_facts_allowlist ? [...config.owner_facts_allowlist, ...(i.facts ?? []).filter(Boolean).map((fact) => ({ fact }))] : undefined
    return summarise(gatePrPitch({ pitch_text: i.text, ...(i.offer !== undefined ? { pitch: { offer: i.offer, disclosure_line: i.disclosureLine ?? null } } : {}), ...(allow ? { owner_facts_allowlist: allow } : {}) }, config, {}), enforce)
  })
}

/** Before I use saved Google data: how old it is. The date I have is the last successful sync, the freshest record, so an older one is not caught (unchecked beyond that). */
export async function gateSavedData(userId: string, now = new Date(), enforce?: boolean): Promise<LocalGate | null> {
  return safely(async () => {
    const k = await known(userId)
    return summarise(gateSync({ oldest_record_fetched_on: k.lastSyncedAt ?? undefined, now }, buildLocalConfig(k), {}), enforce)
  })
}

/** A line to add to a result so the owner knows what was not judged. */
export const gateNote = (g: LocalGate | null) => (g ? [...g.warnings, ...(g.unchecked ? [`${g.unchecked} checks had nothing to look at yet, so I did not count them as passed.`] : [])].join(" ") : "")
