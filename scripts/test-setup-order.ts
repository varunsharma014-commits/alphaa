// Guided setup order per plan and business type, the "return to where you were" param, and the
// Google scopes each button asks for. Pure: no database, no network.
//   npx tsx scripts/test-setup-order.ts
import { pickNext, setupOrder, type SetupStepKey } from "../src/lib/agent/setup-order"
import { landing, openReturn, pickReturn, returnFromReferer, safeReturnPath, sealReturn, RETURN_MAX_AGE } from "../src/lib/connect-return"
import { CONNECT_CODE_MS, connectCode, connectionKey, verifyConnectCode, verifyConnectionKey } from "../src/lib/connector/keys"
import { wpAdminLinks, wpBase, wpReturnUrl } from "../src/lib/connector/wp-links"
import { cleanPayoffKeys, safeFrom } from "../src/lib/workspace/from"
import { emailPayoff } from "../src/lib/agent/payoff-words"
import { cleanBusiness, cleanWaitlistEmail } from "../src/lib/growth-waitlist-rules"
import { nextAct } from "../src/lib/workspace/first-run-view"
import { BASE_SCOPES, GA_SCOPE, LISTING_SCOPE, SEARCH_SCOPE, grantedScopes, parseWants, scopesFor } from "../src/lib/google-scopes"

let pass = 0, fail = 0
function ok(name: string, cond: unknown) {
  if (cond) pass++
  else { fail++; console.error(`FAIL ${name}`) }
}
const eq = (name: string, a: unknown, b: unknown) => { const same = JSON.stringify(a) === JSON.stringify(b); if (!same) console.error(`  got ${JSON.stringify(a)}\n  want ${JSON.stringify(b)}`); ok(name, same) }

// ── Order ───────────────────────────────────────────────────────────────────
const tiers = ["starter", "pro", "growth"] as const
for (const tier of tiers) for (const local of [true, false]) {
  const o = setupOrder({ tier, local })
  const tag = `${tier}/${local ? "local" : "online"}`
  eq(`${tag}: voice then brand lead`, o.core.slice(0, 2), ["voice", "brand"])
  eq(`${tag}: first connection`, o.core[2], local ? "google" : "site")
  ok(`${tag}: no step twice`, new Set([...o.core, ...o.optional]).size === o.core.length + o.optional.length)
  ok(`${tag}: email and ads never core`, !o.core.includes("email") && !o.core.includes("ads"))
  ok(`${tag}: autopilot ${tier === "starter" ? "absent" : "after every connection"}`, tier === "starter" ? !o.core.includes("autopilot") && !o.optional.includes("autopilot") : o.core[o.core.length - 1] === "autopilot")
  ok(`${tag}: social/tracking only on Pro and up`, (tier === "starter") === !o.core.includes("social") && (tier === "starter") === !o.core.includes("tracking"))
  ok(`${tag}: email optional on Pro and up only`, o.optional.includes("email") === (tier !== "starter"))
  ok(`${tag}: ads optional on Growth only`, o.optional.includes("ads") === (tier === "growth"))
  ok(`${tag}: online listing is optional, local listing is core`, local ? o.core.includes("google") : o.optional.includes("google") && !o.core.includes("google"))
  ok(`${tag}: website before searches`, o.core.indexOf("site") < o.core.indexOf("search"))
}
eq("starter/local exact", setupOrder({ tier: "starter", local: true }), { core: ["voice", "brand", "google", "site", "search"], optional: [] })
eq("starter/online exact", setupOrder({ tier: "starter", local: false }), { core: ["voice", "brand", "site", "search"], optional: ["google"] })
eq("pro/local exact", setupOrder({ tier: "pro", local: true }), { core: ["voice", "brand", "google", "site", "social", "search", "tracking", "autopilot"], optional: ["email"] })
eq("growth/online exact", setupOrder({ tier: "growth", local: false }), { core: ["voice", "brand", "site", "search", "social", "tracking", "autopilot"], optional: ["google", "email", "ads"] })

// ── One step at a time ──────────────────────────────────────────────────────
const pro = setupOrder({ tier: "pro", local: true })
eq("nothing done: voice is next, 0 of 8", pickNext(pro, { ok: [] }), { next: "voice", nextOptional: false, done: 0, total: 8, complete: false })
eq("after voice+brand: the listing", pickNext(pro, { ok: ["voice", "brand"] }).next, "google")
eq("after connecting the listing the card advances to the website", pickNext(pro, { ok: ["voice", "brand", "google"] }).next, "site")
eq("skip moves on", pickNext(pro, { ok: ["voice", "brand"], skipped: ["google"] }).next, "site")
const soon = pickNext(pro, { ok: [], soon: ["social"] })
ok("opening-soon steps aren't counted or asked", soon.total === 7 && soon.next !== "social")
const allCore = pro.core as SetupStepKey[]
eq("core done: the optional email step, already complete", pickNext(pro, { ok: allCore }), { next: "email", nextOptional: true, done: 8, total: 8, complete: true })
eq("optional skipped: nothing left, still complete", pickNext(pro, { ok: allCore, skipped: ["email"] }), { next: null, nextOptional: false, done: 8, total: 8, complete: true })
const parked = pickNext(pro, { ok: allCore.filter((k) => k !== "site"), skipped: ["site"] })
ok("a skipped core step: optional first, not complete", parked.next === "email" && parked.nextOptional && !parked.complete)
eq("…then the skipped core step again", pickNext(pro, { ok: allCore.filter((k) => k !== "site"), skipped: ["site", "email"] }).next, "site")
const starter = setupOrder({ tier: "starter", local: true })
ok("Starter never reaches an Autopilot, email or ads step", (() => { const seen: (SetupStepKey | null)[] = []; const done: SetupStepKey[] = []; for (let i = 0; i < 12; i++) { const n = pickNext(starter, { ok: done }).next; seen.push(n); if (!n) break; done.push(n) } return !seen.includes("autopilot") && !seen.includes("email") && !seen.includes("ads") && seen[seen.length - 1] === null })())

// ── Return param ────────────────────────────────────────────────────────────
const good = ["/dashboard", "/dashboard/tracking", "/dashboard/settings/website?tab=a", "/onboarding?step=3", "/dashboard/social/calendar"]
for (const p of good) eq(`return ok: ${p}`, safeReturnPath(p), p)
const bad: unknown[] = [
  "", null, undefined, 42, "dashboard", "https://evil.com/dashboard", "//evil.com/dashboard", "/\\evil.com", "\\\\evil.com", "/dashboard\\..\\x",
  "/api/integrations/google/connect", "/dashboard/../api/agent/setup", "/dashboard/%2e%2e/api/x", "/login", "/", "/dashboardx", "/onboardingx/a",
  "/dashboard\n/x", "/dashboard\u0000", "javascript:alert(1)", "/dashboard//evil.com", " /dashboard", "/dashboard" + "a".repeat(500), "http:/dashboard", "/@evil.com/dashboard",
]
for (const p of bad) eq(`return refused: ${JSON.stringify(String(p)).slice(0, 50)}`, safeReturnPath(p), null)
eq("old result params are stripped", safeReturnPath("/dashboard?ask=site&connected=wix&payoff=site&connect_error=x"), "/dashboard?ask=site")
eq("referer on our origin", returnFromReferer("https://alphaa.app/dashboard/tracking?x=1", "https://alphaa.app"), "/dashboard/tracking?x=1")
eq("referer on another origin", returnFromReferer("https://evil.com/dashboard", "https://alphaa.app"), null)
eq("referer look-alike host", returnFromReferer("https://alphaa.app.evil.com/dashboard", "https://alphaa.app"), null)
eq("referer on a page I don't return to", returnFromReferer("https://alphaa.app/login", "https://alphaa.app"), null)

const now = 1_800_000_000_000
const tok = sealReturn("user_a", "/dashboard/tracking", now)!
ok("seal gives a token", typeof tok === "string" && tok.split(".").length === 2)
eq("open: same brand", openReturn(tok, "user_a", now + 1000), "/dashboard/tracking")
eq("open: another brand refused", openReturn(tok, "user_b", now + 1000), null)
eq("open: expired refused", openReturn(tok, "user_a", now + RETURN_MAX_AGE * 1000 + 1), null)
eq("open: tampered path refused", openReturn(`${Buffer.from(JSON.stringify({ p: "/dashboard/admin", u: "user_a", e: now + 9e6 })).toString("base64url")}.${tok.split(".")[1]}`, "user_a", now), null)
eq("open: tampered signature refused", openReturn(`${tok.slice(0, -2)}xx`, "user_a", now), null)
eq("open: garbage refused", openReturn("a.b.c", "user_a", now), null)
eq("open: empty refused", openReturn("", "user_a", now), null)
eq("seal: a bad path is never signed", sealReturn("user_a", "https://evil.com", now), null)
// A validly signed token can still only hold an allowed path (checked again on open).
const forged = (() => { const { createHmac } = require("crypto") as typeof import("crypto"); const body = Buffer.from(JSON.stringify({ p: "//evil.com", u: "user_a", e: now + 9e6 })).toString("base64url"); return `${body}.${createHmac("sha256", process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || "dev").update(`return:${body}`).digest("base64url")}` })()
eq("open: signed but not an app path refused", openReturn(forged, "user_a", now), null)
eq("pick: explicit path wins over referer", openReturn(pickReturn({ param: "/dashboard/social", referer: "https://alphaa.app/dashboard", appUrl: "https://alphaa.app", userId: "user_a", now }), "user_a", now), "/dashboard/social")
eq("pick: a bad param falls back to the referer", openReturn(pickReturn({ param: "https://evil.com", referer: "https://alphaa.app/dashboard", appUrl: "https://alphaa.app", userId: "user_a", now }), "user_a", now), "/dashboard")
eq("pick: an earlier token is accepted", openReturn(pickReturn({ param: tok, userId: "user_a", now }), "user_a", now), "/dashboard/tracking")
eq("pick: someone else's token is not", pickReturn({ param: tok, userId: "user_b", now }), null)
eq("pick: nothing usable", pickReturn({ param: null, referer: null, userId: "user_a", now }), null)
eq("landing adds the result", landing("/dashboard/tracking", "/dashboard?ask=site", { connected: "google", payoff: "google,gsc", gbp: null }), "/dashboard/tracking?connected=google&payoff=google%2Cgsc")
eq("landing falls back", landing(null, "/dashboard?ask=site", { connected: "wix" }), "/dashboard?ask=site&connected=wix")
eq("landing never leaves the app", landing("//evil.com", "/dashboard", { connected: "wix" }), "/dashboard?connected=wix")

// ── Google scopes: a button asks only for what it promises ──────────────────
eq("listing button: listing only", scopesFor(["listing"]), [LISTING_SCOPE, ...BASE_SCOPES])
eq("searches button: Search Console only", scopesFor(["search"]), [SEARCH_SCOPE, ...BASE_SCOPES])
eq("adding searches keeps the listing", scopesFor(["search"], [LISTING_SCOPE]), [SEARCH_SCOPE, LISTING_SCOPE, ...BASE_SCOPES])
eq("classic Connect Google: listing + searches, never Analytics", scopesFor([]), [SEARCH_SCOPE, LISTING_SCOPE, ...BASE_SCOPES])
ok("Analytics is never asked unless allowed", !scopesFor(["listing", "analytics"]).includes(GA_SCOPE) && !scopesFor(["listing"], [GA_SCOPE]).includes(GA_SCOPE))
ok("Analytics asked when allowed", scopesFor(["analytics"], [LISTING_SCOPE], { gaAllowed: true }).includes(GA_SCOPE))
ok("unknown granted scopes are dropped", !scopesFor(["listing"], ["https://www.googleapis.com/auth/drive"]).some((s) => s.includes("drive")))
eq("wants parse", parseWants("search, listing,bogus,search"), ["search", "listing"])
eq("older connections had listing + searches", grantedScopes(undefined, { gaPropertyId: null }), [SEARCH_SCOPE, LISTING_SCOPE])
eq("no connection, nothing granted", grantedScopes(undefined, null), [])
eq("recorded scopes win", grantedScopes([LISTING_SCOPE, "openid"], { gaPropertyId: "x" }), [LISTING_SCOPE])

// ── WordPress: connect link instead of a pasted key ─────────────────────────
process.env.CONNECTOR_SECRET ||= "test-secret"
const uid = "cmabc123def456ghi789jkl0"
const t0 = 1_800_000_000_000
const code = connectCode(uid, t0)
ok("code: looks like c1.<id>.<expiry>.<sig>", /^c1\.[a-z0-9]+\.[a-z0-9]+\.[a-f0-9]{40}$/.test(code))
eq("code: opens for its own account", verifyConnectCode(code, t0 + 60_000), uid)
eq("code: good until 30 minutes", verifyConnectCode(code, t0 + CONNECT_CODE_MS), uid)
eq("code: expired after 30 minutes", verifyConnectCode(code, t0 + CONNECT_CODE_MS + 1), null)
eq("code: a changed account is refused", verifyConnectCode(code.replace(uid, "cmzzz123def456ghi789jkl0"), t0), null)
eq("code: a later expiry is refused", verifyConnectCode(code.replace(/\.([a-z0-9]+)\.([a-f0-9]{40})$/, (_m, _e, sig) => `.${(t0 + 9e9).toString(36)}.${sig}`), t0), null)
eq("code: the key is not a code", verifyConnectCode(connectionKey(uid), t0), null)
eq("code: a code is not a key", verifyConnectionKey(code), null)
eq("code: garbage refused", [verifyConnectCode("", t0), verifyConnectCode(null, t0), verifyConnectCode("c1.a.b.c", t0), verifyConnectCode(5, t0)], [null, null, null, null])
eq("key: still verifies (older plugins)", verifyConnectionKey(connectionKey(uid)), uid)

eq("wp base: bare domain", wpBase("example.com"), "https://example.com")
eq("wp base: keeps a folder install", wpBase("https://www.example.com/blog/"), "https://www.example.com/blog")
eq("wp base: strips wp-admin", wpBase("https://example.com/wp-admin/index.php"), "https://example.com")
eq("wp base: nothing usable", [wpBase(""), wpBase(null), wpBase("localhost"), wpBase("ftp://example.com"), wpBase("https://user:pw@example.com")], [null, null, null, null, null])
const links = wpAdminLinks("www.example.com", code)!
eq("wp links: upload screen", links.upload, "https://www.example.com/wp-admin/plugin-install.php?tab=upload")
ok("wp links: connect opens Settings → Alphaa with the code", links.connect.startsWith("https://www.example.com/wp-admin/options-general.php?page=alphaa&alphaa_code=c1.") && links.host === "example.com")
ok("wp links: the key is never in a link", !links.connect.includes(connectionKey(uid)) && !links.upload.includes(connectionKey(uid)))
eq("wp links: no website, no links", wpAdminLinks(null, code), null)
const back = "https://example.com/wp-admin/options-general.php?page=alphaa"
ok("wp return: own site, with code and state", wpReturnUrl({ back, websiteUrl: "www.example.com", code, state: "a1b2c3d4e5" })?.startsWith("https://example.com/wp-admin/options-general.php?page=alphaa&alphaa_code=c1.") === true)
ok("wp return: carries the state back", wpReturnUrl({ back, websiteUrl: "example.com", code, state: "a1b2c3d4e5" })?.endsWith("&alphaa_state=a1b2c3d4e5") === true)
eq("wp return: another site refused", wpReturnUrl({ back: "https://evil.com/wp-admin/options-general.php?page=alphaa", websiteUrl: "example.com", code, state: "a1b2c3d4e5" }), null)
eq("wp return: lookalike host refused", wpReturnUrl({ back: "https://example.com.evil.com/wp-admin/options-general.php?page=alphaa", websiteUrl: "example.com", code, state: "a1b2c3d4e5" }), null)
eq("wp return: not the Alphaa screen refused", wpReturnUrl({ back: "https://example.com/wp-admin/options-general.php?page=other", websiteUrl: "example.com", code, state: "a1b2c3d4e5" }), null)
eq("wp return: not wp-admin refused", wpReturnUrl({ back: "https://example.com/anything?page=alphaa", websiteUrl: "example.com", code, state: "a1b2c3d4e5" }), null)
eq("wp return: extra params are dropped", wpReturnUrl({ back: `${back}&next=https://evil.com`, websiteUrl: "example.com", code, state: "a1b2c3d4e5" })?.includes("evil"), false)
eq("wp return: no state, no account site, bad state", [wpReturnUrl({ back, websiteUrl: "example.com", code, state: null }), wpReturnUrl({ back, websiteUrl: null, code, state: "a1b2c3d4e5" }), wpReturnUrl({ back, websiteUrl: "example.com", code, state: "a b&c=1" })], [null, null, null])

// ── "Back to where I was" and the results a page may ask for ────────────────
eq("from: the dashboard", safeFrom("/dashboard"), "/dashboard")
eq("from: a page with its query", safeFrom("/dashboard/email?tab=flow"), "/dashboard/email?tab=flow")
eq("from: hash dropped", safeFrom("/dashboard#x"), "/dashboard")
eq("from: other sites, api routes and tricks refused", ["https://evil.com", "//evil.com", "/api/agent/setup", "/dashboardx", "/dashboard/../api/x", "/dashboard\\evil", "/onboarding", "", null].map((x) => safeFrom(x)), [null, null, null, null, null, null, null, null, null])
eq("payoff keys: known only, no repeats", cleanPayoffKeys("google,gsc,google,evil, site"), ["google", "gsc", "site"])
eq("payoff keys: nothing", [cleanPayoffKeys(null), cleanPayoffKeys(""), cleanPayoffKeys("<script>")], [[], [], []])

// ── First run: the one optional step comes back to the first-run screen ─────
eq("next: website opens its settings page and returns", nextAct({ key: "site", chip: { label: "Connect my website", primary: true, action: { type: "wp-connect" } } }), { label: "Connect my website", href: "/dashboard/settings/website?from=%2Fdashboard" })
eq("next: email platform returns too", nextAct({ key: "email", chip: { label: "Connect my email platform", action: { type: "link", href: "/dashboard/email" } } }).href, "/dashboard/email?tab=flow&from=%2Fdashboard#sender")
eq("next: Google keeps its own round trip", nextAct({ key: "google", chip: { label: "Connect my Google listing", action: { type: "link", href: "/api/integrations/google/connect?go=1&want=listing" } } }), { label: "Connect my Google listing", href: "/api/integrations/google/connect?go=1&want=listing" })
eq("next: social opens its thread", nextAct({ key: "social", chip: { label: "Connect", action: { type: "thread", topic: "social" } } }), { label: "Connect", topic: "social" })

// ── Email platform: the draft is offered once a list is picked ──────────────
const noList = emailPayoff({ name: "Mailchimp", provider: "mailchimp", list: null, drafts: 1 })
eq("email: no list yet = pick the list", noList.act, { label: "Pick the list", href: "/dashboard/email?tab=flow&connect=pick&p=mailchimp#sender" })
ok("email: no list, never offers the draft", !/as a draft/.test(noList.act?.label ?? ""))
const ready = emailPayoff({ name: "Mailchimp", provider: "mailchimp", list: { name: "Customers", count: 412 }, drafts: 1 })
eq("email: list picked + email written = the draft offer", ready.act, { label: "Put this month’s email in as a draft", href: "/dashboard/email?tab=flow&handoff=1#issue" })
ok("email: names the real list and its size", ready.lines[0].includes("“Customers” (412 people)"))
ok("email: one person reads right", emailPayoff({ name: "Kit", provider: "kit", list: { name: "A", count: 1 }, drafts: 1 }).lines[0].includes("(1 person)"))
const writing = emailPayoff({ name: "Mailchimp", provider: "mailchimp", list: { name: "Customers", count: null }, drafts: 0 })
ok("email: list picked, nothing written yet = no draft offer, no invented count", writing.act?.label === "See this month’s email" && !/\d/.test(writing.title))
for (const p of [noList, ready, writing]) ok(`email: I never send (${p.title})`, p.lines.join(" ").includes("never me") && !/[—–]/.test(`${p.title} ${p.lines.join(" ")}`))

// ── Growth early access form ────────────────────────────────────────────────
eq("waitlist: business name trimmed to one line", cleanBusiness("  Kanata\n Dental \t Care  "), "Kanata Dental Care")
eq("waitlist: empty or not text = none", [cleanBusiness(""), cleanBusiness("   "), cleanBusiness(5), cleanBusiness(null)], [null, null, null, null])
eq("waitlist: long names are cut", cleanBusiness("x".repeat(500))?.length, 120)
eq("waitlist: email cleaned", cleanWaitlistEmail(" Sam@Example.com "), "sam@example.com")

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
