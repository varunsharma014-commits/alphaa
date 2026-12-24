// LOCAL-OS v1.0 (32 ERR_LOCAL_* codes, each scoped to the one workflow it gates).
// One source for every brand and for Agent Winnie: growth-ops/local/core. Copies elsewhere are never edited (local/sync-core.sh).
// Pure functions: no network, no clock unless passed (input.now or ctx.now). A check with no data to judge is "unchecked", never a pass.
// Rule text: playbook/local-os.md (section 6). Tests: node --test local/tests/
// Every gate returns { ok, blockers[], warnings[], unchecked[], skipped[], requires_human_approval }.
//   blockers / warnings: { code, action, gate, detail }     unchecked: { code, gate, text }     skipped: codes that do not apply to this input
// classifier+human codes: a pattern hit is a real finding; no hit is NOT a pass. The caller passes a verdict
// (ctx.verdicts.<name> true or false, set by a classifier or a person) or the code stays unchecked and requires_human_approval is true.
export const VERSION = "local-os-core 1.0 (LOCAL-OS v1.0)"

const D = "deterministic", H = "classifier+human"
export const LOCAL_CODES = {
  ERR_LOCAL_NAP_MISMATCH: { action: "blocks_page_publish", gate: D, text: "Name, address or phone differs between profile, site and a listing." },
  ERR_LOCAL_NAME_KEYWORD_STUFFED: { action: "blocks_listing_edit", gate: D, text: "The profile name has words that are not on the sign." },
  ERR_LOCAL_PROFILE_INCOMPLETE: { action: "warning", gate: D, text: "The profile is missing a category, hours, description, logo or cover." },
  ERR_LOCAL_BOOKING_LINK_BROKEN: { action: "warning", gate: D, text: "The booking or call link fails or lacks the tracking tags." },
  ERR_LOCAL_DUPLICATE_LISTING: { action: "warning", gate: H, text: "The same business is listed twice on one platform." },
  ERR_LOCAL_STOCK_PHOTO: { action: "blocks_gbp_post", gate: H, text: "The profile photo is a stock image." },
  ERR_LOCAL_REVIEW_UNANSWERED_7D: { action: "warning", gate: D, text: "A review has waited too long for a reply." },
  ERR_LOCAL_NEGATIVE_AUTOPOST: { action: "blocks_reply_post", gate: D, text: "A 1 to 3 star reply would post without approval or without a spam check." },
  ERR_LOCAL_REPLY_REVEALS_PRIVATE_DETAIL: { action: "blocks_reply_post", gate: H, text: "The reply names a service, date, amount or health detail, or confirms the person is a customer." },
  ERR_LOCAL_REPLY_PUBLIC_ARGUMENT: { action: "blocks_reply_post", gate: H, text: "The reply disputes or blames the reviewer." },
  ERR_LOCAL_INCENTIVISED_REVIEW_ASK: { action: "blocks_review_ask", gate: H, text: "The ask offers money, a discount, a gift or an entry." },
  ERR_LOCAL_REVIEW_GATING: { action: "blocks_review_ask", gate: D, text: "The ask goes only to happy customers or asks for a rating first." },
  ERR_LOCAL_FAKE_OR_SELF_REVIEW: { action: "blocks_review_ask", gate: D, text: "The ask carries pre-written review text, or the review comes from owner, staff or Winnie accounts." },
  ERR_LOCAL_QUOTE_NO_CONSENT: { action: "blocks_page_publish", gate: D, text: "A customer quote has no consent record, or consent was withdrawn." },
  ERR_LOCAL_INVENTED_CLAIM: { action: ["blocks_gbp_post", "blocks_reply_post", "blocks_pr_pitch"], gate: H, text: "A claim is not in the owner facts." },
  ERR_LOCAL_AREA_PAGE_NO_SERVICE: { action: "blocks_page_publish", gate: D, text: "The page targets an area the business does not serve." },
  ERR_LOCAL_PROFILE_STALE_30D: { action: "warning", gate: D, text: "No profile post in 30 days." },
  ERR_LOCAL_RATING_DROP: { action: "warning", gate: D, text: "The average rating dropped by more than chance explains." },
  ERR_LOCAL_YELP_SOLICITATION: { action: "blocks_review_ask", gate: D, text: "The ask names, links or targets Yelp." },
  ERR_LOCAL_STAFF_QUOTA_OR_SCRIPT: { action: "blocks_review_ask", gate: H, text: "A staff review quota, scripted review content, or a request to name a staff member." },
  ERR_LOCAL_ON_PREMISES_REQUEST: { action: "blocks_review_ask", gate: H, text: "The ask is made on the premises or on a kiosk, tablet or shared device." },
  ERR_LOCAL_POST_CONTACT_INFO: { action: "blocks_gbp_post", gate: D, text: "The post text has a typed phone number, email address or social handle." },
  ERR_LOCAL_DESC_PROMO_OR_LINK: { action: "blocks_listing_edit", gate: D, text: "The description has a link, price, offer or sale." },
  ERR_LOCAL_REGULATED_POST: { action: "blocks_gbp_post", gate: H, text: "The post promotes a regulated product or claim with no human policy review." },
  ERR_LOCAL_AI_FAKE_PHOTO: { action: "blocks_gbp_post", gate: H, text: "An AI-generated or edited storefront, team or work photo." },
  ERR_LOCAL_INSIDER_REVIEW: { action: "blocks_review_ask", gate: D, text: "The ask goes to an owner, staff member or relative with no disclosure." },
  ERR_LOCAL_SUPPRESSION_OR_REMOVAL_DEAL: { action: "blocks_reply_post", gate: H, text: "The reply threatens legal action or offers payment or a gift to remove or change a review." },
  ERR_LOCAL_UNDISCLOSED_PAID_MENTION: { action: "blocks_pr_pitch", gate: H, text: "The pitch offers a gift or payment for a mention with no disclosure line." },
  ERR_LOCAL_PARTNER_NO_CONSENT: { action: "blocks_pr_pitch", gate: D, text: "The pitch uses a partner name, logo, face or quote with no consent record." },
  ERR_LOCAL_API_CACHE_30D: { action: "blocks_sync", gate: D, text: "Stored Google data is older than 30 days, or is combined with other data." },
  ERR_LOCAL_MISSING_ASK_CONSENT: { action: "blocks_review_ask", gate: D, text: "A text or email ask has no consent record, or the person opted out or already reviewed." },
  ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY: { action: "blocks_reply_post", gate: D, text: "A health business reply is not from the zero-detail pool with the phone number only." },
}
export const ALL_LOCAL_CODES = Object.keys(LOCAL_CODES)
export const ACTIONS = ["blocks_review_ask", "blocks_gbp_post", "blocks_reply_post", "blocks_listing_edit", "blocks_page_publish", "blocks_pr_pitch", "blocks_sync", "warning"]
const actionsOf = (code) => [].concat(LOCAL_CODES[code].action)
export const codesFor = (action) => ALL_LOCAL_CODES.filter((c) => actionsOf(c).includes(action))

// Every number in the rulebook. ALL are starting values: tune on data.
export const THRESHOLDS = {
  _note: "Starting values from LOCAL-OS v1.0. Tune on data.",
  negative_reply_hours: 48,        // 1 to 3 star: target 24 to 48 hours; warn past 48
  positive_reply_days: 7,          // 4 to 5 star: target 5 to 7 days; warn at 7
  stale_profile_post_days: 30,
  api_cache_max_days: 30,          // Google Business Profile API terms: hard maximum
  rating_drop: { window_days: 30, min_new_reviews: 10, min_drop: 0.2, standard_errors: 2, thin_low_star_count: 2, thin_low_star_max: 2 },
  ask_within_days: 2,              // ask soon after the job, within 2 days
  min_real_photos: 10,
  suggested_edit_response_days: 4, // Google gives 4 days to accept or reject a suggested edit
}

const known = (v) => v !== undefined && v !== null && !(typeof v === "number" && Number.isNaN(v))
const str = (v) => (typeof v === "string" ? v : "")
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
const digits = (s) => String(s ?? "").replace(/\D+/g, "")
const toMs = (d) => { const t = d instanceof Date ? d.getTime() : Date.parse(d); return Number.isFinite(t) ? t : null }
const DAY = 864e5

// ---------- text patterns (deterministic) ----------
export const RX = {
  yelp: /\byelp(\.com)?\b/i,
  phone: /(?:\+?\d{1,2}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{3}[\s.-]\d{4}\b/,
  email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/,
  handle: /(?:^|[\s(])@[A-Za-z0-9_.]{2,}/,
  link: /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|ca|net|org|co|io|biz|info|shop|app|uk|au)\b/i,
  promo: /\$\s?\d|\b\d+(?:\.\d+)?\s?(?:%|percent|per cent)|\b(?:discounts?|sales?|coupons?|promo(?:tion)?s?|deals?|offers?|specials?|bogo)\b/i,
  incentive: /\b(?:discounts?|\d+\s?%\s?off|percent off|free|gift(?:\s?cards?)?|vouchers?|coupons?|rewards?|prizes?|raffle|giveaway|sweepstakes?|freebies?|bonus|store credit|in exchange|in return|cash|chance to win|enter(?:ed)? (?:you )?(?:in|into) (?:a|the) (?:draw|raffle|contest)|\$\s?\d+\s?off)\b/i,
  script: /\b(?:please )?(?:write|say|mention|include|post)\s+(?:that|how|the|about)\b|\b(?:copy and paste|paste this|use these words)\b/i,
  quota: /\b(?:quota|must (?:collect|get)|required to (?:collect|get)|each (?:technician|tech|staff|employee|team member|person)s? (?:must|should|needs? to))\b[^.]*\breviews?\b|\b\d+\s+reviews?\s+(?:per|a|each)\s+(?:week|day|month|person|technician|tech|shift)\b/i,
  onPremises: /\b(?:tablet|kiosk|shared device|front desk|counter|before you leave|while you(?:'| a)?re here|on site|on premises|in store|ipad)\b/i,
  ratingFirst: /\b(?:1\s*(?:to|-)\s*(?:5|10)|out of (?:5|10)|rate (?:us|your|our)|score)\b/i,
  conditional: /\bif\b[^.]*\b(?:4|5|four|five|great|happy|satisfied|good)\b/i,
  prewritten: /\b(?:here is a review|here's a review|copy and paste|paste this|you can paste)\b/i,
  argument: /\b(?:that(?:'s| is) not true|that is false|you(?:'re| are) (?:wrong|lying|mistaken)|you were (?:not|never)|you (?:did not|didn't|failed to)|our records show|actually,? you|your fault|untrue)\b/i,
  removalThreat: /\b(?:lawyers?|attorneys?|legal action|lawsuit|sue you|defam(?:ation|atory)|take legal)\b/i,
  removalPay: /\b(?:refund|pay(?:ing)? you|gift|discount|credit|free|compensat\w+|reimburse\w*)\b[^.]{0,60}\b(?:remove|take (?:it )?down|delete|change|edit|update|withdraw)\b|\b(?:remove|take down|delete|withdraw)\b[^.]{0,30}\b(?:this|the|your) review\b/i,
  privateDetail: /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?|\d{4}-\d{2}-\d{2})\b|\$\s?\d|\byour (?:appointment|visit|treatment|facial|massage|order|booking|service|procedure|surgery|consult(?:ation)?|session|stay|purchase|delivery|install(?:ation)?|repair|prescription|diagnosis|invoice|quote)\b|\bas (?:a|our) (?:valued )?(?:customer|patient|client)\b|\bthank(?:s| you) for (?:being|choosing) (?:a|our) (?:customer|client|patient)\b/i,
  superlative: /\b(?:best|#\s?1|number one|top[- ]rated|leading|award[- ]winning|voted|ranked|rated|most trusted|finest|premier|world[- ]class)\b[^.!?]*/gi,
  regulated: /\b(?:vape|vaping|tobacco|cigar\w*|cannabis|marijuana|alcohol|liquor|firearms?|guns?|ammo|prescriptions?|pharmac\w+|cures?|miracle|weight loss|loans?|invest\w*|crypto\w*|gambl\w*|casino|betting|payday)\b/i,
  paidGift: /\b(?:free|gift|payment|paid|sponsor\w*|comp(?:limentary)?|discount|voucher|cash|sample|swag|product for review)\b/i,
  partnerSpeech: /\b(?:work(?:s|ed)? with|partner(?:s|ed)? with|clients? (?:include|are)|customers? (?:include|are)|trusted by|featured (?:by|with)|(?:supply|supplies|supplied)(?:\s+[a-z]+){0,3}\s+to)\s+((?:[A-Z][\w&'-]*)(?:\s+[A-Z][\w&'-]*)*)/g,
  partnerUse: /\b(?:their|its|the partner's)\s+(logo|name|face|photo|quote)\b/gi,
}

// ---------- result builder ----------
function run(workflow, verdicts = {}) {
  const r = { blockers: [], warnings: [], unchecked: [], skipped: [], human: false }
  const row = (code, detail) => ({ code, action: workflow, gate: LOCAL_CODES[code].gate, detail })
  return {
    r, v: verdicts || {},
    fail(code, detail) { (workflow === "warning" ? r.warnings : r.blockers).push(row(code, detail)) },
    need(code, text) { r.unchecked.push({ code, gate: LOCAL_CODES[code].gate, text }); if (LOCAL_CODES[code].gate === H) r.human = true },
    skip(code) { r.skipped.push(code) },
    /** classifier+human: a caller verdict wins (true = fail, false = pass); a pattern hit fails; otherwise unchecked. */
    verdict(code, name, hit, detail, needText) {
      const vd = this.v[name]
      if (vd === true) this.fail(code, detail || "flagged by a reviewer")
      else if (vd === false) return
      else if (hit) this.fail(code, detail)
      else this.need(code, needText || "A person must confirm.")
    },
    done() { return { version: VERSION, workflow, ok: r.blockers.length === 0, blockers: r.blockers, warnings: r.warnings, unchecked: r.unchecked, skipped: r.skipped, requires_human_approval: r.human } },
  }
}
const cfgOf = (c) => c || {}

// ---------- shared checks ----------
function inventedClaims(text, allowlist) {
  const facts = (allowlist || []).map((f) => norm(typeof f === "string" ? f : f?.fact))
  const inFacts = (s) => { const n = norm(s); return !!n && facts.some((f) => f.includes(n) || n.includes(f)) }
  const clean = String(text || "").replace(new RegExp(RX.phone.source, "g"), " ")
  const out = []
  for (const m of clean.matchAll(RX.superlative)) { const claim = m[0].trim(); if (!inFacts(claim) && !inFacts(claim.split(/\s+/).slice(0, 3).join(" "))) out.push(claim.slice(0, 60)) }
  for (const m of clean.matchAll(/\b\d[\d,]*(?:\.\d+)?\+?/g)) {
    const tok = m[0].replace(/[,+]/g, ""); if (tok.replace(/\D/g, "").length < 2) continue
    if (!facts.some((f) => f.replace(/,/g, "").includes(tok))) out.push(m[0])
  }
  return out
}
function claimCheck(g, text, allowlist) {
  const code = "ERR_LOCAL_INVENTED_CLAIM"
  if (!str(text)) return g.skip(code)
  if (!known(allowlist)) {
    if (g.v.invented_claim === true) return g.fail(code, "flagged by a reviewer")
    if (g.v.invented_claim === false) return
    return g.need(code, "Needs the owner facts allowlist to judge claims, awards, rankings and numbers.")
  }
  const found = inventedClaims(text, allowlist)
  g.verdict(code, "invented_claim", found.length > 0, `not in owner facts: ${found.join("; ")}`, "No claim words found, but a person must confirm nothing is invented.")
}

// ---------- gateReviewAsk ----------
/**
 * input: { channel "email"|"sms"|"in_person"|"print_card"|..., text, links[], platforms[], method, recipients[], contact {id},
 *   contacts[], consent_records[], opted_out, already_reviewed, disclosure_in_ask, recipient_filter, prewritten_review_text,
 *   posting_account, internal_memo }
 * config: local_config (insider_list, consent_records.review_ask, business_domains[], staff_names[])
 * ctx: { verdicts: { incentivised, staff_script, on_premises } }
 */
export function gateReviewAsk(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_review_ask", ctx.verdicts), cfg = cfgOf(config), text = str(input.text ?? input.ask_text)
  const hay = [text, ...(input.links || input.platform_links || []), ...(input.platforms || [])].join(" ")
  // Yelp: any ask that names, links or targets it. Hard-blocked whatever allowed_review_platforms says.
  if (RX.yelp.test(hay)) g.fail("ERR_LOCAL_YELP_SOLICITATION", "the ask names or links Yelp")
  // Incentive
  if (text) g.verdict("ERR_LOCAL_INCENTIVISED_REVIEW_ASK", "incentivised", g.v.incentivised !== false && RX.incentive.test(text), `offers something for a review: "${(text.match(RX.incentive) || [""])[0]}"`, "No reward words found, but a person must confirm the ask offers nothing in return.")
  else g.need("ERR_LOCAL_INCENTIVISED_REVIEW_ASK", "Needs the ask text.")
  // Gating
  const rf = input.recipient_filter
  const filterByMood = rf && typeof rf === "object" && Object.keys(rf).some((k) => /satisf|rating|score|mood|sentiment|happy/i.test(k))
  if (filterByMood || (RX.ratingFirst.test(text) && RX.conditional.test(text))) g.fail("ERR_LOCAL_REVIEW_GATING", filterByMood ? "sent only to customers who scored high" : "asks for a rating first, then sends only happy customers to review")
  else if (!text && !known(rf)) g.need("ERR_LOCAL_REVIEW_GATING", "Needs the ask text and who it goes to.")
  // Fake or self review
  const acct = str(input.posting_account).toLowerCase(), domains = (cfg.business_domains || []).map((d) => d.toLowerCase())
  const selfAcct = !!acct && (/winnie/.test(acct) || domains.some((d) => acct.endsWith("@" + d)) || (cfg.insider_list || []).some((i) => norm(i).includes(norm(acct))))
  if (input.prewritten_review_text === true || RX.prewritten.test(text) || selfAcct) g.fail("ERR_LOCAL_FAKE_OR_SELF_REVIEW", selfAcct ? "the review would be posted from an owner, staff or Winnie account" : "the ask carries pre-written review text")
  else if (!text && !known(input.prewritten_review_text)) g.need("ERR_LOCAL_FAKE_OR_SELF_REVIEW", "Needs the ask text.")
  // Staff quota, script, naming staff
  const nameStaff = (cfg.staff_names || []).some((n) => new RegExp(`\\b${String(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text))
  const quota = RX.quota.test(str(input.internal_memo)) || RX.quota.test(text)
  const scripted = RX.script.test(text) || /\b(?:ask for|name)\s+(?:a |the |your )?(?:staff|technician|team member|server|stylist)\b/i.test(text)
  g.verdict("ERR_LOCAL_STAFF_QUOTA_OR_SCRIPT", "staff_script", g.v.staff_script !== false && (quota || scripted || nameStaff), quota ? "a staff review quota" : nameStaff ? "asks the customer to name a staff member" : "scripts what the customer should write", "No quota or script words found, but a person must confirm there is no quota, script or request to name staff.")
  // On premises
  const ch = str(input.channel), where = [str(input.method), text].join(" ")
  const shared = /^(in_person|kiosk|tablet|shared_device)$/.test(ch)
  if (g.v.on_premises === true || (g.v.on_premises !== false && ((shared && RX.onPremises.test(where)) || /before you leave|while you(?:'| a)?re here/i.test(text)))) g.fail("ERR_LOCAL_ON_PREMISES_REQUEST", "the ask is made on the premises or on a shared device; ask after they leave, on their own device")
  else if (g.v.on_premises === false) { /* cleared by a person */ }
  else if (ch === "print_card") g.need("ERR_LOCAL_ON_PREMISES_REQUEST", "A printed card at the counter is scanned on the customer's own phone, but Google also bans pressing for a review on the premises. A person must confirm how it is handed over.")
  else if (ch === "email" || ch === "sms") { /* sent after the visit, to their own device: nothing on the premises to find */ }
  else g.need("ERR_LOCAL_ON_PREMISES_REQUEST", "Needs the channel and how the ask is made.")
  // Insider
  const insiders = [...(cfg.insider_list || []), ...(input.insider_list || [])].map((s) => String(s).toLowerCase())
  const rec = (input.recipients || []).map((x) => String(x).toLowerCase())
  if (!insiders.length && !rec.length) g.skip("ERR_LOCAL_INSIDER_REVIEW")
  else if (!rec.length) g.need("ERR_LOCAL_INSIDER_REVIEW", "Needs who the ask goes to.")
  else { const hit = rec.filter((x) => insiders.some((i) => i.includes(x) || x.includes(i.split(" ")[0]))); if (hit.length && input.disclosure_in_ask !== true) g.fail("ERR_LOCAL_INSIDER_REVIEW", `goes to an owner, staff member or relative (${hit.join(", ")}) with no disclosure`) }
  // Consent (text and email only)
  const contacts = input.contacts || (input.contact ? [input.contact] : [])
  if (ch !== "sms" && ch !== "email") g.skip("ERR_LOCAL_MISSING_ASK_CONSENT")
  else if (!contacts.length) g.need("ERR_LOCAL_MISSING_ASK_CONSENT", "Needs the contact this text or email goes to, to look up a consent record.")
  else {
    const records = input.consent_records ?? input.consent_records_review_ask ?? cfg.consent_records?.review_ask ?? []
    for (const c of contacts) {
      const rc = records.find((x) => x && x.contact_id === c.id && (!x.channel || x.channel === ch))
      if (!rc) g.fail("ERR_LOCAL_MISSING_ASK_CONSENT", `no consent record for ${ch} to ${c.id ?? "this contact"}`)
      else if (rc.opted_out === true || input.opted_out === true) g.fail("ERR_LOCAL_MISSING_ASK_CONSENT", `${c.id} opted out`)
      else if (rc.already_reviewed === true || input.already_reviewed === true) g.fail("ERR_LOCAL_MISSING_ASK_CONSENT", `${c.id} already reviewed`)
    }
  }
  return g.done()
}

// ---------- gateGbpPost (posts and photo uploads) ----------
/**
 * input: { text, post_type, call_now_button, image { source, reverse_image_matches, taken_on_site, generated_by, kind }, human_review, regulated_vertical, owner_facts_allowlist }
 * config: { regulated_vertical, owner_facts_allowlist }   ctx: { verdicts: { stock_photo, ai_photo, invented_claim, regulated } }
 */
export function gateGbpPost(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_gbp_post", ctx.verdicts), cfg = cfgOf(config), text = str(input.text ?? input.post_text)
  // Typed contact details
  if (!text) g.need("ERR_LOCAL_POST_CONTACT_INFO", "Needs the post text.")
  else { const hits = [RX.phone.test(text) && "phone number", RX.email.test(text) && "email address", RX.handle.test(text) && "social handle"].filter(Boolean); if (hits.length) g.fail("ERR_LOCAL_POST_CONTACT_INFO", `typed ${hits.join(", ")}; use the Call now button`) }
  claimCheck(g, text, input.owner_facts_allowlist ?? cfg.owner_facts_allowlist)
  // Regulated
  const vertical = input.regulated_vertical ?? cfg.regulated_vertical, reviewed = !!input.human_review
  if (g.v.regulated === true && !reviewed) g.fail("ERR_LOCAL_REGULATED_POST", "regulated content with no human policy review")
  else if (g.v.regulated === false || reviewed) { /* cleared by a person */ }
  else if ((known(vertical) && vertical !== "none") || RX.regulated.test(text)) g.fail("ERR_LOCAL_REGULATED_POST", RX.regulated.test(text) ? `mentions a regulated product ("${text.match(RX.regulated)[0]}") with no human policy review` : `${vertical} business post with no human policy review`)
  else g.need("ERR_LOCAL_REGULATED_POST", "No regulated words found, but a person must confirm the post against Google's restricted content policy.")
  // Photos
  const img = input.image
  if (!img) { g.skip("ERR_LOCAL_STOCK_PHOTO"); g.skip("ERR_LOCAL_AI_FAKE_PHOTO") } else {
    const stock = /stock|shutterstock|getty|unsplash|pexels|istock|adobe/i.test(str(img.source)) || (img.taken_on_site === false && (img.reverse_image_matches ?? 0) > 0)
    if (img.taken_on_site === true) { if (g.v.stock_photo === true) g.fail("ERR_LOCAL_STOCK_PHOTO", "flagged by a reviewer") }
    else g.verdict("ERR_LOCAL_STOCK_PHOTO", "stock_photo", stock, `the image matches a stock source${img.reverse_image_matches ? ` (${img.reverse_image_matches} matches)` : ""} and was not taken at the business`, "Needs to know the photo was taken at the business.")
    const ai = !!img.generated_by || img.ai_generated === true
    const realKind = !img.kind || /store|shop|team|staff|work|premises|exterior|interior/i.test(str(img.kind))
    if (img.taken_on_site === true && !ai) { if (g.v.ai_photo === true) g.fail("ERR_LOCAL_AI_FAKE_PHOTO", "flagged by a reviewer") }
    else g.verdict("ERR_LOCAL_AI_FAKE_PHOTO", "ai_photo", ai && realKind, `an AI-generated ${img.kind || "photo"} shown as real`, "Needs to know the photo was not generated or heavily edited.")
  }
  return g.done()
}

// ---------- gateReply ----------
/**
 * input: { stars, text, approval ("owner"|true|null), post_mode "auto"|"manual", spam_check_done, regulated_vertical, template_id, phone }
 * config: { health_reply_pool[], locale.phone_preposition, exact_nap.phone, owner_facts_allowlist, regulated_vertical }
 * ctx: { verdicts: { private_detail, public_argument, removal_deal, invented_claim } }
 */
export function gateReply(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_reply_post", ctx.verdicts), cfg = cfgOf(config), text = str(input.text ?? input.reply_text)
  const stars = Number(input.stars), low = Number.isFinite(stars) && stars <= 3
  const vertical = input.regulated_vertical ?? cfg.regulated_vertical
  // Negative auto-post: never without approval, and a spam or wrong-business check must be recorded.
  if (!Number.isFinite(stars)) g.need("ERR_LOCAL_NEGATIVE_AUTOPOST", "Needs the star rating.")
  else if (!low) g.skip("ERR_LOCAL_NEGATIVE_AUTOPOST")
  else if (input.post_mode === "auto" || input.approval === null || input.approval === false) g.fail("ERR_LOCAL_NEGATIVE_AUTOPOST", "a 1 to 3 star reply is set to post without a person approving it")
  else if (input.spam_check_done === false) g.fail("ERR_LOCAL_NEGATIVE_AUTOPOST", "no spam or wrong-business check is recorded")
  else if (input.spam_check_done === true && (input.post_mode === "manual" || known(input.approval))) { /* ok */ }
  else g.need("ERR_LOCAL_NEGATIVE_AUTOPOST", input.spam_check_done === undefined || input.spam_check_done === null ? "Needs whether a spam or wrong-business check was recorded." : "Needs to know whether a person approved it.")
  // Health: zero-detail pool, phone only
  if (vertical === "health") {
    const phone = digits(input.phone ?? cfg.exact_nap?.phone), prep = cfg.locale?.phone_preposition || "at"
    const pool = (cfg.health_reply_pool || []).map((p) => norm(String(p).replace("{phone_preposition}", prep)))
    const body = norm(text.replace(/\s+[A-Z][a-z]+\s*$/, "")), withSig = norm(text)
    const inPool = !!text && pool.some((p) => body === p || withSig === p || body.startsWith(p) || p.startsWith(body))
    const otherDigits = text.replace(new RegExp(RX.phone.source, "g"), "").match(/\d/), hasEmail = RX.email.test(text)
    const phoneOk = !phone || !RX.phone.test(text) || digits(text).includes(phone)
    const ok = (input.template_id || inPool) && !otherDigits && !hasEmail && phoneOk
    if (!text) g.need("ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY", "Needs the reply text.")
    else if (!ok) g.fail("ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY", input.template_id || inPool ? "the reply has an email, an extra number or the wrong phone number" : "the reply is not from the zero-detail pool (a thank-you and the phone number only)")
    // Private detail is covered by the pool rule on health businesses: a pool reply holds no detail by construction.
  } else if (!known(vertical)) g.need("ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY", "Needs the business vertical, to know if the health reply rule applies.")
  else g.skip("ERR_LOCAL_HEALTH_ZERO_DETAIL_REPLY")
  if (!text) {
    for (const c of ["ERR_LOCAL_REPLY_PUBLIC_ARGUMENT", "ERR_LOCAL_SUPPRESSION_OR_REMOVAL_DEAL"]) g.need(c, "Needs the reply text.")
    if (vertical !== "health") g.need("ERR_LOCAL_REPLY_REVEALS_PRIVATE_DETAIL", "Needs the reply text.")
  } else {
    if (vertical !== "health") g.verdict("ERR_LOCAL_REPLY_REVEALS_PRIVATE_DETAIL", "private_detail", g.v.private_detail !== false && RX.privateDetail.test(text), `names a detail or confirms the person is a customer ("${(text.match(RX.privateDetail) || [""])[0]}")`, "No date, amount, service or customer wording found, but a person must confirm nothing private is revealed.")
    g.verdict("ERR_LOCAL_REPLY_PUBLIC_ARGUMENT", "public_argument", g.v.public_argument !== false && RX.argument.test(text), `disputes or blames the reviewer ("${(text.match(RX.argument) || [""])[0]}")`, "No arguing words found, but a person must confirm the reply does not dispute or blame the reviewer.")
    const threat = RX.removalThreat.test(text), pay = RX.removalPay.test(text)
    g.verdict("ERR_LOCAL_SUPPRESSION_OR_REMOVAL_DEAL", "removal_deal", g.v.removal_deal !== false && (threat || pay), threat ? "threatens legal action over a review" : "offers payment or a gift tied to removing or changing a review", "No threat or removal offer found, but a person must confirm.")
    if (vertical !== "health") claimCheck(g, text, input.owner_facts_allowlist ?? cfg.owner_facts_allowlist)
  }
  return g.done()
}

// ---------- gateListingEdit ----------
/** input: { proposed_profile_name, signage_name, proposed_description }   config: { exact_nap.name } */
export function gateListingEdit(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_listing_edit", ctx.verdicts), cfg = cfgOf(config)
  const proposed = input.proposed_profile_name, sign = input.signage_name ?? cfg.exact_nap?.name
  if (!known(proposed)) g.skip("ERR_LOCAL_NAME_KEYWORD_STUFFED")
  else if (!str(sign)) g.need("ERR_LOCAL_NAME_KEYWORD_STUFFED", "Needs the business name exactly as on the sign.")
  else {
    const stop = new Set(["and", "the", "of", "a", "ltd", "inc", "llc"]), have = new Set(norm(sign).split(" "))
    const extra = norm(proposed).split(" ").filter((w) => w && !have.has(w) && !stop.has(w))
    if (extra.length) g.fail("ERR_LOCAL_NAME_KEYWORD_STUFFED", `words not on the sign: ${extra.join(", ")}`)
  }
  const d = input.proposed_description
  if (!known(d)) g.skip("ERR_LOCAL_DESC_PROMO_OR_LINK")
  else { const hits = [RX.link.test(d) && "a link", RX.promo.test(d) && "a price, offer or sale"].filter(Boolean); if (hits.length) g.fail("ERR_LOCAL_DESC_PROMO_OR_LINK", `the description has ${hits.join(" and ")}; use an Offer post`) }
  return g.done()
}

// ---------- gatePagePublish ----------
/**
 * input: { profile {name,address,phone}, website_footer|site {name,address,phone}, schema {...}, listings[], quote {id,text,consent_record}, quotes[],
 *   page {url,target_area}, service_areas[], address_shown_publicly }
 * config: { business_type, hidden_address, service_areas[], address_checks, consent_records.customer_quotes }
 */
export function gatePagePublish(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_page_publish", ctx.verdicts), cfg = cfgOf(config)
  const hidden = input.hidden_address ?? cfg.hidden_address, type = input.business_type ?? cfg.business_type
  const base = input.profile
  const others = [["site", input.website_footer ?? input.site], ["schema", input.schema], ...(input.listings || []).map((l, i) => [l.platform || `listing ${i + 1}`, l])].filter(([, v]) => v)
  const virtual = cfg.address_checks?.is_virtual_office === true || cfg.address_checks?.is_unstaffed_coworking === true
  if (virtual) g.fail("ERR_LOCAL_NAP_MISMATCH", "the address is a virtual office or an unstaffed co-working space, which Google does not allow")
  if (!base || !others.length) { if (!virtual) g.need("ERR_LOCAL_NAP_MISMATCH", "Needs the profile and the page or listing details to compare name, address and phone.") }
  else {
    const diffs = []
    for (const [where, o] of others) {
      if (known(o.name) && known(base.name) && norm(o.name) !== norm(base.name)) diffs.push(`name on ${where}`)
      if (known(o.phone) && known(base.phone) && digits(o.phone) !== digits(base.phone)) diffs.push(`phone on ${where}`)
      if (hidden === true) { if (str(o.address).trim()) diffs.push(`address shown on ${where} while the address is hidden`) }
      else if (known(o.address) && known(base.address) && norm(o.address) !== norm(base.address)) diffs.push(`address on ${where}`)
    }
    if (hidden === true && input.address_shown_publicly === true) diffs.push("address shown publicly while hidden")
    if (diffs.length) g.fail("ERR_LOCAL_NAP_MISMATCH", `differs: ${diffs.join(", ")}`)
    else if (!known(hidden) && !known(type)) g.need("ERR_LOCAL_NAP_MISMATCH", "Compared name and phone; needs the business type and whether the address is hidden to judge the address.")
  }
  const quotes = input.quotes || (input.quote ? [input.quote] : [])
  if (!quotes.length) g.skip("ERR_LOCAL_QUOTE_NO_CONSENT")
  else {
    const recs = cfg.consent_records?.customer_quotes
    for (const q of quotes) {
      const own = "consent_record" in q
      const rec = known(q.consent_record) ? q.consent_record : (recs || []).find((r) => r.quote_id === q.id)
      if (!own && !Array.isArray(recs)) g.need("ERR_LOCAL_QUOTE_NO_CONSENT", "Needs the consent records for customer quotes.")
      else if (!known(rec) || rec.withdrawn === true) g.fail("ERR_LOCAL_QUOTE_NO_CONSENT", `quote ${q.id ?? ""} ${rec?.withdrawn ? "has withdrawn consent" : "has no consent record"}`.replace("  ", " "))
    }
  }
  const area = input.page?.target_area ?? input.target_area, areas = input.service_areas ?? cfg.service_areas
  if (!known(area)) g.skip("ERR_LOCAL_AREA_PAGE_NO_SERVICE")
  else if (!Array.isArray(areas) || !areas.length) g.need("ERR_LOCAL_AREA_PAGE_NO_SERVICE", "Needs the list of areas the business really serves.")
  else if (!areas.some((a) => norm(a) === norm(area))) g.fail("ERR_LOCAL_AREA_PAGE_NO_SERVICE", `"${area}" is not in the service areas (${areas.join(", ")})`)
  return g.done()
}

// ---------- gatePrPitch ----------
/**
 * input: { pitch_text, pitch { target, offer, ask, disclosure_line }, partners_named[], partner_uses[] ("logo"|"face"|"quote"|"name"), consent_records_partner_mentions[] }
 * config: { owner_facts_allowlist, consent_records.partner_mentions }   ctx: { verdicts: { paid_mention_undisclosed, invented_claim } }
 */
export function gatePrPitch(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_pr_pitch", ctx.verdicts), cfg = cfgOf(config), p = input.pitch, text = str(input.pitch_text ?? p?.text)
  // A gift or payment for a mention needs a disclosure line.
  const code = "ERR_LOCAL_UNDISCLOSED_PAID_MENTION"
  if (g.v.paid_mention_undisclosed === true) g.fail(code, "flagged by a reviewer")
  else if (g.v.paid_mention_undisclosed === false) { /* cleared by a person */ }
  else if (!p && !text) g.need(code, "Needs what the pitch offers in return.")
  else {
    const offer = str(p?.offer), gift = (!!offer.trim() && RX.paidGift.test(offer)) || text.split(/(?<=[.!?])\s+|\n+/).some((x) => RX.paidGift.test(x) && /\b(?:mention|feature|write about|write up|review|post about)\b/i.test(x))
    const disclosed = !!str(p?.disclosure_line).trim() || (p?.disclosure_line !== null && /\b(?:disclos\w+|gifted|sponsored|paid|in exchange|complimentary)\b/i.test(text))
    if (gift && !disclosed) g.fail(code, `offers "${offer || "a gift or payment"}" for a mention with no disclosure line`)
    else if (!gift && p && "offer" in p && !offer.trim()) { /* nothing offered */ }
    else if (gift && disclosed) { /* disclosed */ }
    else g.need(code, "No gift or payment found, but a person must confirm nothing is offered without a disclosure line.")
  }
  // A partner name, logo, face or quote needs a consent record.
  const named = input.partners_named ?? [...text.matchAll(RX.partnerSpeech)].map((m) => m[1].trim())
  const uses = input.partner_uses ?? [...text.matchAll(RX.partnerUse)].map((m) => m[1].toLowerCase())
  if (!text && !named.length) g.need("ERR_LOCAL_PARTNER_NO_CONSENT", "Needs the pitch text or the partners it names.")
  else if (!named.length && !uses.length) g.skip("ERR_LOCAL_PARTNER_NO_CONSENT")
  else {
    const recs = input.consent_records_partner_mentions ?? cfg.consent_records?.partner_mentions
    if (!Array.isArray(recs)) g.need("ERR_LOCAL_PARTNER_NO_CONSENT", "Needs the partner consent records.")
    else {
      const need = ["name", ...uses.filter((u) => u !== "name")]
      for (const n of named.length ? named : ["a partner"]) {
        const rec = recs.find((r) => (named.length ? norm(r.partner) === norm(n) : true))
        const covers = String(rec?.covers ?? "").split(/[|,]/).map((s) => s.trim())
        const missing = rec ? need.filter((u) => !covers.includes(u)) : need
        if (missing.length) g.fail("ERR_LOCAL_PARTNER_NO_CONSENT", `${n}: no consent record covering ${missing.join(", ")}`)
      }
    }
  }
  claimCheck(g, text, input.owner_facts_allowlist ?? cfg.owner_facts_allowlist)
  return g.done()
}

// ---------- gateSync ----------
/** input: { oldest_record_fetched_on, now, cache_max_days, combined_with_other_data }   config: gbp_api.cache_max_days */
export function gateSync(input = {}, config = {}, ctx = {}) {
  const g = run("blocks_sync", ctx.verdicts), cfg = cfgOf(config)
  const max = Math.min(input.cache_max_days ?? cfg.gbp_api?.cache_max_days ?? THRESHOLDS.api_cache_max_days, THRESHOLDS.api_cache_max_days)
  const now = toMs(input.now ?? ctx.now ?? new Date()), then = toMs(input.oldest_record_fetched_on ?? input.gbp_cache?.oldest_record_fetched_on)
  const agg = input.combined_with_other_data === true || cfg.gbp_api?.aggregation_allowed === true
  if (agg) g.fail("ERR_LOCAL_API_CACHE_30D", "stored Google data is combined or aggregated with other data")
  if (then === null) { if (!agg) g.need("ERR_LOCAL_API_CACHE_30D", "Needs the date the oldest stored Google record was fetched.") }
  else { const age = Math.floor((now - then) / DAY); if (age > max) g.fail("ERR_LOCAL_API_CACHE_30D", `the oldest stored Google record is ${age} days old (most ${max})`) }
  return g.done()
}

// ---------- monitor (the warning codes) ----------
/**
 * input: { now, reviews[{id,stars,posted_at,owner_reply}] (or one review), last_profile_post, profile_fields, booking_link, http_status, has_full_utm_set,
 *   listings[], rating_reviews[{stars,posted_at}] or the stats { prior_average, window_average, new_reviews_in_window, drop_exceeds_two_standard_errors, low_star_in_window } }
 */
export function monitor(input = {}, config = {}, ctx = {}) {
  const g = run("warning", ctx.verdicts), T = THRESHOLDS, now = toMs(input.now ?? ctx.now ?? new Date())
  // Unanswered reviews, two tiers: 1 to 3 star past 48 hours, 4 to 5 star at 7 days.
  const list = Array.isArray(input.reviews) ? input.reviews : input.review ? [input.review] : null
  if (!list) g.need("ERR_LOCAL_REVIEW_UNANSWERED_7D", "Needs the reviews and whether each has a reply.")
  else for (const r of list) {
    if (r.owner_reply || r.reply) continue
    const ageDays = (now - toMs(r.posted_at ?? r.at)) / DAY, id = r.id ? `${r.id} ` : ""
    if (r.stars <= 3 && ageDays * 24 > T.negative_reply_hours) g.fail("ERR_LOCAL_REVIEW_UNANSWERED_7D", `${r.stars} star review ${id}waited ${Math.floor(ageDays * 24)} hours (target ${T.negative_reply_hours})`)
    else if (r.stars >= 4 && ageDays >= T.positive_reply_days) g.fail("ERR_LOCAL_REVIEW_UNANSWERED_7D", `${r.stars} star review ${id}waited ${Math.floor(ageDays)} days (warn at ${T.positive_reply_days})`)
  }
  // Stale profile
  const lp = input.last_profile_post
  if (lp === undefined) g.need("ERR_LOCAL_PROFILE_STALE_30D", "Needs the date of the last profile post.")
  else if (lp === null) g.fail("ERR_LOCAL_PROFILE_STALE_30D", "no profile post on record")
  else { const age = Math.floor((now - toMs(lp)) / DAY); if (age > T.stale_profile_post_days) g.fail("ERR_LOCAL_PROFILE_STALE_30D", `last profile post was ${age} days ago`) }
  // Rating drop, sample-size aware
  const R = T.rating_drop
  let w = null
  if (Array.isArray(input.rating_reviews)) {
    const cut = now - R.window_days * DAY, win = input.rating_reviews.filter((x) => toMs(x.posted_at) >= cut), pri = input.rating_reviews.filter((x) => toMs(x.posted_at) < cut)
    const mean = (a) => a.reduce((s, x) => s + x.stars, 0) / a.length, vr = (a) => (a.length > 1 ? a.reduce((s, x) => s + (x.stars - mean(a)) ** 2, 0) / (a.length - 1) : 0)
    const low = win.filter((x) => x.stars <= R.thin_low_star_max).length
    if (win.length && pri.length) { const se = Math.sqrt(vr(win) / win.length + vr(pri) / pri.length), drop = mean(pri) - mean(win); w = { n: win.length, prior: mean(pri), cur: mean(win), exceeds: se > 0 ? drop > R.standard_errors * se : drop > 0, low } }
    else w = { n: win.length, prior: null, cur: null, exceeds: false, low }
  } else if (known(input.new_reviews_in_window)) w = { n: input.new_reviews_in_window, prior: input.prior_average, cur: input.window_average, exceeds: input.drop_exceeds_two_standard_errors === true, low: input.low_star_in_window }
  if (!w) g.need("ERR_LOCAL_RATING_DROP", "Needs the reviews of the last 30 days and the ones before.")
  else if (w.n >= R.min_new_reviews) {
    if (!known(w.prior) || !known(w.cur)) g.need("ERR_LOCAL_RATING_DROP", "Needs the earlier average to compare.")
    else if (w.prior - w.cur >= R.min_drop - 1e-9 && w.exceeds) g.fail("ERR_LOCAL_RATING_DROP", `average fell from ${w.prior.toFixed(1)} to ${w.cur.toFixed(1)} across ${w.n} new reviews`)
  } else if (known(w.low)) { if (w.low >= R.thin_low_star_count) g.fail("ERR_LOCAL_RATING_DROP", `${w.low} reviews of 1 to 2 stars in ${R.window_days} days (only ${w.n} new reviews, so the average is not judged)`) }
  else g.need("ERR_LOCAL_RATING_DROP", `Only ${w.n} new reviews, so the average is not judged; needs the count of 1 to 2 star reviews in the window.`)
  // Profile completeness
  const f = input.profile_fields
  if (!f) g.need("ERR_LOCAL_PROFILE_INCOMPLETE", "Needs the profile fields.")
  else { const miss = [["primary_category", "category"], ["hours", "hours"], ["description", "description"], ["logo", "logo"], ["cover", "cover photo"]].filter(([k]) => !str(f[k]).trim()).map(([, n]) => n); if (miss.length) g.fail("ERR_LOCAL_PROFILE_INCOMPLETE", `missing ${miss.join(", ")}`) }
  // Booking link: opens, and carries the four tracking tags
  const link = input.booking_link
  if (!link) g.need("ERR_LOCAL_BOOKING_LINK_BROKEN", "Needs the booking or call link.")
  else {
    const probs = []
    if (known(input.http_status) && !(input.http_status >= 200 && input.http_status < 400)) probs.push(`returns ${input.http_status}`)
    const full = input.has_full_utm_set ?? ["utm_source", "utm_medium", "utm_campaign", "utm_content"].every((k) => new RegExp(`[?&]${k}=`).test(link))
    if (!full) probs.push("missing utm_source, utm_medium, utm_campaign or utm_content")
    if (probs.length) g.fail("ERR_LOCAL_BOOKING_LINK_BROKEN", probs.join("; "))
    else if (!known(input.http_status)) g.need("ERR_LOCAL_BOOKING_LINK_BROKEN", "The tracking tags are present; needs a live check that the link opens the right page.")
  }
  // Duplicate listings
  if (!Array.isArray(input.listings)) g.need("ERR_LOCAL_DUPLICATE_LISTING", "Needs the listings on each platform.")
  else {
    const by = {}; for (const l of input.listings) (by[l.platform] ||= []).push(l)
    const dup = Object.entries(by).find(([, ls]) => ls.some((a, i) => ls.slice(i + 1).some((b) => (a.phone && digits(a.phone) === digits(b.phone)) || norm(a.name) === norm(b.name))))
    g.verdict("ERR_LOCAL_DUPLICATE_LISTING", "duplicate", !!dup, `two listings on ${dup?.[0]} share a phone number or near-identical name`, "No duplicates found by phone or name, but a person must confirm.")
  }
  return g.done()
}

/** "call us at" for en-CA and en-US, "call us on" for en-GB, en-AU and en-NZ. */
export const phonePreposition = (locale) => (/^en-(GB|AU|NZ)$/i.test(String(locale || "")) ? "on" : "at")
