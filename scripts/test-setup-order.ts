// Guided setup order per plan and business type, the "return to where you were" param, and the
// Google scopes each button asks for. Pure: no database, no network.
//   npx tsx scripts/test-setup-order.ts
import { pickNext, setupOrder, type SetupStepKey } from "../src/lib/agent/setup-order"
import { landing, openReturn, pickReturn, returnFromReferer, safeReturnPath, sealReturn, RETURN_MAX_AGE } from "../src/lib/connect-return"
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

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
