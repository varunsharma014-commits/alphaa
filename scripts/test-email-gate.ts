// The email rules (lib/email-rules.ts) + the digest builder + a static audit that every send path
// goes through the gate. Pure: no database, nothing is sent.
//   npx tsx scripts/test-email-gate.ts
import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import {
  ANY_GAP_MS, briefingBrandBlock, briefingSubject, capDecision, didLine, gateDecision, groupByInbox, inboxKey, isReviewerAddress, isTestBrand,
  isTransactional, orderSections, planPerson, previewLine, standingLine, weekState, weeklyEmailDefault, type BrandWeek, type BriefingBrand, type EmailKind,
} from "../src/lib/email-rules"
import { digestIntro, digestProps, type Built } from "../src/lib/agent/briefing-digest"

let passed = 0
function test(name: string, fn: () => void) {
  try {
    fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (e) {
    console.error(`FAIL  ${name}`)
    throw e
  }
}

const H = 3_600_000
const NOW = Date.parse("2026-11-30T13:00:00Z")
const brand = (o: Partial<BriefingBrand> & { id: string; email: string; name: string }): BriefingBrand => ({ url: null, paid: false, comped: false, reviewer: false, extra: false, ...o })
const week = (brandName: string, done: number, needsOk: number, everChecked = true): BrandWeek => ({ brandId: brandName, brand: brandName, done, needsOk, everChecked })

// ── Who is the recipient ─────────────────────────────────────────────────────
test("inboxKey: an owner's extra brands and +tags are one inbox", () => {
  assert.equal(inboxKey("Varun.Sharma+as-ab12cd34ef@Gmail.com"), "varunsharma@gmail.com")
  assert.equal(inboxKey("varunsharma+appreview@gmail.com"), "varunsharma@gmail.com")
  assert.equal(inboxKey("v.sharma@googlemail.com"), "vsharma@gmail.com")
  assert.equal(inboxKey("first.last+as-ab12cd34ef@company.com"), "first.last@company.com")
  assert.notEqual(inboxKey("a@x.com"), inboxKey("b@x.com"))
})

test("test brands: same rule as the site switcher", () => {
  for (const b of [{ name: "alphaa-test" }, { name: "My Shop", url: "https://my-shop-dev.myshopify.com" }, { name: "Staging site" }, { name: "Demo" }, { name: "X", url: "sandbox.example.com" }]) assert.equal(isTestBrand(b), true, JSON.stringify(b))
  for (const b of [{ name: "Alphaa", url: "alphaa.app" }, { name: "Contest Bakery" }, { name: "Devon Plumbing", url: "devonplumbing.com" }, { name: "Latest Fashion" }]) assert.equal(isTestBrand(b), false, JSON.stringify(b))
  const src = readFileSync("src/components/agent/SiteSwitcher.tsx", "utf8")
  assert.match(src, /isTestSite = \(s: Pick<Site, "name" \| "url">\) => isTestBrand\(s\)/, "the switcher must use the shared rule")
})

test("NO_EMAIL: reviewer and test logins", () => {
  for (const e of ["meta-review@alphaa.app", "owner+appreview@gmail.com", "webflow-review@alphaa.app", "shopify.review@alphaa.app", "canva_reviewer@alphaa.app", "reviewer@alphaa.app", "app-review+as-ab12cd34ef@alphaa.app", "qa@alphaa.app", "someone+test@gmail.com", "x@example.com"]) assert.equal(isReviewerAddress(e), true, e)
  for (const e of ["varunsharma014@gmail.com", "maria@brightsmile.com", "preview.team@studio.com", "contest@bakery.com", "andrew@reviewsite.com", ""]) assert.equal(isReviewerAddress(e), false, e)
  assert.equal(isReviewerAddress("partner@agency.com", ["partner@agency.com"]), true, "NO_EMAIL_ADDRESSES")
})

// ── Frequency cap ────────────────────────────────────────────────────────────
test("cap: one non-transactional email per 20h, any kind", () => {
  assert.deepEqual(capDecision([], "convert", NOW), { ok: true })
  assert.equal(capDecision([{ kind: "briefing", at: NOW - 3 * H }], "lifecycle", NOW).ok, false)
  assert.equal(capDecision([{ kind: "briefing", at: NOW - 19.9 * H }], "monthly_recap", NOW).ok, false)
  assert.equal(capDecision([{ kind: "briefing", at: NOW - 20.1 * H }], "monthly_recap", NOW).ok, true)
  assert.equal(ANY_GAP_MS, 20 * H)
})

test("cap: never two of the same kind in a day; one briefing per 5 days", () => {
  assert.equal(capDecision([{ kind: "convert", at: NOW - 22 * H }], "convert", NOW).ok, false)
  assert.equal(capDecision([{ kind: "convert", at: NOW - 22 * H }], "lifecycle", NOW).ok, true)
  assert.equal(capDecision([{ kind: "convert", at: NOW - 25 * H }], "convert", NOW).ok, true)
  assert.equal(capDecision([{ kind: "briefing", at: NOW - 30 * H }], "briefing", NOW).ok, false, "the hourly catch-up on Tuesday must not send a second briefing")
  assert.equal(capDecision([{ kind: "briefing", at: NOW - 7 * 24 * H }], "briefing", NOW).ok, true)
})

test("cap: transactional is exempt both ways", () => {
  const busy = [{ kind: "briefing", at: NOW - H }, { kind: "convert", at: NOW - 2 * H }]
  for (const k of ["payment", "invite", "security", "welcome", "report_requested", "handoff", "review_request", "billing_notice", "internal"] as EmailKind[]) {
    assert.equal(isTransactional(k), true, k)
    assert.equal(capDecision(busy, k, NOW).ok, true, k)
  }
  // …and a payment email an hour ago never blocks the briefing.
  assert.equal(capDecision([{ kind: "payment", at: NOW - H }, { kind: "invite", at: NOW - H }], "briefing", NOW).ok, true)
  for (const k of ["briefing", "lifecycle", "convert", "nurture", "abandoned_checkout", "monthly_recap", "ad_report", "win", "alert"] as EmailKind[]) assert.equal(isTransactional(k), false, k)
})

test("gate: reviewer accounts and test brands get no marketing email, but do get transactional", () => {
  const base = { history: [], now: NOW }
  assert.equal(gateDecision({ ...base, to: "meta-review@alphaa.app", kind: "briefing" }).ok, false)
  assert.equal(gateDecision({ ...base, to: "owner@x.com", kind: "lifecycle", reviewer: true }).ok, false)
  assert.equal(gateDecision({ ...base, to: "owner@x.com", kind: "convert", brand: { name: "alphaa-test" } }).ok, false)
  assert.equal(gateDecision({ ...base, to: "owner@x.com", kind: "briefing", brand: { name: "Alphaa", url: "alphaa.app" } }).ok, true)
  for (const k of ["nurture", "convert", "lifecycle", "abandoned_checkout", "winback", "win"] as const) assert.equal(gateDecision({ ...base, to: "owner@x.com", kind: k }).ok, false)
  assert.equal(gateDecision({ ...base, to: "owner@x.com", kind: "welcome" }).ok, true)
  assert.equal(gateDecision({ ...base, to: "meta-review@alphaa.app", kind: "invite" }).ok, true)
  assert.equal(gateDecision({ ...base, to: "meta-review@alphaa.app", kind: "payment", brand: { name: "alphaa-test" } }).ok, true)
  assert.equal(gateDecision({ ...base, to: "", kind: "briefing" }).ok, false)
})

// ── Which brands get a briefing ──────────────────────────────────────────────
test("briefing: which brands are in", () => {
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "o@x.com", name: "Bright Smile", paid: true })), null)
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "o+as-ab12cd34ef@x.com", name: "Bright Kids", paid: true, extra: true })), null, "a paying extra brand is in by default")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "o@x.com", name: "Bright Smile", paid: true, weeklyEmail: false })), "switched off in Settings")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "o@x.com", name: "Bright Smile" })), "no plan")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "f@x.com", name: "Alphaa", comped: true })), null, "a founder's first brand")
  assert.match(briefingBrandBlock(brand({ id: "1", email: "f+as-ab12cd34ef@x.com", name: "Side brand", comped: true, extra: true }))!, /not switched on/)
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "f+as-ab12cd34ef@x.com", name: "Side brand", comped: true, extra: true, weeklyEmail: true })), null)
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "f@x.com", name: "alphaa-test", comped: true })), "test brand")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "f@x.com", name: "alphaa-test", paid: true, weeklyEmail: true })), "test brand", "the switch never overrides a test brand")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "meta-review@alphaa.app", name: "Review Co", comped: true })), "reviewer or test account")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "r@x.com", name: "Review Co", comped: true, reviewer: true })), "reviewer or test account")
  assert.equal(briefingBrandBlock(brand({ id: "1", email: "", name: "No address", paid: true })), "no address")
  assert.equal(weeklyEmailDefault({ paid: true, comped: false, extra: true }), true)
  assert.equal(weeklyEmailDefault({ paid: false, comped: true, extra: false }), true)
  assert.equal(weeklyEmailDefault({ paid: false, comped: true, extra: true }), false)
})

test("grouping: one person = one entry, whatever number of brands", () => {
  const g = groupByInbox([
    { to: "varunsharma014@gmail.com", b: "Alphaa" },
    { to: "varunsharma014+as-aaaaaaaaaa@gmail.com", b: "Brand 2" },
    { to: "varunsharma014+as-bbbbbbbbbb@gmail.com", b: "Brand 3" },
    { to: "maria@brightsmile.com", b: "Bright Smile" },
    { to: "Maria@BrightSmile.com", b: "Bright Kids (as a team member)" },
  ])
  assert.equal(g.size, 2)
  assert.equal(g.get("varunsharma014@gmail.com")!.length, 3)
  assert.equal(g.get("maria@brightsmile.com")!.length, 2)
})

test("person plan: single, digest, quiet week, nothing", () => {
  const o = { lastQuietAt: null, now: NOW }
  assert.equal(weekState(week("A", 0, 0, false)), "nothing")
  assert.equal(weekState(week("A", 0, 0)), "quiet")
  assert.equal(weekState(week("A", 0, 1)), "active")
  assert.equal(planPerson([week("A", 3, 1)], o).send, "single")
  const d = planPerson([week("A", 9, 0), week("B", 1, 2), week("C", 0, 0), week("D", 0, 0, false)], o)
  assert.equal(d.send, "digest")
  if (d.send === "digest") {
    assert.deepEqual(d.sections.map((s) => s.brand), ["B", "A"], "what needs an OK comes first")
    assert.deepEqual(d.quiet.map((s) => s.brand), ["C"], "a brand with no activity at all is left out")
  }
  // One active + one quiet = the normal single briefing (the quiet one is only named).
  assert.equal(planPerson([week("A", 2, 0), week("C", 0, 0)], o).send, "single")
  assert.equal(planPerson([week("C", 0, 0)], o).send, "quiet")
  assert.equal(planPerson([week("C", 0, 0)], { lastQuietAt: NOW - 7 * 24 * H, now: NOW }).send, "none", "a quiet note at most every other week")
  assert.equal(planPerson([week("C", 0, 0)], { lastQuietAt: NOW - 14 * 24 * H, now: NOW }).send, "quiet")
  assert.equal(planPerson([week("D", 0, 0, false)], o).send, "none")
  assert.equal(planPerson([], o).send, "none")
  assert.deepEqual(orderSections([week("Z", 5, 0), week("A", 5, 0), week("M", 1, 1)]).map((s) => s.brand), ["M", "A", "Z"])
})

// ── Subject + content rules ──────────────────────────────────────────────────
const SUBJECTS: [string, string][] = [
  [briefingSubject({ send: "single", sections: [week("Alphaa", 6, 1)] }), "Alphaa: 1 thing needs your OK · 6 done this week"],
  [briefingSubject({ send: "single", sections: [week("Alphaa", 0, 2)] }), "Alphaa: 2 things are ready for your OK"],
  [briefingSubject({ send: "single", sections: [week("Alphaa", 1, 0)] }), "Alphaa: 1 thing done for you this week"],
  [briefingSubject({ send: "quiet", sections: [week("Alphaa", 0, 0)] }), "Alphaa: your next week of content is one tap away"],
  [briefingSubject({ send: "quiet", sections: [{ ...week("Alphaa", 0, 0), next: "5 new pages are ready to publish" }] }), "Alphaa: 5 new pages are ready to publish"],
  [briefingSubject({ send: "quiet", sections: [week("Alphaa", 0, 0), week("B", 0, 0)] }), "Alphaa + 1 other brand: your next step for each"],
  [briefingSubject({ send: "digest", sections: [week("Alphaa", 4, 1), week("B", 2, 0), week("C", 1, 0)] }), "Alphaa: 1 thing needs your OK · 2 other brands"],
  [briefingSubject({ send: "digest", sections: [week("Alphaa", 4, 0), week("B", 2, 0)] }), "Alphaa + 1 other brand: 6 things done this week"],
]
test("subject: business name first, what needs an OK and what I did, never a score", () => {
  for (const [got, want] of SUBJECTS) {
    assert.equal(got, want)
    assert.doesNotMatch(got, /\bof 4\b|\b0 of\b|recommend/i, got)
    assert.match(got, /^Alphaa/, got)
    assert.ok(got.length <= 78, `${got.length} chars: ${got}`)
  }
  const long = briefingSubject({ send: "single", sections: [week("The Extremely Long Named Family Dental And Orthodontics Clinic", 12, 3)] })
  assert.ok(long.length <= 78, long)
})

test("body lines: what I did first; honest AI standing with the change since last week", () => {
  assert.equal(didLine(week("Alphaa", 6, 1)), "I got 6 things done for Alphaa this week, and one more is ready for your OK.")
  assert.equal(didLine(week("Alphaa", 1, 0)), "I got 1 thing done for Alphaa this week. Nothing needs you.")
  assert.equal(didLine(week("Alphaa", 0, 0)), "Here’s the one step that moves Alphaa forward this week.")
  const none = [{ name: "ChatGPT", light: "no" as const }, { name: "Gemini", light: "no" as const }, { name: "Claude", light: "no" as const }, { name: "Perplexity", light: "no" as const }]
  assert.equal(standingLine(none, { ChatGPT: 0, Gemini: 0, Claude: 0, Perplexity: 0 }), "None of the four AIs names you yet. Same as last week.")
  const mixed = [{ name: "ChatGPT", light: "yes" as const }, { name: "Gemini", light: "no" as const }, { name: "Claude", light: "yes" as const }, { name: "Perplexity", light: "unknown" as const }]
  assert.equal(standingLine(mixed, { Claude: 2 }), "ChatGPT and Claude name you today; Gemini doesn’t yet. Claude started this week.")
  // A "started" that today's light doesn't agree with is never claimed.
  assert.equal(standingLine(none, { ChatGPT: 1 }), "None of the four AIs names you yet. Same as last week.")
  assert.equal(standingLine([{ name: "ChatGPT", light: "unknown" }], null), null)
  const p = previewLine({ firstDone: "Posted an update to your Google listing", done: 3, needsOk: 1, standing: "None of the four AIs names you yet." })
  assert.match(p, /^Posted an update to your Google listing, and 2 more\. One thing is ready for your OK\./)
  assert.doesNotMatch(previewLine({ done: 0, needsOk: 0, standing: null }), /undefined|null/)
})

const built = (name: string, done: number, needsOk: number): Built => ({
  week: week(name, done, needsOk),
  brand: name,
  lead: didLine(week(name, done, needsOk)),
  standing: "None of the four AIs names you yet. Same as last week.",
  headline: "I’m working on getting all four AIs to recommend you.",
  lights: [],
  inbox: [
    ...Array.from({ length: needsOk }, (_, i) => ({ needsOk: true, title: `Reply ${i + 1} for ${name}`, text: "Thank you!", approveUrl: `https://alphaa.app/approve?t=${name}${i}`, openUrl: "https://alphaa.app/briefing", openLabel: "Open Alphaa" })),
    { title: "Connect Google", text: "So I can post for you", openUrl: "https://alphaa.app/dashboard/tracking", openLabel: "Connect" },
  ],
  ledger: Array.from({ length: done }, (_, i) => ({ day: "Tuesday", text: `Did thing ${i + 1}` })),
  dashboardUrl: "https://alphaa.app/briefing",
})

test("digest: one section per brand, the top item to approve, totals in the intro", () => {
  const d = digestProps({ firstName: "Varun", built: [built("Alphaa", 4, 2), built("Brand B", 5, 0)], quietBrands: ["Brand C"] })
  assert.equal(d.sections.length, 2)
  assert.equal(d.intro, "2 things need your OK, and I got 9 things done across your 2 brands this week.")
  assert.equal(d.sections[0].brand, "Alphaa")
  assert.equal(d.sections[0].top?.approveUrl, "https://alphaa.app/approve?t=Alphaa0")
  assert.equal(d.sections[0].moreWaiting, 1)
  assert.equal(d.sections[0].done.length, 3)
  assert.equal(d.sections[0].moreDone, 1)
  assert.equal(d.sections[1].top, null, "a setup step is never shown as something to approve")
  assert.deepEqual(d.quietBrands, ["Brand C"])
  assert.match(d.preview!, /^Alphaa: 2 things are ready for your OK\./)
  assert.equal(digestIntro([week("A", 3, 0), week("B", 2, 0)], false), "I got 5 things done across your 2 brands this week. Nothing needs you.")
  assert.equal(digestIntro([week("A", 0, 1), week("B", 0, 0)], false), "One thing is ready for your OK across your 2 brands.")
  assert.equal(digestIntro([week("A", 0, 0), week("B", 0, 0)], true), "Here’s the one step that moves each of your 2 brands forward this week.")
})

// ── This morning, under the new rules ────────────────────────────────────────
test("2026-11-30 replay: 8 brand rows → 1 email", () => {
  const rows: (BriefingBrand & BrandWeek)[] = [
    { ...brand({ id: "1", email: "founder@gmail.com", name: "Alphaa", url: "alphaa.app", comped: true }), ...week("Alphaa", 5, 1) },
    { ...brand({ id: "2", email: "founder+as-aaaaaaaaaa@gmail.com", name: "Second brand", comped: true, extra: true }), ...week("Second brand", 2, 0) },
    { ...brand({ id: "3", email: "founder+as-bbbbbbbbbb@gmail.com", name: "Third brand", comped: true, extra: true }), ...week("Third brand", 1, 0) },
    { ...brand({ id: "4", email: "founder+appreview@gmail.com", name: "Review store", comped: true }), ...week("Review store", 1, 0) },
    { ...brand({ id: "5", email: "founder+appreview+as-cccccccccc@gmail.com", name: "Review store 2", comped: true, extra: true }), ...week("Review store 2", 1, 0) },
    { ...brand({ id: "6", email: "meta-review@alphaa.app", name: "Meta review brand", comped: true }), ...week("Meta review brand", 1, 0) },
    { ...brand({ id: "7", email: "founder+as-dddddddddd@gmail.com", name: "alphaa-test", comped: true, extra: true, weeklyEmail: true }), ...week("alphaa-test", 3, 0) },
    { ...brand({ id: "8", email: "founder+as-eeeeeeeeee@gmail.com", name: "Shop", url: "alphaa-dev.myshopify.com", comped: true, extra: true }), ...week("Shop", 1, 0) },
  ]
  const before = rows.length // the old sender: one email per row
  const eligible = rows.filter((r) => !briefingBrandBlock(r))
  const people = groupByInbox(eligible.map((r) => ({ ...r, to: r.email })))
  const emails = [...people.values()].map((list) => planPerson(list, { lastQuietAt: null, now: NOW })).filter((p) => p.send !== "none")
  assert.equal(before, 8)
  assert.equal(emails.length, 1)
  assert.deepEqual(eligible.map((r) => r.name), ["Alphaa"], "extra brands join only when switched on in Settings")
  const p = emails[0]
  assert.equal(p.send, "single")
  if (p.send === "single") assert.equal(briefingSubject(p), "Alphaa: 1 thing needs your OK · 5 done this week")
  // With the two real extra brands switched on: still ONE email, a digest.
  rows[1].weeklyEmail = true
  rows[2].weeklyEmail = true
  const again = [...groupByInbox(rows.filter((r) => !briefingBrandBlock(r)).map((r) => ({ ...r, to: r.email }))).values()].map((list) => planPerson(list, { lastQuietAt: null, now: NOW }))
  assert.equal(again.length, 1)
  assert.equal(again[0].send, "digest")
  if (again[0].send === "digest") assert.equal(briefingSubject(again[0]), "Alphaa: 1 thing needs your OK · 2 other brands")
})

// ── Static audit: every send path names its kind and goes through the gate ───
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(f)) out.push(p)
  }
  return out
}

test("audit: no send path bypasses the gate", () => {
  const files = walk("src")
  // Files allowed to call Resend directly: the four gated senders, and our own notices to founders.
  const gatedSenders = ["src/lib/resend.ts", "src/lib/email.ts", "src/lib/marketing-email.ts", "src/lib/connector/mail.ts"]
  const internal = ["src/app/api/cron/usage-alert/route.ts", "src/lib/growth-waitlist.ts", "src/lib/dataforseo.ts", "src/app/api/webhooks/stripe/route.ts"]
  for (const f of files) {
    const src = readFileSync(f, "utf8")
    if (!/\.emails\.send\(/.test(src)) continue
    assert.ok(gatedSenders.includes(f) || internal.includes(f), `${f} sends email directly: use a gated sender (lib/email-gate.ts)`)
    if (gatedSenders.includes(f)) {
      const sends = src.match(/\.emails\.send\(/g)!.length
      const gates = src.match(/\bgated\(/g)?.length ?? 0
      assert.equal(gates, sends, `${f}: every send must be inside gated()`)
    } else {
      assert.match(src, /noteInternal\(/, `${f}: an internal notice must be logged with noteInternal()`)
      // Internal notices go to us only, never to a customer's address.
      for (const m of src.matchAll(/\.emails\.send\(\{[\s\S]*?\bto: ([A-Za-z_.]+)/g)) assert.match(m[1], /^(ADMIN_EMAILS|SUPPORT_EMAIL)$/, `${f}: direct send to ${m[1]}`)
    }
  }
  // Marketing sends must state their kind (the type requires it; this catches an `as any`).
  for (const f of files) {
    const src = readFileSync(f, "utf8")
    for (const m of src.matchAll(/sendMarketingEmail\(\{([\s\S]{0,160})/g)) if (!f.endsWith("marketing-email.ts")) assert.match(m[1], /\bkind:/, `${f}: sendMarketingEmail without a kind`)
  }
  // The weekly cron no longer emails per brand.
  const weekly = readFileSync("src/app/api/cron/weekly/route.ts", "utf8")
  assert.doesNotMatch(weekly, /sendMarketingEmail|sendEmail\(|BriefingEmail/, "the weekly cron must send through lib/agent/briefing-send.ts only")
  assert.match(weekly, /sendWeeklyBriefings\(/)
  assert.doesNotMatch(readFileSync("src/lib/agent/briefing-send.ts", "utf8"), /AIs recommend/, "no score subject")
})

// ── The gate against a real database (a THROWAWAY local Postgres only, never prod) ──
//   DATABASE_URL=postgresql://user@localhost:5447/alphaa_gate npx prisma db push
//   EMAIL_GATE_TEST_DB=1 DATABASE_URL=postgresql://user@localhost:5447/alphaa_gate npx tsx scripts/test-email-gate.ts
async function dbTests() {
  const url = process.env.DATABASE_URL ?? ""
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("EMAIL_GATE_TEST_DB needs a local throwaway DATABASE_URL")
  process.env.RESEND_API_KEY ||= "re_test"
  const { db } = await import("../src/lib/db")
  const { canEmail, gated, EmailSkipped, isReviewer, lastQuietBriefing, noteInternal } = await import("../src/lib/email-gate")
  const atest = async (name: string, fn: () => Promise<void>) => {
    try { await fn(); passed++; console.log(`  ok  ${name}`) } catch (e) { console.error(`FAIL  ${name}`); throw e }
  }
  await db.emailLog.deleteMany({})
  await db.user.deleteMany({ where: { clerkId: { startsWith: "gate_" } } })
  const mkUser = (clerkId: string, email: string, businessName: string) => db.user.create({ data: { clerkId, email, businessName, subscriptionStatus: "active" } })
  const real = await mkUser("gate_1", "owner@realco.com", "Real Co")
  const extra = await mkUser("gate_2", "owner+as-ab12cd34ef@realco.com", "Real Co Two")
  const testBrand = await mkUser("gate_3", "owner+as-ffffffffff@realco.com", "realco-test")
  await mkUser("gate_4", "meta-review@realco.com", "Review Brand")
  let sends = 0
  const send = async () => { sends++; return "sent" }
  const skipped = async (p: Promise<unknown>) => { try { await p; return null } catch (e) { if (e instanceof EmailSkipped) return e.reason; throw e } }

  await atest("db: a person's brands share one cap (the 3-emails-to-one-inbox bug)", async () => {
    assert.equal(await gated(real.email, "briefing", { subject: "one", meta: { quiet: false } }, send), "sent")
    assert.match((await skipped(gated(extra.email, "briefing", { subject: "two" }, send)))!, /already sent a briefing/)
    assert.match((await skipped(gated(extra.email, "lifecycle", {}, send)))!, /one email per 20h/)
    assert.equal(sends, 1)
    assert.equal((await canEmail("OWNER@realco.com", "convert")).ok, false)
    assert.equal((await canEmail("someone-else@realco.com", "convert")).ok, true)
  })
  await atest("db: transactional always goes out, and is logged but never counted", async () => {
    assert.equal(await gated(extra.email, "payment", { subject: "pay" }, send), "sent")
    assert.equal(await gated(real.email, "invite", { subject: "inv" }, send), "sent")
    await db.emailLog.deleteMany({ where: { kind: "briefing" } })
    assert.equal((await canEmail(real.email, "briefing")).ok, true, "payment + invite rows don't block the briefing")
  })
  await atest("db: test brands and reviewer logins are held; skips are logged once", async () => {
    assert.match((await skipped(gated(testBrand.email, "lifecycle", {}, send)))!, /test brand/)
    assert.match((await skipped(gated("meta-review@realco.com", "briefing", {}, send)))!, /reviewer or test account/)
    assert.match((await skipped(gated("meta-review@realco.com", "briefing", {}, send)))!, /reviewer or test account/)
    assert.equal(await db.emailLog.count({ where: { status: "skipped", inbox: "meta-review@realco.com" } }), 1)
    assert.equal(await gated("meta-review@realco.com", "invite", {}, send), "sent", "a reviewer still gets an invite")
    assert.equal(isReviewer("meta-review@realco.com"), true)
    assert.equal(isReviewer("varunsharma014@gmail.com"), false, "the founder is never a reviewer")
  })
  await atest("db: a failed send takes its record back; parallel sends can't both pass", async () => {
    await db.emailLog.deleteMany({})
    await assert.rejects(gated(real.email, "convert", {}, async () => { throw new Error("resend down") }), /resend down/)
    assert.equal(await db.emailLog.count({ where: { status: "sent" } }), 0)
    const before = sends
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => gated(real.email, "convert", {}, send)))
    assert.equal(results.filter((x) => x.status === "fulfilled").length, 1)
    assert.equal(sends - before, 1)
  })
  await atest("db: quiet-note lookup and internal notices", async () => {
    await db.emailLog.deleteMany({})
    assert.equal(await lastQuietBriefing(real.email), null)
    await gated(real.email, "briefing", { meta: { quiet: true } }, send)
    assert.ok((await lastQuietBriefing(extra.email))! > Date.now() - 60_000, "found by inbox, whichever brand row asks")
    await noteInternal(["a@alphaa.app", "b@alphaa.app"], "notice")
    assert.equal(await db.emailLog.count({ where: { kind: "internal" } }), 2)
    assert.equal((await canEmail("a@alphaa.app", "alert")).ok, true, "internal notices are never counted")
  })
  await db.emailLog.deleteMany({})
  await db.user.deleteMany({ where: { clerkId: { startsWith: "gate_" } } })
}

if (process.env.EMAIL_GATE_TEST_DB === "1") {
  dbTests().then(() => { console.log(`\n${passed} tests passed (with the database)`); process.exit(0) }).catch((e) => { console.error(e); process.exit(1) })
} else console.log(`\n${passed} tests passed`)
