// Checkout leaks + lifecycle emails (2026-11-29): the picked plan is never lost, a paid customer
// never sees the pay step again, the welcome email follows payment, and nobody unpaid gets a
// "connect your Google" nudge. Pure: no database, no Stripe call, no email sent (Stripe objects
// are plain mocks; emails are rendered to HTML only).
//   npx tsx scripts/test-checkout-flow.ts [outDir]     (outDir = where the rendered emails go)
import assert from "node:assert/strict"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import React from "react"
import { render } from "@react-email/render"

process.env.NEXT_PUBLIC_APP_URL = "https://alphaa.app"
;(globalThis as { React?: typeof React }).React = React

let passed = 0
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (e) {
    console.error(`FAIL  ${name}`)
    throw e
  }
}
const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8")

async function main() {
  const I = await import("../src/lib/plan-intent")
  const R = await import("../src/lib/plan-activation-rules")
  const { purchaseEvents } = await import("../src/lib/purchase-events")
  const W = await import("../src/emails/WelcomeEmail")
  const { default: ConnectGoogleNudgeEmail } = await import("../src/emails/ConnectGoogleNudgeEmail")
  const { cleanWaitlistEmail, waitlistRoom } = await import("../src/lib/growth-waitlist-rules")
  const SCAN = "cmabc123def456ghi789"

  // ── 1. The plan never gets lost ──────────────────────────────────────────────────────────
  await test("plan keys parse in every form used by links", () => {
    assert.deepEqual(I.parsePlanKey("pro_annual"), { plan: "pro", annual: true })
    assert.deepEqual(I.parsePlanKey("starter_monthly"), { plan: "starter", annual: false })
    assert.deepEqual(I.parsePlanKey("growth"), { plan: "growth", annual: false })
    assert.deepEqual(I.parsePlanKey("PRO_Annual"), { plan: "pro", annual: true })
    for (const bad of ["", "none", "fullservice", "pro_weekly", "pro annual", null, undefined, 5, "starter_monthly_x"]) assert.equal(I.parsePlanKey(bad), null)
    assert.deepEqual(I.choiceFromParams({ plan: "pro", billing: "annual" }), { plan: "pro", annual: true })
    assert.deepEqual(I.choiceFromParams({ plan: "starter" }), { plan: "starter", annual: false })
    assert.equal(I.choiceFromParams({ billing: "annual" }), null)
  })

  await test("no intent anywhere = Pro monthly (the Recommended plan), never Starter", () => {
    assert.deepEqual(I.resolveChoice(null, null), { plan: "pro", annual: false })
    assert.deepEqual(I.resolveChoice(null, { scan: SCAN, at: new Date().toISOString() }), { plan: "pro", annual: false })
    assert.deepEqual(I.DEFAULT_CHOICE, { plan: "pro", annual: false })
  })

  await test("the URL wins, a bare link restores what the account saved", () => {
    const stored = { plan: "starter" as const, annual: true, at: new Date().toISOString() }
    assert.deepEqual(I.resolveChoice(null, stored), { plan: "starter", annual: true })
    assert.deepEqual(I.resolveChoice({ plan: "pro", annual: false }, stored), { plan: "pro", annual: false })
  })

  await test("intent persistence: plan, period and scan are merged, never dropped", () => {
    const now = new Date("2026-11-29T12:00:00Z")
    const a = I.mergeIntent(null, { choice: { plan: "starter", annual: true }, scan: SCAN }, now)
    assert.deepEqual(a, { plan: "starter", annual: true, scan: SCAN, at: now.toISOString() })
    // A later link with only a plan keeps the scan; one with only a scan keeps the plan.
    assert.deepEqual(I.mergeIntent(a, { choice: { plan: "pro", annual: false } }, now), { plan: "pro", annual: false, scan: SCAN, at: now.toISOString() })
    const other = "cmzzz999yyy888xxx777"
    assert.deepEqual(I.mergeIntent(a, { scan: other }, now), { plan: "starter", annual: true, scan: other, at: now.toISOString() })
    // Nothing new = no write.
    assert.equal(I.mergeIntent(a, { choice: { plan: "starter", annual: true }, scan: SCAN }, now), null)
    assert.equal(I.mergeIntent(a, {}, now), null)
    assert.equal(I.mergeIntent(null, {}, now), null)
    // A scan alone (the onboarding chat) is remembered without inventing a plan.
    assert.deepEqual(I.mergeIntent(null, { scan: SCAN }, now), { scan: SCAN, at: now.toISOString() })
    assert.equal(I.mergeIntent(null, { scan: "../../etc" }, now), null)
  })

  await test("stored / Clerk metadata intent is cleaned (user-writable)", () => {
    assert.deepEqual(I.cleanIntent({ plan: "pro", annual: true, scan: SCAN, at: "2026-11-29T00:00:00.000Z" }), { plan: "pro", annual: true, scan: SCAN, at: "2026-11-29T00:00:00.000Z" })
    assert.equal(I.cleanIntent({ plan: "enterprise" }), null)
    assert.equal(I.cleanIntent({ plan: "pro", scan: "<script>" })?.scan, undefined)
    assert.equal(I.cleanIntent({ plan: "pro", annual: "yes" })?.annual, false)
    for (const bad of [null, undefined, "pro", [], 3]) assert.equal(I.cleanIntent(bad), null)
  })

  await test("link builders carry plan + period (+ scan only where it is safe)", () => {
    assert.equal(I.signupPath({ plan: "pro", annual: false }, { scan: SCAN }), `/signup?plan=pro_monthly&scan=${SCAN}`)
    assert.equal(I.signupPath(I.DEFAULT_CHOICE, { scan: SCAN, extra: "utm_source=email&utm_medium=report" }), `/signup?plan=pro_monthly&scan=${SCAN}&utm_source=email&utm_medium=report`)
    assert.equal(I.onboardingPath({ plan: "starter", annual: true }), "/onboarding?plan=starter&billing=annual")
    assert.equal(I.onboardingPath({ plan: "pro", annual: false }, { canceled: true }), "/onboarding?plan=pro&canceled=1")
    assert.equal(I.onboardingPath({ plan: "pro", annual: true }, { extra: "utm_campaign=checkout-abandoned" }), "/onboarding?plan=pro&billing=annual&utm_campaign=checkout-abandoned")
    assert.equal(I.onboardingPath({ plan: "pro", annual: false }, { scan: "bad id" }), "/onboarding?plan=pro")
    // Round trip: what a builder writes, the page reads back.
    for (const plan of I.SELL_PLANS) for (const annual of [false, true]) {
      const u = new URL(`https://alphaa.app${I.onboardingPath({ plan, annual })}`)
      assert.deepEqual(I.choiceFromParams({ plan: u.searchParams.get("plan"), billing: u.searchParams.get("billing") }), { plan, annual })
      const s = new URL(`https://alphaa.app${I.signupPath({ plan, annual })}`)
      assert.deepEqual(I.parsePlanKey(s.searchParams.get("plan")), { plan, annual })
    }
  })

  await test("every path that used to drop the plan now carries it (source checks)", () => {
    const checkout = src("src/app/api/stripe/checkout/route.ts")
    assert.match(checkout, /onboarding\?paid=1&session_id=\{CHECKOUT_SESSION_ID\}/)
    assert.match(checkout, /cancel_url: fromAgent \? `\$\{appUrl\}\$\{onboardingPath\(\{ plan: named\.plan, annual \}, \{ canceled: true \}\)\}`/)
    assert.match(checkout, /client_reference_id: user\.id/)
    assert.match(checkout, /rememberIntent\(user\.id, \{ choice: \{ plan: named\.plan, annual \} \}\)/)
    assert.doesNotMatch(checkout, /cancel_url: fromAgent \? `\$\{appUrl\}\/onboarding`/)
    assert.match(src("src/lib/abandoned-checkout.ts"), /onboardingPath\(choice/)
    assert.match(src("src/lib/scan-email.ts"), /signupPath\(DEFAULT_CHOICE, \{ scan: lead\.id/)
    assert.match(src("src/app/api/scan/email-report/route.ts"), /signupPath\(DEFAULT_CHOICE, \{ scan: lead\.id/)
    assert.match(src("src/app/api/cron/nurture/route.ts"), /signupPath\(DEFAULT_CHOICE, \{ scan: anchor\.id/)
    const convert = src("src/app/api/cron/convert/route.ts")
    assert.match(convert, /onboardingPath\(choice, \{ extra: utm \}\)/)
    assert.doesNotMatch(convert, /briefing\/billing/)
    assert.match(src("src/app/api/sites/route.ts"), /next: onboardingPath\(pick\)/)
    const page = src("src/app/onboarding/page.tsx")
    assert.doesNotMatch(page, /: "starter"/)
    assert.match(page, /resolveChoice\(fromUrl, intent\)/)
    const signup = src("src/app/(auth)/signup/[[...sign-up]]/page.tsx")
    // The page builds the intent; SignupView (plan + price beside the form) hands it to Clerk.
    assert.match(signup, /\.\.\.\(intent \? \{ intent \} : \{\}\)/)
    assert.match(src("src/app/(auth)/SignupView.tsx"), /unsafeMetadata: \{ intent: pick\.intent \}/)
    assert.match(src("src/app/api/webhooks/clerk/route.ts"), /rememberIntent\(created\.id/)
  })

  await test("Growth while early access: sold as Pro with a waitlist answer, never a checkout", () => {
    assert.deepEqual(I.sellable({ plan: "growth", annual: true }, false), { choice: { plan: "pro", annual: true }, waitlist: true })
    assert.deepEqual(I.sellable({ plan: "growth", annual: false }, true), { choice: { plan: "growth", annual: false }, waitlist: false })
    assert.deepEqual(I.sellable({ plan: "starter", annual: false }, false), { choice: { plan: "starter", annual: false }, waitlist: false })
    const checkout = src("src/app/api/stripe/checkout/route.ts")
    assert.match(checkout, /waitlist: true/)
    assert.doesNotMatch(checkout, /Growth is in early access\. Email hi@alphaa\.app and we'll set you up first/)
    assert.equal(cleanWaitlistEmail("  Sarah@Example.COM "), "sarah@example.com")
    for (const bad of ["", "no-at", "a@b", "a b@c.com", 5, null]) assert.equal(cleanWaitlistEmail(bad), null)
    const day = new Date("2026-11-29T10:00:00Z")
    for (let i = 0; i < 5; i++) assert.equal(waitlistRoom("1.2.3.4", day), true)
    assert.equal(waitlistRoom("1.2.3.4", day), false)
    assert.equal(waitlistRoom("5.6.7.8", day), true)
    assert.equal(waitlistRoom("1.2.3.4", new Date("2026-11-30T10:00:00Z")), true)
  })

  // ── 2. Slow webhook: the return from Stripe verifies the session itself ──────────────────
  const user = { id: "user_1", stripeCustomerId: "cus_A" }
  const paidSession = { id: "cs_test_a1b2c3d4e5f6", mode: "subscription", status: "complete", payment_status: "paid", customer: "cus_A", subscription: "sub_1", client_reference_id: "user_1", amount_total: 49900, currency: "usd" }

  await test("a completed, paid session for this account verifies", () => {
    assert.equal(R.sessionProblem(paidSession, user), null)
    assert.equal(R.sessionProblem({ ...paidSession, customer: { id: "cus_A" }, subscription: { id: "sub_1" } }, user), null)
    // 100% coupon: Stripe reports no_payment_required.
    assert.equal(R.sessionProblem({ ...paidSession, payment_status: "no_payment_required" }, user), null)
    // Sessions created before client_reference_id was added still verify on the customer.
    assert.equal(R.sessionProblem({ ...paidSession, client_reference_id: null }, user), null)
  })

  await test("someone else's session, an unpaid one or a credit pack never activates a plan", () => {
    assert.equal(R.sessionProblem(null, user), "missing")
    assert.equal(R.sessionProblem({ ...paidSession, customer: "cus_OTHER" }, user), "wrong_account")
    assert.equal(R.sessionProblem({ ...paidSession, client_reference_id: "user_2" }, user), "wrong_account")
    assert.equal(R.sessionProblem(paidSession, { id: "user_1", stripeCustomerId: null }), "wrong_account")
    assert.equal(R.sessionProblem({ ...paidSession, mode: "payment" }, user), "not_subscription")
    assert.equal(R.sessionProblem({ ...paidSession, status: "expired" }, user), "unpaid")
    assert.equal(R.sessionProblem({ ...paidSession, status: "open", payment_status: "unpaid" }, user), "pending")
    assert.equal(R.sessionProblem({ ...paidSession, payment_status: "unpaid" }, user), "pending")
    assert.equal(R.sessionProblem({ ...paidSession, subscription: null }, user), "pending")
  })

  await test("webhook and return page share one activation path; the page never falls back to the pay step", () => {
    const hook = src("src/app/api/webhooks/stripe/route.ts")
    assert.match(hook, /await activateCheckoutSession\(sub, "webhook"\)/)
    const lib = src("src/lib/plan-activation.ts")
    assert.match(lib, /activateCheckoutSession\(session, "return"\)/)
    assert.match(lib, /sessionProblem\(session, user\)/)
    // Only the call that switched the plan on records the purchase and sends the welcome email.
    assert.match(lib, /NOT: \{ stripeSubscriptionId: subscriptionId \}/)
    const page = src("src/app/onboarding/page.tsx")
    assert.match(page, /activateFromReturn\(user, sessionId\)/)
    assert.match(page, /return <SettingUp /)
    assert.ok(page.indexOf("return <SettingUp ") < page.indexOf("<StartAgent "), "the setting-up state comes before any checkout UI")
  })

  // ── 3. Welcome email after payment; no nudges to the wrong people ────────────────────────
  await test("email gating: lifecycle = paying or comped; convert = the unpaid; welcome once", () => {
    const paying = { subscriptionStatus: "active", stripeSubscriptionId: "sub_1", email: "a@b.com" }
    const shopify = { subscriptionStatus: "active", stripeSubscriptionId: "shopify:x.myshopify.com", email: "a@b.com" }
    const unpaid = { subscriptionStatus: "none", stripeSubscriptionId: null, email: "a@b.com" }
    const dbDefault = { subscriptionStatus: "trialing", stripeSubscriptionId: null, email: "a@b.com" } // the column default: NOT paid
    const cancelled = { subscriptionStatus: "cancelled", stripeSubscriptionId: "sub_1", email: "a@b.com" }
    assert.equal(R.lifecycleEligible(paying, false), true)
    assert.equal(R.lifecycleEligible(shopify, false), true)
    assert.equal(R.lifecycleEligible(unpaid, true), true) // comped
    for (const u of [unpaid, dbDefault, cancelled]) assert.equal(R.lifecycleEligible(u, false), false)
    for (const u of [unpaid, dbDefault, cancelled]) assert.equal(R.convertEligible(u, false), true)
    assert.equal(R.convertEligible(paying, false), false)
    assert.equal(R.convertEligible(unpaid, true), false)
    assert.equal(R.convertEligible({ ...unpaid, clerkId: "site:user_1:abc" }, false), false)
    assert.equal(R.convertEligible({ ...unpaid, email: "" }, false), false)
    // Nobody is in both sets.
    for (const u of [paying, shopify, unpaid, dbDefault, cancelled]) for (const c of [true, false]) assert.ok(!(R.lifecycleEligible(u, c) && R.convertEligible(u, c)))

    const now = new Date("2026-11-29T12:00:00Z")
    assert.equal(R.welcomeDue({ alreadySent: false, via: "stripe", createdAt: new Date("2026-01-01"), now }), true)
    assert.equal(R.welcomeDue({ alreadySent: true, via: "stripe", createdAt: now, now }), false)
    assert.equal(R.welcomeDue({ alreadySent: false, via: "shopify", createdAt: new Date("2026-01-01"), now }), true)
    assert.equal(R.welcomeDue({ alreadySent: false, via: "comped", createdAt: new Date("2026-11-28T12:00:00Z"), now }), true)
    assert.equal(R.welcomeDue({ alreadySent: false, via: "comped", createdAt: new Date("2026-09-01"), now }), false) // an old comped login is never mailed
  })

  await test("account creation sends no welcome; activation, Shopify and comped setup do; lifecycle is gated", () => {
    const clerk = src("src/app/api/webhooks/clerk/route.ts")
    assert.doesNotMatch(clerk, /sendWelcomeEmail|sendPlanWelcome/)
    assert.match(src("src/lib/plan-activation.ts"), /sendPlanWelcome\(userId, \{ plan, via: "stripe" \}\)/)
    assert.match(src("src/lib/connector/shopify-billing.ts"), /sendPlanWelcome\(user\.id, \{ plan, via: "shopify" \}\)/)
    assert.match(src("src/app/onboarding/page.tsx"), /via: "comped"/)
    assert.match(src("src/app/api/cron/lifecycle/route.ts"), /if \(!lifecycleEligible\(user, isComped\(user\.email\)\)\)/)
    assert.match(src("src/app/api/cron/convert/route.ts"), /completeOnboardingFromScan\(u\.clerkId, scanId\)/)
    assert.match(src("src/app/api/scan/route.ts"), /noteScanForAccount\(lead\.id\)/)
  })

  const outDir = process.argv[2]
  if (outDir) mkdirSync(outDir, { recursive: true })
  const NO_WE = /\b(we|we’ll|we'll|we’re|we're|our|us)\b/i
  const textOf = async (el: React.ReactElement) => (await render(el, { plainText: true })).replace(/https?:\/\/\S+/g, "")

  await test("welcome email: names the plan, lists only that plan, one button, I voice, no dashes, no price", async () => {
    for (const plan of ["starter", "pro", "growth", "comped"] as const) {
      const el = React.createElement(W.default, { firstName: "Sarah", businessName: "Bright Smile Dental", plan })
      const html = await render(el)
      const text = await textOf(el)
      if (outDir) writeFileSync(join(outDir, `welcome-${plan}.html`), html)
      assert.ok(text.includes(W.welcomeHeadline(plan)), `${plan}: headline`)
      if (plan !== "comped") assert.ok(text.includes(`Your ${W.WELCOME_PLAN_NAME[plan]} plan is active.`))
      assert.equal((html.match(/href="https:\/\/alphaa\.app\/dashboard\?upgraded=true"/g) ?? []).length, 1, `${plan}: exactly one button into the app`)
      assert.ok(html.includes("https://alphaa.app/briefing/preferences"), `${plan}: preferences link`)
      assert.ok(html.includes("https://alphaa.app/apple-icon.png"), `${plan}: orb mark`)
      assert.ok(!html.includes("✦"), `${plan}: no sparkle`)
      assert.ok(!/[—–]/.test(text), `${plan}: no dashes`)
      assert.ok(!NO_WE.test(text), `${plan}: "I" voice, found "${text.match(NO_WE)?.[0]}"`)
      assert.ok(!/\$\s?\d/.test(text) && !/from \$/i.test(text), `${plan}: no price`)
      assert.ok(!/your agent is live/i.test(text))
      const steps = W.welcomeSteps(plan).map(([l, t]) => `${l} ${t}`).join(" ") + " " + W.welcomeJob(plan, "X")
      if (plan === "starter") {
        assert.ok(!/google listing|business profile|review|social|customer emails|lead tracking|\bads\b|autopilot/i.test(steps + W.welcomeApproval(plan)), "Starter is AI search only")
        assert.ok(/2 posts a month/.test(steps))
      } else {
        assert.ok(/Google listing/.test(steps) && /Social media/.test(steps) && /4 posts a month/.test(steps))
      }
      assert.equal(/\bads\b/i.test(W.welcomeSteps(plan).map(([l]) => l).join(" ")), plan === "growth", `${plan}: ads only on Growth`)
    }
  })

  await test("connect-Google reminder: plan-aware, orb, I voice, no dashes, no 'autopilot paused'", async () => {
    for (const [listing, second] of [[true, false], [true, true], [false, false], [false, true]] as const) {
      const el = React.createElement(ConnectGoogleNudgeEmail, { firstName: "James", businessName: "CoolAir Pro", isSecondNudge: second, listing })
      const html = await render(el)
      const text = await textOf(el)
      if (outDir) writeFileSync(join(outDir, `connect-nudge-${listing ? "pro" : "starter"}-${second ? 2 : 1}.html`), html)
      assert.ok(!html.includes("✦") && html.includes("/apple-icon.png"))
      assert.ok(!/[—–]/.test(text) && !NO_WE.test(text) && !/autopilot is paused/i.test(text))
      if (!listing) assert.ok(!/listing|reviews|Business Profile/i.test(text), "Starter: no Google listing promises")
    }
  })

  await test("every email renders with the orb mark where it has a header, no sparkle, no dash sign-off", async () => {
    const names = ["WelcomeEmail", "ConnectGoogleNudgeEmail", "WeekOneRecapEmail", "WeeklyReportEmail", "AuditResultsEmail", "PaymentFailureEmail", "ReconnectEmail", "WinEmail", "NurtureEmail", "BriefingEmail", "MonthlyRecapEmail"]
    for (const n of names) {
      const mod = (await import(`../src/emails/${n}`)) as { default: ((p: never) => React.ReactElement) & { PreviewProps?: object } }
      const el = React.createElement(mod.default as never, (mod.default.PreviewProps ?? {}) as never)
      const html = await render(el)
      if (outDir) writeFileSync(join(outDir, `${n}.html`), html)
      assert.ok(!html.includes("✦"), `${n}: sparkle`)
      assert.ok(!/— (Your AI Agent|Alphaa|Your AI agent)/.test(html), `${n}: dash sign-off`)
      if (/✦|<Mark \/>/.test(src(`src/emails/${n}.tsx`))) assert.ok(html.includes("/apple-icon.png"), `${n}: orb`)
      assert.ok(!/From \$99/.test(html), `${n}: price line`)
    }
  })

  // ── Purchase tracking ────────────────────────────────────────────────────────────────────
  await test("purchase = what was really charged, once per Checkout session", () => {
    assert.deepEqual(R.purchaseOf(paidSession, "pro", "month", 499), { sessionId: paidSession.id, plan: "pro", interval: "month", value: 499, currency: "USD" })
    // Yearly, local currency, the 50% extra-brand coupon: the session's own total wins over the list price.
    assert.deepEqual(R.purchaseOf({ ...paidSession, amount_total: 254500, currency: "usd" }, "pro", "year", 5090), { sessionId: paidSession.id, plan: "pro", interval: "year", value: 2545, currency: "USD" })
    assert.deepEqual(R.purchaseOf({ ...paidSession, amount_total: 8900, currency: "gbp" }, "starter", "month", 99).currency, "GBP")
    assert.equal(R.purchaseOf({ ...paidSession, amount_total: null }, "starter", "month", 99).value, 99)
    const p = R.purchaseOf(paidSession, "pro", "month", 499)
    assert.deepEqual(R.cleanPurchase({ ...p, tracked: false }), p)
    for (const bad of [null, {}, { ...p, value: "499" }, { ...p, currency: "usd" }, { ...p, sessionId: "" }]) assert.equal(R.cleanPurchase(bad), null)

    const ev = purchaseEvents(p)
    assert.equal(ev.ga4.name, "purchase")
    assert.equal(ev.ga4.params.transaction_id, paidSession.id)
    assert.equal(ev.ga4.params.value, 499)
    assert.equal(ev.ga4.params.currency, "USD")
    assert.equal(ev.ga4.params.items[0].item_id, "pro_monthly")
    assert.deepEqual(ev.meta.map((m) => m.name), ["Purchase", "Subscribe"])
    assert.ok(ev.meta.every((m) => m.params.value === 499 && m.params.currency === "USD" && m.eventId.startsWith(paidSession.id)))
    assert.equal(purchaseEvents({ ...p, plan: "starter", interval: "year", value: 1010 }).ga4.params.items[0].item_id, "starter_annual")
    const layout = src("src/app/(dashboard)/layout.tsx")
    assert.doesNotMatch(layout, /StartTrial|value: 99/)
    assert.match(layout, /<PurchaseTracker purchase=\{purchase\} \/>/)
  })

  console.log(`\n${passed} tests passed`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
