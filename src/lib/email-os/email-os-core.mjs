// EMAIL-OS v1.0 core: the 22 ERR_EMAIL_* checks (playbook/email-os.md, Part II section 5).
// PURE: no imports, no network, no files, no clock unless `ctx.now` is missing. Runs in Node and in Next.js.
// ONE source: growth-ops/email/core/. Copies in other repos are made by growth-ops/email/sync-core.sh; never edit a copy.
//
// gateEmail(email, config, ctx) -> { pass, results: [{ code, pass, detail[] }], warnings: [{ code, text }] }
//   email   one RENDERED email for one recipient (no unfilled tags)
//   config  the brand's email_config (playbook/brand-config/email/<brand>.json)
//   ctx     { now, siblings: [{ slug, terms: [] }], linkStatus: { url: number }, livePages: { url: text }, skip: [codes], previousSends: [ISO] }
// Anything that cannot be checked (a link never fetched, say) is reported in `unchecked`, never as a pass.

export const VERSION = "1.0.0"

export const EMAIL_TYPES = {
  COLD_OUTREACH: { words: [45, 90], maxLinks: 1, subject: 50, unsub: true, disclosure: "offer" },
  TRIAL_CONVERSION: { words: [80, 150], maxLinks: 2, subject: 50, unsub: true, disclosure: "always" },
  PROMO_CAMPAIGN: { words: [75, 140], maxLinks: 2, subject: 60, unsub: true, disclosure: "always" },
  BREAKUP_DIAGNOSTIC: { words: [40, 80], maxLinks: 0, subject: 50, unsub: true, disclosure: "always" },
  ONBOARDING_ACTIVATION: { words: [70, 130], maxLinks: 1, subject: 60, unsub: true, disclosure: "offer" },
  ABANDON_RECOVERY: { words: [50, 100], maxLinks: 1, subject: 60, unsub: true, disclosure: "always" },
  NEWSLETTER_EDUCATIONAL: { words: [250, 600], maxLinks: 8, subject: 60, unsub: true, disclosure: "offer" },
  REENGAGEMENT_SUNSET: { words: [40, 85], maxLinks: 1, subject: 60, unsub: true, disclosure: "none" },
  TRANSACTIONAL: { words: [30, 80], maxLinks: 4, subject: 55, unsub: false, disclosure: "none" },
}

export const CODES = {
  ERR_EMAIL_CONFIG_UNAPPROVED: "Brand not approved for email, no reply-to, or a no-reply address",
  ERR_EMAIL_SITE_CLAIM_DRIFT: "A price, percentage, count or \"unlimited\" that is not an approved, live claim",
  ERR_EMAIL_APPROVAL_FLOW_MISMATCH: "Says how approval works in different words than the product",
  ERR_EMAIL_OFFER_SCOPE_UNDERSOLD: "Prices the plan next to a small preview without saying what the plan includes",
  ERR_EMAIL_UNVERIFIED_GUARANTEE: "Mentions a guarantee that is not verified or has no link to its terms",
  ERR_EMAIL_RULE0_ENVELOPE: "From, subject and preview do not say who it is, what it is about and why to open",
  ERR_EMAIL_PREVIEW_ECHO: "The preview repeats the subject",
  ERR_EMAIL_BAIT_CTA: "The button promises a look or something free but opens a paid checkout",
  ERR_EMAIL_DECEPTIVE_HEADER: "Fake Re:/Fwd:, capitals, stacked punctuation, fake urgency or the wrong season",
  ERR_EMAIL_PRONOUN_DRIFT: "Mixes \"I\" and \"we\" against the brand's stance",
  ERR_EMAIL_BANNED_PHRASE: "Banned phrase, filler, spam trigger, em dash or an unanchored subject",
  ERR_EMAIL_BURST_CADENCE: "Emails to the same person are too close together",
  ERR_EMAIL_EMPTY_MERGE_TAG: "A blank or unfilled merge tag",
  ERR_EMAIL_EXPIRED_DEADLINE: "The deadline has passed, or cannot be verified",
  ERR_EMAIL_MISSING_TIMEZONE: "A deadline without a time zone",
  ERR_EMAIL_HOLIDAY_BLACKOUT: "Lands on a holiday, a weekend or outside sending hours",
  ERR_EMAIL_NO_CONSENT_LOG: "No logged, unexpired consent for this contact",
  ERR_EMAIL_MISSING_DISCLOSURE: "Address, unsubscribe, one-click headers, renewal line or disclosure missing",
  ERR_EMAIL_HTML_CLIP_RISK: "HTML over 102 KB, or no plain-text version",
  ERR_EMAIL_SHORTENER_OR_DEAD_LINK: "Short, dead, mismatched or untagged link",
  ERR_EMAIL_RENDER_ACCESSIBILITY: "Text too small, low contrast, small button, missing alt text or image-only",
  ERR_EMAIL_BRAND_BLEED: "Another brand's name, domain, colour or disclosure",
}
export const ALL_CODES = Object.keys(CODES)

/* ---------- small helpers ---------- */
const arr = (x) => (Array.isArray(x) ? x : [])
const str = (x) => (x == null ? "" : String(x))
const uniq = (a) => [...new Set(a)]
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
/** Lowercase, one kind of quote, dash and space. */
export const norm = (s) => str(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase()
const has = (hay, needle) => !!norm(needle) && norm(hay).includes(norm(needle))
const hasWord = (hay, w) => new RegExp(`(^|[^a-z0-9])${reEsc(norm(w))}(?![a-z0-9])`, "i").test(norm(hay))
const words = (s) => str(s).split(/\s+/).filter((w) => /[a-z0-9]/i.test(w))
const byteLength = (s) => new TextEncoder().encode(s).length
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase() } catch { return null } }
const decode = (s) => s.replace(/&nbsp;|&#160;/g, " ").replace(/&rarr;/g, "→").replace(/&ldquo;|&rdquo;|&quot;/g, '"').replace(/&rsquo;|&lsquo;|&#39;|&apos;/g, "'").replace(/&middot;/g, "·").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#847;|&zwnj;|&#8204;/g, "").replace(/&amp;/g, "&")
export const htmlToText = (h) => decode(str(h).replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()

/** Local calendar parts in an IANA time zone. */
export function localParts(date, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map((x) => [x.type, x.value]))
  const day = `${p.year}-${p.month}-${p.day}`
  return { date: day, year: +p.year, month: +p.month, dom: +p.day, minutes: (+p.hour % 24) * 60 + +p.minute, dow: new Date(`${day}T12:00:00Z`).getUTCDay() }
}
/** The holidays the rulebook always blocks: Dec 24, 25, 26, Jan 1 and US Thanksgiving. */
export function isStandardHoliday(day) {
  const md = day.slice(5)
  if (["12-24", "12-25", "12-26", "01-01"].includes(md)) return true
  const d = new Date(`${day}T12:00:00Z`)
  return d.getUTCMonth() === 10 && d.getUTCDay() === 4 && d.getUTCDate() >= 22 && d.getUTCDate() <= 28
}

/* ---------- claims ---------- */
const RANGE = "(?:\\s?(?:to|-|\\u2013|\\u2014)\\s?\\$?\\d[\\d,]*(?:\\.\\d+)?)?"
/** Every checkable claim: money, percentages, big counts, "12,500+", "unlimited". */
export function claimTokens(text) {
  let t = str(text).replace(/https?:\/\/\S+/g, " ")
  const out = []
  const take = (re, f) => { t = t.replace(re, (m) => { out.push(f ? f(m) : m); return " " }) }
  take(new RegExp(`\\$\\s?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:[kmb]|million|billion)\\b)?${RANGE}\\+?`, "gi"))
  take(new RegExp(`\\b\\d+(?:\\.\\d+)?${RANGE}\\s?(?:%|percent\\b)`, "gi"))
  take(/\b\d[\d,]*\+/g)
  take(/\bunlimited\b/gi)
  // Plain counts of 100 and up, unless they are a year, a time or part of a longer code.
  take(/(?<![\w.:#/-])\d[\d,]*(?![\w:/-]|\.\d)/g, (m) => m)
  return uniq(out.map(canon)).filter((x) => !/^\d+$/.test(x) || (+x >= 100 && !(+x >= 1990 && +x <= 2099)))
}
export const canon = (s) => norm(s).replace(/,/g, "").replace(/\s?percent/, "%").replace(/\s+to\s+/g, "-").replace(/\s*-\s*/g, "-").replace(/\$\s+/g, "$").replace(/\s+/g, "").replace(/(\$\d+)\.00\b/, "$1")

const pageCache = new Map()
const pageTokens = (page) => { if (!pageCache.has(page)) { if (pageCache.size > 50) pageCache.clear(); pageCache.set(page, new Set(claimTokens(page))) } return pageCache.get(page) }

/* ---------- a small HTML walk (inline styles only, which is what email uses) ---------- */
const NAMED = { white: "#ffffff", black: "#000000", red: "#ff0000", gray: "#808080", grey: "#808080", navy: "#000080", blue: "#0000ff" }
export function parseColor(c) {
  let s = str(c).trim().toLowerCase().replace(/\s*!important/, "")
  if (NAMED[s]) s = NAMED[s]
  let m = /^#([0-9a-f]{3})$/.exec(s); if (m) return [...m[1]].map((x) => parseInt(x + x, 16))
  m = /^#([0-9a-f]{6})/.exec(s); if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16))
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?/.exec(s); if (m && (m[4] === undefined || +m[4] > 0.9)) return [+m[1], +m[2], +m[3]]
  return null
}
const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] }
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const styleOf = (tag) => { const m = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag); const o = {}; for (const d of (m ? decode(m[1] ?? m[2]) : "").split(";")) { const i = d.indexOf(":"); if (i > 0) o[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim() } return o }
const attr = (tag, n) => { const m = new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag); return m ? decode(m[1] ?? m[2] ?? m[3]) : null }
const px = (v, base) => { const m = /^([\d.]+)\s*(px|em|rem|pt|%)?/.exec(str(v).trim()); if (!m) return null; const n = +m[1]; return m[2] === "em" ? n * base : m[2] === "rem" ? n * 16 : m[2] === "pt" ? n * 1.333 : m[2] === "%" ? (n / 100) * base : n }
const VOID = new Set(["br", "img", "hr", "input", "meta", "link", "col", "wbr", "area", "base", "source"])

/** Text runs with their real size, colour and background; links with their style; images. */
export function walkHtml(html) {
  const src = str(html).replace(/<!--[\s\S]*?-->/g, "").replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, "")
  const stack = [{ tag: "root", size: 16, color: [0, 0, 0], bg: [255, 255, 255], hidden: false, lh: null }]
  const runs = [], links = [], images = []
  let link = null
  for (const m of src.matchAll(/<(\/)?([a-z][a-z0-9]*)\b([^>]*)>|([^<]+)/gi)) {
    const top = stack[stack.length - 1]
    if (m[4] !== undefined) {
      const text = decode(m[4]).replace(/\s+/g, " ")
      if (link) link.text += text
      if (text.trim() && !top.hidden) runs.push({ text: text.trim(), size: top.size, color: top.color, bg: top.bg, inLink: !!link })
      continue
    }
    const tag = m[2].toLowerCase()
    if (m[1]) {
      const at = stack.map((s) => s.tag).lastIndexOf(tag)
      if (at > 0) stack.length = at
      if (tag === "a" && link) { link.text = link.text.replace(/\s+/g, " ").trim(); links.push(link); link = null }
      continue
    }
    const full = m[0], st = styleOf(full)
    const size = st["font-size"] ? px(st["font-size"], top.size) ?? top.size : top.size
    const bgRaw = st["background-color"] || (/#[0-9a-f]{3,6}|rgb/i.exec(st["background"] || "") ? /#[0-9a-f]{3,6}|rgba?\([^)]*\)/i.exec(st["background"])[0] : st["background"]) || attr(full, "bgcolor")
    const node = {
      tag, size, color: parseColor(st["color"]) ?? (tag === "a" && !st["color"] ? [0, 0, 238] : top.color), bg: parseColor(bgRaw) ?? top.bg,
      hidden: top.hidden || /none/i.test(st["display"] || "") || /hidden/i.test(st["visibility"] || "") || (st["max-height"] && px(st["max-height"], 16) === 0) || size === 0 || st["opacity"] === "0",
      lh: st["line-height"] ?? top.lh,
    }
    if (tag === "img") images.push({ tag: full, alt: attr(full, "alt"), width: attr(full, "width"), height: attr(full, "height"), hidden: node.hidden || attr(full, "width") === "1" })
    if (tag === "a") {
      // Button = its own background and some padding. The padding may sit on the link or on its cell.
      const pad = (st["padding"] || "").split(/\s+/).map((v) => px(v, size) ?? 0)
      const pt = px(st["padding-top"], size) ?? pad[0] ?? 0, pb = px(st["padding-bottom"], size) ?? pad[2] ?? pad[0] ?? 0
      const lhv = st["line-height"] ?? top.lh
      const line = lhv ? (/^[\d.]+$/.test(lhv) ? +lhv * size : px(lhv, size) ?? size * 1.2) : size * 1.2
      const button = !!parseColor(bgRaw) && (pt + pb > 0 || !!st["height"])
      link = { href: attr(full, "href") ?? "", text: "", button, height: Math.max(px(st["height"], size) ?? 0, px(st["min-height"], size) ?? 0, pt + pb + line) }
    }
    if (!VOID.has(tag) && !/\/>$/.test(full)) stack.push(node)
  }
  return { runs, links, images }
}

/* ---------- word lists ---------- */
const STOP = new Set("a an and are as at be but by can did do does for from had has have how i if in into is it its me my no not of off on or our out so than that the their them then there these they this to up us was we were what when where which who why will with you your".split(" "))
const stem = (w) => w.replace(/'s$/, "").replace(/(ing|ed|es|s)$/, "")
const content = (s) => uniq(norm(s).split(/[^a-z0-9$%.']+/).map((w) => w.replace(/^[.']+|[.']+$/g, "")).filter((w) => w.length > 1 && !STOP.has(w)).map(stem))

export const BANNED = [
  // Tier 2 and email spam stems
  "act now", "act immediately", "limited time only", "10x overnight", "explode your", "click here", "100% free", "risk-free", "risk free", "make money fast", "earn $$$", "no credit check", "wire transfer", "urgent response needed", "exclusive secret", "you're a winner", "final warning", "open now",
  // Tier 3 empty corporate and AI filler
  "elevate", "seamless", "seamlessly", "revolutionize", "revolutionary", "game-changer", "game changer", "game-changing", "next-level", "next level", "unlock", "unleash", "delve", "tapestry", "tailored", "holistic", "robust", "cutting-edge", "cutting edge", "empower", "in today's fast-paced world", "thrilled to announce", "excited to announce",
  // Tier 4 and robotic filler
  "stop scrolling", "read that again", "let's unpack", "here's the truth nobody tells you", "let's be real", "won't pretend", "wont pretend",
  // Throat clearing
  "hope this email finds you well", "hope you're well", "i'm reaching out because", "just checking in", "just wanted to check in", "touching base", "circling back",
]
const TRACKING_CREEP = /\b(noticed|saw|see) (that )?you('ve| have)? (opened|clicked|viewed|visited|read|spent)\b/i
const NOT_JUST = /\b(it's|this is|we're|that's)? ?not just [^.?!]{2,40}[.,;:-]+ ?(it's|it is|we're|but)\b/i
const GENERIC = new Set("quick question questions update updates note news offer deal hello hi hey thing things idea thought thoughts important information info message special reminder last chance today now new big great free something everything ready".split(" ").map(stem))
const SHORTENERS = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|rebrand\.ly|cutt\.ly|shorturl\.at|tiny\.cc|rb\.gy|lnkd\.in)$/i
const CONSENT_OK = /^(express|express_written|double_opt_in|implied_inquiry|implied_transaction|existing_business_relationship|soft_opt_in|legitimate_interest_b2b|conspicuous_publication)$/
const EXPIRES = /^implied_/ // CASL implied consent always runs out (6 months for an inquiry, 2 years after a purchase)
const TZ_RE = "(?:E[SD]?T|C[SD]?T|M[SD]?T|P[SD]?T|AK[SD]T|HST|GMT|BST|CET|CEST|GST|AEST|AEDT|UTC|Eastern|Central|Mountain|Pacific|Gulf Standard Time)(?:[+-]\\d{1,2})?"
const TIME = "\\b\\d{1,2}(?::\\d{2})?\\s?[ap]\\.?m\\b\\.?"
const DEADLINE_PHRASE = /\b(until|till|ends?|expires?|expiring|deadline|closes?|last day|before|by)\b[^.!?\n]{0,30}?\b(tonight|midnight|today|tomorrow|(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b|(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? \d{1,2}|\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\d{1,2}(:\d{2})? ?[ap]m)/i
const SEASONS = [
  [/\b(black friday|cyber monday)\b/i, (m, d) => (m === 11 && d >= 15) || (m === 12 && d <= 5), "Black Friday or Cyber Monday"],
  [/\b(year[- ]end|end of (the )?year)\b/i, (m) => m >= 11, "year-end"],
  [/\bnew year('s)?\b/i, (m, d) => (m === 12 && d >= 20) || (m === 1 && d <= 20), "New Year"],
  [/\b(christmas|holiday (sale|offer|deal|special))\b/i, (m) => m === 11 || m === 12, "Christmas or holiday"],
  [/\bvalentine/i, (m, d) => (m === 1 && d >= 15) || (m === 2 && d <= 14), "Valentine's"],
  [/\b(mother's day)\b/i, (m) => m === 4 || m === 5, "Mother's Day"],
  [/\b(back[- ]to[- ]school)\b/i, (m) => m >= 7 && m <= 9, "back to school"],
  [/\bhalloween\b/i, (m) => m === 10, "Halloween"],
]
const PROMO_TYPES = new Set(["TRIAL_CONVERSION", "PROMO_CAMPAIGN", "ABANDON_RECOVERY", "BREAKUP_DIAGNOSTIC"])
const CHECKOUT_URL = /(checkout|select-plan|\/subscribe\b|\/buy\b|\/pay\b|\/upgrade\b|buy\.stripe\.com|billing)/i
const PAY_VERB = /\b(start|buy|upgrade|subscribe|checkout|check out|pay|order|complete|finish|continue|return|renew|join|claim .*\$)\b|[$€£]\s?\d|\b(per|a) month\b/i
const BROWSE_VERB = /\b(see|view|browse|look|preview|explore|read|open|show|free|unlock|get)\b/i

/* ---------- the gate ---------- */
export function gateEmail(email, config, ctx = {}) {
  const e = email || {}, c = config || {}
  const now = ctx.now ? new Date(ctx.now) : new Date()
  const type = EMAIL_TYPES[e.email_type]
  const tx = e.email_type === "TRANSACTIONAL"
  const st = c.status || {}, snd = c.sender || {}, comp = c.compliance_and_footer || {}, sch = c.scheduling || {}
  const offers = arr(c.offers_and_guarantees), claims = arr(c.approved_claims), groups = arr(c.claim_groups)
  const tz = sch.primary_timezone || "UTC"
  const at = e.scheduled_at ? new Date(e.scheduled_at) : now
  const subject = str(e.subject).trim(), preview = str(e.preview).trim(), body = str(e.body_text)
  const html = str(e.html), text = str(e.text)
  const cta = e.cta || null, ps = str(e.ps)
  const footer = str(e.footer_text)
  const copy = [subject, preview, body, ps, cta?.label ?? ""].join("\n") // what we wrote, without the footer
  const everything = [copy, footer, text, htmlToText(html)].join("\n")
  const dom = html ? walkHtml(html) : { runs: [], links: [], images: [] }
  const urls = uniq([cta?.url, ...arr(e.links), ...dom.links.map((l) => l.href), ...(text.match(/https?:\/\/[^\s<>")]+/g) ?? []).map((u) => u.replace(/[.,;:]+$/, ""))].filter((u) => u && !/^(mailto|tel|sms):|^#/.test(u)))
  const isUtility = (u) => /unsubscribe|unsub\b|\/u\/?($|\?)|preferences|privacy|\/terms|refund|guarantee|\{\{|\*\|/i.test(u) || u === e.unsubscribe_url || offers.some((o) => o.guarantee_url && u.split(/[?#]/)[0] === o.guarantee_url.split(/[?#]/)[0]) || u === comp.privacy_policy_url
  const fails = Object.fromEntries(ALL_CODES.map((k) => [k, []])), warnings = [], unchecked = []
  const fail = (code, detail) => { if (!fails[code].includes(detail)) fails[code].push(detail) }
  const warn = (code, t) => warnings.push({ code, text: t })

  // 1. Brand approved, monitored reply-to, never no-reply
  if (!type) fail("ERR_EMAIL_CONFIG_UNAPPROVED", `Unknown email_type "${str(e.email_type)}"`)
  if (st.email_approved !== true) fail("ERR_EMAIL_CONFIG_UNAPPROVED", "email_approved is not true for this brand")
  const reply = str(e.reply_to || snd.reply_to_email), from = str(e.from?.email)
  if (!/@.+\./.test(reply)) fail("ERR_EMAIL_CONFIG_UNAPPROVED", "No monitored reply-to address")
  if (!/@.+\./.test(from)) fail("ERR_EMAIL_CONFIG_UNAPPROVED", "No from address")
  if (!tx) for (const a of [from, reply]) if (/^(no|do)[-_.]?(not)?[-_.]?reply/i.test(a)) fail("ERR_EMAIL_CONFIG_UNAPPROVED", `${a} blocks replies`)

  // 2. Claims must be approved, undisputed and (when the page text is supplied) still on the live page
  const approved = new Map() // figure -> the live pages it was taken from
  const learn = (t, url) => { for (const k of claimTokens(t)) { if (!approved.has(k)) approved.set(k, new Set()); if (url) approved.get(k).add(url) } }
  for (const o of offers) {
    const src = "source_url" in o ? o.source_url : st.live_pricing_url
    for (const f of ["intro_price", "regular_price", "included_scope_summary"]) learn(o[f], src)
    learn(o.guarantee_text, o.guarantee_url)
    for (const x of arr(o.allowed_claims)) learn(x, src)
  }
  for (const k of claims) learn(typeof k === "string" ? k : k.text, k.source_url)
  const mergeValues = Object.values(e.merge || {}).map(str).join(" \n ")
  const own = new Set([...claimTokens(mergeValues), ...claimTokens(comp.physical_mailing_address)])
  const used = claimTokens([copy, footer].join("\n"))
  const disputed = groups.filter((g) => !g.approved)
  for (const t of used) {
    const g = groups.find((x) => arr(x.variants).map(canon).includes(t))
    if (g && !g.approved) { fail("ERR_EMAIL_SITE_CLAIM_DRIFT", `"${t}": the live site says ${arr(g.variants).join(" and ")} for ${g.id}. Pick one first`); continue }
    if (g && canon(g.approved) !== t) { fail("ERR_EMAIL_SITE_CLAIM_DRIFT", `"${t}" but the approved figure for ${g.id} is ${g.approved}`); continue }
    if (g || own.has(t)) continue
    if (!approved.has(t)) { fail("ERR_EMAIL_SITE_CLAIM_DRIFT", `"${t}" is not an approved claim for this brand`); continue }
    const from = [...approved.get(t)], read = from.filter((u) => ctx.livePages?.[u] !== undefined)
    if (read.length && !read.some((u) => pageTokens(ctx.livePages[u]).has(t))) fail("ERR_EMAIL_SITE_CLAIM_DRIFT", `"${t}" is no longer on ${read.join(" or ")}`)
    else if (!read.length) unchecked.push({ code: "ERR_EMAIL_SITE_CLAIM_DRIFT", text: from.length ? `"${t}" not compared with ${from.join(" or ")} in this run` : `"${t}" is approved in the brand file but has no live page to compare with` })
  }

  // 3. Approval wording = the product's own wording
  const phrases = uniq(offers.map((o) => o.approval_flow_exact_phrase).filter(Boolean))
  if (phrases.length) for (const s of body.split(/(?<=[.!?])\s+|\n+/)) if (/\b(you|and) approve\b|\bapproved? (each|every|the|them)\b/i.test(s) && !phrases.some((p) => has(s, p))) fail("ERR_EMAIL_APPROVAL_FLOW_MISMATCH", `"${s.trim().slice(0, 110)}" should say "${phrases[0]}"`)

  // 4. A plan price next to a small preview must say what the plan includes
  if (e.email_type === "TRIAL_CONVERSION") for (const o of offers) {
    if (!o.intro_price || !o.included_scope_summary || !has(copy, o.intro_price)) continue
    const count = /\b(\d{1,2}|[a-z]+) (saved |matched |free |new )?(matches|investors|previews?|results|leads|posts|samples?)\b/i.exec([subject, preview, body].join("\n"))
    const need = claimTokens(o.included_scope_summary)[0]
    if (count && /^\d/.test(count[1]) && need && !claimTokens(body).includes(need)) fail("ERR_EMAIL_OFFER_SCOPE_UNDERSOLD", `Shows ${o.intro_price} beside "${count[0]}" but never says "${o.included_scope_summary}"`)
  }

  // 5. Guarantees: verified and linked
  if (/\bguarante(e|ed|es)\b|\bmoney[- ]back\b|\bfull refund\b|\brefund(ed)?\b|\bmonth is (free|on us)\b|\bfree month\b/i.test([subject, preview, body, ps].join("\n"))) {
    const g = offers.find((o) => o.guarantee_text)
    if (!g || g.guarantee_terms_verified !== true) fail("ERR_EMAIL_UNVERIFIED_GUARANTEE", "The guarantee terms are not marked verified for this brand")
    if (!g?.guarantee_url || !urls.some((u) => u.split(/[?#]/)[0].replace(/\/$/, "") === g.guarantee_url.split(/[?#]/)[0].replace(/\/$/, ""))) fail("ERR_EMAIL_UNVERIFIED_GUARANTEE", "No link to the guarantee terms")
  }

  // 6. Envelope
  const fromName = str(e.from?.name).trim(), okNames = arr(snd.allowed_from_names)
  const cats = [...arr(c.category_terms), ...Object.entries(e.merge || {}).filter(([k, v]) => /company|business/i.test(k) && str(v).length > 1).map(([, v]) => v)]
  if (!fromName) fail("ERR_EMAIL_RULE0_ENVELOPE", "No from name")
  else if (okNames.length && !okNames.some((n) => norm(n) === norm(fromName))) fail("ERR_EMAIL_RULE0_ENVELOPE", `"${fromName}" is not an approved sender (${okNames.join(", ")})`)
  if (!subject) fail("ERR_EMAIL_RULE0_ENVELOPE", "No subject")
  if (!preview) fail("ERR_EMAIL_RULE0_ENVELOPE", "No preview text, so the inbox shows whatever comes first")
  if (subject && cats.length && !cats.some((t) => hasWord(`${subject} ${preview}`, t)) && !hasWord(`${subject} ${preview}`, snd.from_name_brand || "\u0000")) fail("ERR_EMAIL_RULE0_ENVELOPE", "Subject and preview never name the brand or what this is about")
  if (type && subject.length > type.subject) fail("ERR_EMAIL_RULE0_ENVELOPE", `Subject is ${subject.length} characters; the ceiling is ${type.subject}`)
  if (preview.length > 130) warn("WARN_PREVIEW_LENGTH", `Preview is ${preview.length} characters; past 130 is never shown`)

  // 7. Echo
  const mergeWords = new Set(content(mergeValues))
  const echo = content(subject).filter((w) => content(preview).includes(w) && !mergeWords.has(w))
  if (echo.length >= 2) fail("ERR_EMAIL_PREVIEW_ECHO", `Subject and preview share: ${echo.join(", ")}`)

  // 8. Honest buttons
  const ctas = [cta, ...dom.links.filter((l) => l.button).map((l) => ({ label: l.text, url: l.href }))].filter((x) => x && x.label)
  for (const b of ctas) { const paid = b.destination === "checkout" || (!b.destination && (CHECKOUT_URL.test(b.url || "") || (cta?.destination === "checkout" && b.url === cta.url))); if (paid && (!PAY_VERB.test(b.label) || (BROWSE_VERB.test(b.label) && !PAY_VERB.test(b.label)))) fail("ERR_EMAIL_BAIT_CTA", `"${b.label}" opens a paid checkout`) }

  // 9. Honest headers
  if (/^\s*(re|fwd?|aw)\s*:/i.test(subject) && e.is_reply !== true) fail("ERR_EMAIL_DECEPTIVE_HEADER", `"${subject.split(":")[0]}:" on an email that is not a reply`)
  const capsOk = new Set([...arr(c.caps_allowed), snd.from_name_brand].filter(Boolean).flatMap((x) => str(x).split(/\s+/)))
  const caps = (subject.match(/\b[A-Z][A-Z']{2,}\b/g) ?? []).filter((w) => !capsOk.has(w) && !mergeValues.includes(w) && w.length > 4 || w === "FREE" || w === "NOW")
  if (caps.length) fail("ERR_EMAIL_DECEPTIVE_HEADER", `Shouting in the subject: ${caps.join(" ")}`)
  if (/!{2,}|\?{2,}|\${2,}|\?!|!\?/.test(subject + preview)) fail("ERR_EMAIL_DECEPTIVE_HEADER", "Stacked punctuation")
  const urgent = /\b(urgent|final warning|act (now|immediately)|open now|last chance ever|don't miss out)\b/i.exec(norm(`${subject} ${preview} ${body}`))
  if (urgent) fail("ERR_EMAIL_DECEPTIVE_HEADER", `Fake urgency: "${urgent[0]}"`)
  if (sch.seasonal_label_guard !== false) { const p = localParts(at, tz); for (const [re, ok, label] of SEASONS) if (re.test(copy) && !ok(p.month, p.dom)) fail("ERR_EMAIL_DECEPTIVE_HEADER", `Says ${label} but is due on ${p.date}`) }

  // 10. Pronouns. Quoted speech is left alone. A founder may sign or invite a reply as "I".
  const plain = body.replace(/"[^"]*"|\u201c[^\u201d]*\u201d/g, " ")
  const I = /\b(I|I'm|I'll|I've|I'd|me|my|mine)\b/, WE = /\b([Ww]e|[Ww]e're|[Ww]e'll|[Ww]e've|[Oo]ur|[Oo]urs|us)\b/
  const q = (s) => s.replace(/[\u2018\u2019]/g, "'")
  const usesI = I.test(q(plain)), usesWe = WE.test(q(plain))
  if (snd.pronoun_stance === "I" && usesWe) fail("ERR_EMAIL_PRONOUN_DRIFT", `Stance is "I" but the body says "${WE.exec(q(plain))[0]}"`)
  if (snd.pronoun_stance === "we" && usesI) fail("ERR_EMAIL_PRONOUN_DRIFT", `Stance is "we" but the body says "${I.exec(q(plain))[0]}"`)
  if (snd.pronoun_stance === "we_with_founder_signoff" && usesI && usesWe) fail("ERR_EMAIL_PRONOUN_DRIFT", `Mixes "${I.exec(q(plain))[0]}" and "${WE.exec(q(plain))[0]}" in one body`)

  // 11. Banned phrases, em dashes, floating subjects
  for (const b of [...BANNED, ...arr(c.banned_phrases)]) if (hasWord(copy, b)) fail("ERR_EMAIL_BANNED_PHRASE", `"${b}"`)
  if (TRACKING_CREEP.test(norm(copy))) fail("ERR_EMAIL_BANNED_PHRASE", "Mentions tracking the reader did not know about")
  if (NOT_JUST.test(norm(copy))) fail("ERR_EMAIL_BANNED_PHRASE", "\"Not just X, it's Y\"")
  if (/\u2014|\s\u2013\s/.test(copy)) fail("ERR_EMAIL_BANNED_PHRASE", "A dash used as punctuation (house rule: none)")
  if (subject && content(subject).length && content(subject).every((w) => GENERIC.has(w))) fail("ERR_EMAIL_BANNED_PHRASE", `Subject "${subject}" names nothing`)

  // 12. Cadence: against the other emails of this sequence and what this person already got
  if (!tx) {
    const gap = e.email_type === "COLD_OUTREACH" ? Math.max(72, sch.min_hours_between_cold ?? 72) : e.email_type === "ABANDON_RECOVERY" ? 20 : sch.min_hours_between_promos ?? 36
    for (const o of [...arr(e.sequence_times), ...arr(ctx.previousSends)]) {
      const h = Math.abs(at.getTime() - new Date(o).getTime()) / 3600e3
      if (h < gap && !(e.real_expiring_event === true && h >= 6)) fail("ERR_EMAIL_BURST_CADENCE", `${Math.round(h * 10) / 10} hours from another email to the same person; the minimum is ${gap}`)
    }
  }

  // 13. Merge tags. Every place a tag can hide.
  const tagText = [subject, preview, body, ps, cta?.label ?? "", footer, text].join("\n")
  const allowTags = arr(e.platform_tags)
  const left = (tagText.match(/\{\{?[^{}\n]{1,40}\}?\}|\*\|[A-Z_:]+\|\*|\[(first ?name|company|name|investor|firm|insert[^\]]*)\]|%[A-Z_]{3,}%/gi) ?? []).filter((t) => !allowTags.includes(t))
  if (left.length) fail("ERR_EMAIL_EMPTY_MERGE_TAG", `Unfilled: ${uniq(left).join(" ")}`)
  if (/\b(undefined|null|NaN|\[object Object\])\b/.test(tagText)) fail("ERR_EMAIL_EMPTY_MERGE_TAG", "A blank value printed as code")
  const blank = /\b(hi|hello|hey|dear)\s+,|\b(by|at|to|for|with|from)\s+[.,;:!?](?!\d)|\b(by|led by)\s+at\b|(^|\s)'s\b|,\s*,/im.exec([subject, preview, body, ps].join("\n"))
  if (blank) fail("ERR_EMAIL_EMPTY_MERGE_TAG", `Looks like a blank tag: "${blank[0].trim()}"`)
  if (/[^\s.!?] {2,}\S/.test([subject, preview, body].join("\n"))) fail("ERR_EMAIL_EMPTY_MERGE_TAG", "Double space where a tag may be blank")
  const needTags = arr(e.required_merge || (c.merge_tags?.required_per_flow || {})[e.flow])
  for (const k of needTags) if (!str((e.merge || {})[k]).trim()) fail("ERR_EMAIL_EMPTY_MERGE_TAG", `Required ${k} is missing for this row`)

  // 14 and 15. Deadlines
  const said = [subject, preview, body, ps].join("\n")
  const phrase = DEADLINE_PHRASE.exec(said)
  if (e.deadline_iso) {
    const d = new Date(e.deadline_iso)
    if (isNaN(d)) fail("ERR_EMAIL_EXPIRED_DEADLINE", "deadline_iso is not a date")
    else {
      if (d <= at || d <= now) fail("ERR_EMAIL_EXPIRED_DEADLINE", `The deadline ${d.toISOString()} is not after the send time`)
      const p = localParts(d, tz)
      if (phrase && !new RegExp(`\\b${p.dom}(st|nd|rd|th)?\\b`).test(said)) fail("ERR_EMAIL_EXPIRED_DEADLINE", `The copy shows a different date than the real deadline (${p.date})`)
    }
  } else if (phrase && !tx && e.deadline_is_past !== true) fail("ERR_EMAIL_EXPIRED_DEADLINE", `"${phrase[0]}" has no deadline_iso to check it against`)
  if (e.cohort === "EXISTING_COHORT_OVERRIDE" && e.deadline_iso && !e.cohort_override_confirmed && !offers.some((o) => o.cohort_override_deadline_iso && +new Date(o.cohort_override_deadline_iso) === +new Date(e.deadline_iso))) fail("ERR_EMAIL_EXPIRED_DEADLINE", "Older signups need their own reopened deadline; none is set")
  const times = said.match(new RegExp(TIME, "gi")) ?? [], zoned = said.match(new RegExp(`${TIME}\\s*\\(?${TZ_RE}`, "gi")) ?? []
  if (times.length > zoned.length) fail("ERR_EMAIL_MISSING_TIMEZONE", `"${times[0]}" has no time zone`)
  if ((phrase || e.deadline_iso) && !tx && e.deadline_is_past !== true && !new RegExp(`${TIME}\\s*\\(?${TZ_RE}`, "i").test(`${body}\n${ps}`)) fail("ERR_EMAIL_MISSING_TIMEZONE", "The body never gives the deadline's time and time zone")
  if (/\b(ends?|expires?|until|by|before) (tonight|midnight)\b/i.test(said)) fail("ERR_EMAIL_MISSING_TIMEZONE", "\"Tonight\" means a different hour to each reader")

  // 16. When it lands. Transactional mail and the first email a sign-up triggers go any time.
  if (!tx && e.live_trigger !== true) {
    const p = localParts(at, tz)
    if (isStandardHoliday(p.date) || arr(sch.holiday_blackout_dates).includes(p.date)) fail("ERR_EMAIL_HOLIDAY_BLACKOUT", `${p.date} is a holiday`)
    if (sch.business_days_only_followups !== false && (p.dow === 0 || p.dow === 6)) fail("ERR_EMAIL_HOLIDAY_BLACKOUT", `${p.date} is a weekend`)
    const [a, b] = arr(sch.send_window_local).length === 2 ? sch.send_window_local.map((t) => { const [h, m] = t.split(":"); return +h * 60 + +m }) : [540, 1020]
    if (p.minutes < a || p.minutes > b) fail("ERR_EMAIL_HOLIDAY_BLACKOUT", `${String(Math.floor(p.minutes / 60)).padStart(2, "0")}:${String(p.minutes % 60).padStart(2, "0")} ${tz} is outside sending hours`)
  }

  // 17. Consent
  if (!tx && /^(casl_strict|gdpr_explicit)$/.test(comp.consent_required_mode || "casl_strict") && e.platform_holds_consent !== true) {
    const k = e.consent || {}
    if (!CONSENT_OK.test(str(k.basis)) || !k.timestamp || isNaN(new Date(k.timestamp))) fail("ERR_EMAIL_NO_CONSENT_LOG", "No logged consent (basis and date) for this contact")
    else if (EXPIRES.test(k.basis) && !k.expiry) fail("ERR_EMAIL_NO_CONSENT_LOG", "Implied consent has no expiry date")
    else if (k.expiry && new Date(k.expiry) <= at) fail("ERR_EMAIL_NO_CONSENT_LOG", `Consent ran out on ${str(k.expiry).slice(0, 10)}`)
    if (comp.consent_required_mode === "gdpr_explicit" && k.basis && !/^(express|express_written|double_opt_in|soft_opt_in)$/.test(k.basis)) fail("ERR_EMAIL_NO_CONSENT_LOG", "This brand needs explicit consent")
  }

  // 18. Footer and headers
  if (type?.unsub) {
    const both = [["plain text", text], ["HTML", html && htmlToText(html)]].filter(([, v]) => v)
    if (!comp.physical_mailing_address) fail("ERR_EMAIL_MISSING_DISCLOSURE", "No mailing address set for this brand")
    else for (const [n, v] of both) if (!has(v, comp.physical_mailing_address)) fail("ERR_EMAIL_MISSING_DISCLOSURE", `Mailing address missing from the ${n}`)
    if (e.platform_adds_unsubscribe !== true) {
      for (const [n, v] of both) if (!/unsubscribe|opt[- ]?out/i.test(v)) fail("ERR_EMAIL_MISSING_DISCLOSURE", `No visible unsubscribe in the ${n}`)
      const h = Object.fromEntries(Object.entries(e.headers || {}).map(([k, v]) => [k.toLowerCase(), str(v)]))
      if (!/<https:\/\//.test(h["list-unsubscribe"] || "")) fail("ERR_EMAIL_MISSING_DISCLOSURE", "No List-Unsubscribe header")
      if (!/List-Unsubscribe=One-Click/i.test(h["list-unsubscribe-post"] || "")) fail("ERR_EMAIL_MISSING_DISCLOSURE", "No one-click unsubscribe header")
    }
    const intro = offers.find((o) => o.intro_price && has(copy, o.intro_price))
    const line = intro?.auto_renewal_line || comp.auto_renewal_line
    if (intro && !line) fail("ERR_EMAIL_MISSING_DISCLOSURE", "A discounted price but no renewal line is set")
    else if (intro) for (const [n, v] of both) if (!has(v, line)) fail("ERR_EMAIL_MISSING_DISCLOSURE", `Renewal line missing from the ${n}`)
    const need = type.disclosure === "always" || (type.disclosure === "offer" && (intro || e.has_offer || (e.email_type === "COLD_OUTREACH" && comp.promo_disclosure_text)))
    if (need && comp.promo_disclosure_text) for (const [n, v] of both) if (!has(v, comp.promo_disclosure_text)) fail("ERR_EMAIL_MISSING_DISCLOSURE", `"${comp.promo_disclosure_text}" missing from the ${n}`)
    const past = arr(c.past_result_terms).some((t) => has(copy, t))
    if (past && comp.past_results_disclosure_text && !has(everything, comp.past_results_disclosure_text)) fail("ERR_EMAIL_MISSING_DISCLOSURE", "Quotes past results without the past-results line")
  }

  // 19. Size and plain text
  if (html && byteLength(html) > 102 * 1024) fail("ERR_EMAIL_HTML_CLIP_RISK", `HTML is ${Math.round(byteLength(html) / 1024)} KB; Gmail cuts at 102`)
  else if (html && byteLength(html) > 75 * 1024) warn("WARN_HTML_SIZE", `HTML is ${Math.round(byteLength(html) / 1024)} KB; aim for 75`)
  if (!text.trim()) fail("ERR_EMAIL_HTML_CLIP_RISK", "No plain-text version")

  // 20. Links
  for (const u of urls) {
    if (allowTags.some((t) => u.includes(t))) continue
    const h = hostOf(u)
    if (!h) { fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `Not a full address: ${u.slice(0, 70)}`); continue }
    if (SHORTENERS.test(h)) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `${h} is a link shortener`)
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `${h} is a bare IP address`)
    if (/^http:/i.test(u)) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `${h} is not https`)
    if (!isUtility(u) && !tx && snd.utm_required !== false && !/(?:[?&]|%26|%3F)utm_source(?:=|%3D)/i.test(u)) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `No UTM tag: ${u.split("?")[0]}`)
    const code = ctx.linkStatus?.[u]
    if (code === undefined) unchecked.push({ code: "ERR_EMAIL_SHORTENER_OR_DEAD_LINK", text: isUtility(u) && /unsub/i.test(u) ? "Unsubscribe link never opened by the checker, on purpose" : `Not opened in this run: ${u.split("?")[0]}` })
    else if (code !== 200) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `${u.split("?")[0]} answered ${code || "nothing"}`)
  }
  for (const l of dom.links) { const shown = /^(https?:\/\/)?(www\.)?([a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,})(\/\S*)?$/i.exec(l.text.trim()); const real = hostOf(l.href); if (shown && real && real !== shown[3].toLowerCase() && !real.endsWith(`.${shown[3].toLowerCase()}`) && real !== snd.tracking_domain) fail("ERR_EMAIL_SHORTENER_OR_DEAD_LINK", `Shows ${shown[3]} but opens ${real}`) }

  // 21. Reading it on a phone (static check of inline styles; not a real inbox screenshot)
  if (html) {
    const footAt = dom.runs.findIndex((r) => /unsubscribe|you're (getting|receiving) this|you are receiving this/i.test(q(r.text)))
    dom.runs.forEach((r, i) => {
      const legal = (footAt >= 0 && i >= footAt) || has(footer, r.text) || arr([comp.promo_disclosure_text, comp.auto_renewal_line, comp.physical_mailing_address]).some((x) => x && has(r.text, x))
      const min = legal ? 12 : 14
      if (r.text.length > 1 && r.size < min) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", `${r.size}px ${legal ? "footer" : "body"} text ("${r.text.slice(0, 40)}"); minimum ${min}`)
      const ratio = contrast(r.color, r.bg)
      if (r.text.length > 1 && ratio < 4.5) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", `Contrast ${ratio.toFixed(1)} on "${r.text.slice(0, 40)}"; minimum 4.5`)
    })
    for (const l of dom.links) if (l.button && l.height < 43.5) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", `Button "${l.text}" is about ${Math.round(l.height)}px tall; minimum 44`)
    for (const im of dom.images) if (!im.hidden && !str(im.alt).trim()) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", "An image has no alt text")
    const visible = dom.runs.map((r) => r.text).join(" ")
    if (dom.images.some((i) => !i.hidden) && words(visible).length < 20) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", "Mostly an image: too little real text")
    const dark = darkRules(html)
    for (const d of dark) if (d.ratio < 4.5) fail("ERR_EMAIL_RENDER_ACCESSIBILITY", `Dark mode contrast ${d.ratio.toFixed(1)} for ${d.selector}`)
    if (!/color-scheme/i.test(html)) warn("WARN_DARK_MODE", "No color-scheme set, so each inbox app recolours it its own way")
  }

  // 22. Other brands
  for (const s of arr(ctx.siblings)) for (const t of arr(s.terms)) if (t && (/^#/.test(t) ? norm(html).includes(norm(t)) : hasWord(everything, t) || urls.some((u) => /\./.test(t) && (hostOf(u) || "").endsWith(norm(t)))) && !arr(c.sister_terms_allowed).some((a) => norm(a) === norm(t)) && !has(mergeValues, t)) fail("ERR_EMAIL_BRAND_BLEED", `"${t}" belongs to ${s.slug}`)

  // Advice that never blocks: the length table and layout limits
  if (type) {
    const n = words([body, ps].join(" ")).length
    if (n < type.words[0] || n > type.words[1]) warn("WARN_WORD_COUNT", `Body is ${n} words; the range for this type is ${type.words.join(" to ")}`)
    const dest = uniq(urls.filter((u) => !isUtility(u)).map((u) => u.split("#")[0]))
    if (dest.length > type.maxLinks) warn("WARN_LINKS", `${dest.length} links; the limit for this type is ${type.maxLinks}`)
    if (e.email_type === "BREAKUP_DIAGNOSTIC" && cta) warn("WARN_LINKS", "A breakup email asks for a reply, not a click")
  }
  for (const p of body.split(/\n{2,}/)) if (words(p).length > 45) warn("WARN_PARAGRAPH", `A ${words(p).length}-word paragraph runs past three phone lines: "${p.slice(0, 50)}…"`)

  const skip = new Set(arr(ctx.skip))
  const results = ALL_CODES.map((code) => ({ code, pass: fails[code].length === 0, detail: fails[code], ...(skip.has(code) ? { skipped: true } : {}) }))
  const seen = new Set(), un = unchecked.filter((u) => !seen.has(u.code + u.text) && seen.add(u.code + u.text))
  return { version: VERSION, pass: results.every((r) => r.pass || r.skipped), passed: results.filter((r) => r.pass && !r.skipped).length, total: ALL_CODES.length - skip.size, results, warnings, unchecked: un, disputed: disputed.map((g) => g.id) }
}

/** Colour pairs a dark-mode media query sets itself. */
export function darkRules(html) {
  const out = []
  for (const m of str(html).matchAll(/@media[^{]*prefers-color-scheme\s*:\s*dark[^{]*\{((?:[^{}]*\{[^{}]*\})*)/gi))
    for (const r of m[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const s = Object.fromEntries(r[2].split(";").map((d) => { const i = d.indexOf(":"); return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()] }))
      const fg = parseColor(s["color"]), bg = parseColor(s["background-color"] || s["background"])
      if (fg && bg) out.push({ selector: r[1].trim(), ratio: contrast(fg, bg) })
    }
  return out
}

/** Required fields of a brand's email_config. Empty list = complete. */
export function schemaProblems(c) {
  const out = [], need = (ok, t) => { if (!ok) out.push(t) }
  const g = (p) => p.split(".").reduce((o, k) => (o == null ? o : o[k]), c || {})
  need(g("schema_version") === "1.0", "schema_version must be \"1.0\"")
  for (const k of ["status.email_approved", "auth_and_deliverability.spf_verified", "auth_and_deliverability.dkim_aligned", "auth_and_deliverability.rfc8058_one_click_enabled"]) need(typeof g(k) === "boolean", `${k} must be true or false`)
  for (const k of ["sender.from_name_brand", "sender.from_email_marketing", "sender.reply_to_email", "compliance_and_footer.physical_mailing_address", "compliance_and_footer.privacy_policy_url", "scheduling.primary_timezone"]) need(str(g(k)).trim(), `${k} is empty`)
  need(["I", "we", "we_with_founder_signoff"].includes(g("sender.pronoun_stance")), "sender.pronoun_stance must be I, we or we_with_founder_signoff")
  need(["casl_strict", "can_spam", "gdpr_explicit"].includes(g("compliance_and_footer.consent_required_mode")), "compliance_and_footer.consent_required_mode is not set")
  need(["none", "quarantine", "reject"].includes(g("auth_and_deliverability.dmarc_policy")), "auth_and_deliverability.dmarc_policy is not set")
  need(!/^(no|do)[-_.]?(not)?[-_.]?reply/i.test(str(g("sender.reply_to_email"))), "reply_to_email is a no-reply address")
  try { new Intl.DateTimeFormat("en", { timeZone: g("scheduling.primary_timezone") || "UTC" }) } catch { out.push("scheduling.primary_timezone is not a real time zone") }
  need(arr(g("category_terms")).length, "category_terms is empty")
  for (const o of arr(g("offers_and_guarantees"))) { need(o.id, "an offer has no id"); if (o.intro_price) need(o.auto_renewal_line || g("compliance_and_footer.auto_renewal_line"), `offer ${o.id}: a discount needs auto_renewal_line`); if (o.guarantee_text) need(o.guarantee_url, `offer ${o.id}: guarantee has no url`) }
  for (const x of arr(g("claim_groups"))) if (!x.approved) out.push(`claim "${x.id}" is unresolved: ${arr(x.variants).join(" vs ")}`)
  return out
}
