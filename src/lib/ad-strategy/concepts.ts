import { verticalAdBox } from "@/lib/image-formats"
// The systematic concept set (research/paid-ads-creators + docs/marketing-tree/05 §1.3), per-placement
// sizes and safe zones, platform-banned words and the pre-launch policy + landing-page match checks.
// Pure. Concepts are BRIEFS: the copy itself is written from the owner's real facts
// (lib/ad-strategy/generate.ts) and never invents a number, price, review or guarantee.
export const CONCEPTS = [
  { key: "pain", name: "Pain", brief: "Name the problem in the customer's own words, then the way out.", needs: [] as string[], hook: "confession" },
  { key: "outcome", name: "Outcome", brief: "Lead with what the customer gets or gets back (time, customers, calm).", needs: [], hook: "bold_claim" },
  { key: "proof", name: "Proof", brief: "One real result or review the owner provided, quoted as given.", needs: ["a real review, result or number from the owner"], hook: "bold_claim" },
  { key: "comparison", name: "Comparison", brief: "Us versus the usual alternative, using only facts the owner confirmed.", needs: ["the alternative and a confirmed fact about each"], hook: "price_anchor" },
  { key: "demo", name: "Demo", brief: "Show the work or product in use, inside a native frame.", needs: ["real footage or a screenshot"], hook: "curiosity" },
  { key: "story", name: "Story", brief: "A short true story about a customer or the business, one beat per line.", needs: ["a true story from the owner"], hook: "curiosity" },
  { key: "founder", name: "Founder", brief: "The owner to camera, plain and direct. Real people only, with consent.", needs: ["the owner on camera"], hook: "confession" },
  { key: "customer_voice", name: "Customer voice", brief: "The customer's words, as written or said, with their permission.", needs: ["a customer quote with permission"], hook: "bold_claim" },
  { key: "price", name: "Price", brief: "The real price or a real saving against a known alternative.", needs: ["a real price"], hook: "price_anchor" },
] as const
export type ConceptKey = (typeof CONCEPTS)[number]["key"]

/**
 * 3 to 5 concepts for one ad set: always the ones that need no extra material from the owner first,
 * then add the ones whose inputs the owner has (`have` = the `needs` strings satisfied).
 */
export function pickConcepts(have: string[], n = 4): (typeof CONCEPTS)[number][] {
  const count = Math.min(5, Math.max(3, n))
  const ok = CONCEPTS.filter((c) => c.needs.every((x) => have.includes(x)))
  const free = ok.filter((c) => c.needs.length === 0)
  const extra = ok.filter((c) => c.needs.length > 0)
  return [...free, ...extra].slice(0, count)
}

/** Several hooks per concept (a hook is the variable under test; the body stays the same). */
export function hookVariants(concept: ConceptKey, n = 3): string[] {
  const c = CONCEPTS.find((x) => x.key === concept)
  const rest = ["bold_claim", "confession", "curiosity", "warning", "price_anchor", "contrarian"].filter((h) => h !== c?.hook)
  return [c?.hook ?? "bold_claim", ...rest].slice(0, Math.max(1, n))
}

// ── Formats and sizes ─────────────────────────────────────────────────────
export type Placement = { key: string; platform: "meta" | "linkedin" | "google"; ratio: string; px: string; safe: string; note?: string }
const VAD = verticalAdBox()
export const PLACEMENT_SIZES: Placement[] = [
  { key: "meta_reels_stories", platform: "meta", ratio: "9:16", px: "1080x1920", safe: `Keep text inside x ${VAD.x0}-${VAD.x1}, y ${VAD.y0}-${VAD.y1} (top 14%, bottom 35%, sides 6%: the UI covers the rest)`, note: "Captions on, sound optional" },
  { key: "meta_feed", platform: "meta", ratio: "4:5", px: "1080x1350", safe: "Keep text inside the 96px margin" },
  { key: "meta_square", platform: "meta", ratio: "1:1", px: "1080x1080", safe: "Keep text inside the 96px margin" },
  { key: "meta_carousel", platform: "meta", ratio: "1:1", px: "1080x1080", safe: "2 to 10 cards; first card carries the hook" },
  { key: "linkedin_single", platform: "linkedin", ratio: "1.91:1", px: "1200x627", safe: "Plain image, one stat, role named in the first line of the intro" },
  { key: "linkedin_square", platform: "linkedin", ratio: "1:1", px: "1080x1080", safe: "Mobile feed shows it larger than 1.91:1" },
  { key: "linkedin_document", platform: "linkedin", ratio: "4:5 pages", px: "1080x1350", safe: "PDF up to 300 pages; first page is the hook, last page the CTA" },
  { key: "google_rda_landscape", platform: "google", ratio: "1.91:1", px: "1200x628", safe: "No text laid over the image; Google adds the headline itself and may crop the edges" },
  { key: "google_rda_square", platform: "google", ratio: "1:1", px: "1200x1200", safe: "Logo kept separate" },
]
export const placementFor = (platform: Placement["platform"]) => PLACEMENT_SIZES.filter((p) => p.platform === platform)

// ── Words each platform rejects or flags (checked before build, owner-visible) ──
export const PLATFORM_BANNED: { re: RegExp; why: string; platforms: ("meta" | "google" | "linkedin")[] }[] = [
  // Says or asks something private about the reader. Naming the service ("Debt counselling in Ottawa") is fine.
  { re: /\b(you are|you[’']re|are you|do you have|do you suffer from) (fat|overweight|obese|obesity|depress(ed|ion)|anxiety|diabet(ic|es)|addict(ed|ion)|alcoholi(c|sm)|cancer|infertil(e|ity)|disabled|a disability|pregnant|divorced|unemployed|bankrupt|broke|in debt|bad credit|gay|muslim|christian|jewish)\b|\b(suffering from|struggling with|living with) (obesity|depression|anxiety|diabetes|addiction|alcoholism|cancer|infertility|debt|bad credit)\s*\?|\bare you (over|under) \d{2}\s*\?/i, why: "Names a personal attribute (Meta personal attributes rule)", platforms: ["meta"] },
  { re: /\bbefore (and|&) after\b/i, why: "Before-and-after claims are restricted for health and weight ads", platforms: ["meta", "google"] },
  { re: /\b(guaranteed|100% guarantee|risk[- ]free|miracle|cure[sd]?)\b/i, why: "Absolute or medical claims are disapproved", platforms: ["meta", "google", "linkedin"] },
  { re: /\b(click here|click now|act now)\b/i, why: "Generic click bait is flagged (Google editorial policy)", platforms: ["google"] },
  { re: /!{2,}|\b[A-Z]{12,}\b/, why: "Repeated punctuation or all caps is disapproved", platforms: ["google", "meta"] },
  { re: /\b(#1|number one|best in (the )?(world|city|town))\b/i, why: "Superlatives need third-party proof", platforms: ["meta", "google", "linkedin"] },
]
export function policyIssues(text: string, platform: "meta" | "google" | "linkedin", ctx: { trademarks?: string[] } = {}): string[] {
  const out = PLATFORM_BANNED.filter((b) => b.platforms.includes(platform) && b.re.test(text)).map((b) => b.why)
  for (const t of ctx.trademarks ?? []) if (t && new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) out.push(`Uses the brand name “${t}”. Competitor trademarks in ad text can be disapproved.`)
  return out
}

// ── Landing page match ─────────────────────────────────────────────────────
const STOP = new Set("the a an and or of to for in on at with your you our we is are be it this that from by as how what".split(" "))
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))

/** Pull h1, title and visible-ish text out of raw HTML (no DOM needed). */
export function pageFacts(html: string) {
  const text = (re: RegExp) => (re.exec(html)?.[1] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
  const h1 = text(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const title = text(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const body = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
  return { h1, title, body, hasForm: /<form[\s>]/i.test(html), ctaCount: (html.match(/<(a|button)[^>]*(class="[^"]*(btn|button|cta)[^"]*")/gi) ?? []).length, navLinks: (html.match(/<nav[\s\S]*?<\/nav>/i)?.[0].match(/<a\s/gi) ?? []).length, formFields: (html.match(/<(input|select|textarea)\b(?![^>]*type="(hidden|submit)")/gi) ?? []).length, hasViewport: /<meta[^>]+name="viewport"/i.test(html) }
}

export type MatchResult = { score: number; ok: boolean; issues: string[] }
/**
 * Message match: does the landing page repeat the ad's promise? Score = share of the ad headline's
 * and offer's key words found in the page's h1/title/first 1,500 characters. Under 0.5 blocks launch.
 */
export function landingMatch(ad: { headline: string; offer?: string }, html: string): MatchResult {
  const f = pageFacts(html)
  const head = words(`${f.h1} ${f.title} ${f.body.slice(0, 1500)}`)
  const issues: string[] = []
  const share = (s: string) => { const w = [...words(s)]; return w.length ? w.filter((x) => head.has(x)).length / w.length : 1 }
  const hs = share(ad.headline)
  const os = ad.offer ? share(ad.offer) : 1
  const score = Math.round(((hs * 2 + os) / 3) * 100) / 100
  if (hs < 0.5) issues.push("The page’s headline doesn’t repeat the ad’s promise.")
  if (ad.offer && os < 0.5) issues.push("The offer in the ad isn’t on the page.")
  if (!f.hasViewport) issues.push("The page has no mobile viewport setting.")
  if (f.formFields > 6) issues.push(`The form has ${f.formFields} fields; 3 to 5 converts better.`)
  if (f.navLinks > 6) issues.push("The page has a long menu that lets people leave. Use a short header on ad pages.")
  return { score, ok: hs >= 0.5 && os >= 0.5, issues }
}

// ── Concepts in the ad writer (generate.ts) ───────────────────────────────
/**
 * What material the owner's facts really contain, as the `needs` strings pickConcepts reads.
 * Conservative: a price needs a $ amount, proof/customer voice need an explicit review, testimonial
 * or quote; footage, stories and the owner on camera are never assumed (the owner adds them).
 */
export function haveFromFacts(facts: string): string[] {
  const have: string[] = []
  if (/\$\s?\d/.test(facts)) have.push("a real price")
  if (/\b(review|testimonial|rated|stars?)\b/i.test(facts)) have.push("a real review, result or number from the owner")
  if (/\b(testimonial|customer (said|wrote)|quote)\b/i.test(facts)) have.push("a customer quote with permission")
  return have
}

/** The concepts one plan is written to, each with its hook types (first = the concept's own, then two more to test). */
export function conceptBrief(facts: string, n = 4): { key: ConceptKey; name: string; brief: string; hooks: string[] }[] {
  return pickConcepts(haveFromFacts(facts), n).map((c) => ({ key: c.key, name: c.name, brief: c.brief, hooks: hookVariants(c.key, 3) }))
}

export const conceptPromptText = (b: ReturnType<typeof conceptBrief>) =>
  b.map((c, i) => `${i + 1}. ${c.name} [${c.key}]: ${c.brief} Test these hook types over the same body: ${c.hooks.join(", ")}.`).join("\n")

/** Lines the platforms would reject (policyIssues), so they never reach the owner's plan. */
export const metaLinePolicyOk = (...texts: string[]) => texts.every((t) => !policyIssues(t, "meta").length)
export const googleLinePolicyOk = (...texts: string[]) => texts.every((t) => !policyIssues(t, "google").length)
export const linkedinLinePolicyOk = (...texts: string[]) => texts.every((t) => !policyIssues(t, "linkedin").length)
