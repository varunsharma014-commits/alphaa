// Approve everything from the weekly email (2026-11-30): signed links for social posts, customer
// emails and the ONE "Approve this week's plan" link, beside review replies, Google posts and
// website posts. Pure: tokens, which plan items a link covers, and the email templates' buttons.
//   npx tsx scripts/test-approve-links.ts
import assert from "node:assert/strict"
import React from "react"
import { readFileSync } from "node:fs"
import { join } from "node:path"

process.env.CRON_SECRET ||= "test-secret-test-secret-123456"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none" // pure tests never connect
process.env.RESEND_API_KEY ||= "re_test"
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

async function main() {
  const { makeApproveToken, readApproveToken, approveUrl, LINK_KINDS } = await import("../src/lib/approve-token")
  const { planTargets } = await import("../src/lib/workspace/plan-targets")
  const { render } = await import("@react-email/components")
  const { default: BriefingEmail } = await import("../src/emails/BriefingEmail")
  const { default: BriefingDigestEmail } = await import("../src/emails/BriefingDigestEmail")
  const { digestSection } = await import("../src/lib/agent/briefing-digest")

  await test("a link names one brand, one kind and one item; every kind round-trips", () => {
    assert.deepEqual([...LINK_KINDS], ["review", "gbp", "post", "social", "email", "plan"])
    for (const k of LINK_KINDS) {
      const c = readApproveToken(makeApproveToken("brand_1", k, "item_12345")!)
      assert.ok(c, k)
      assert.equal(c!.u, "brand_1")
      assert.equal(c!.k, k)
      assert.equal(c!.i, "item_12345")
      assert.equal(c!.m, undefined, "an owner link names no member")
    }
    assert.equal(readApproveToken(makeApproveToken("brand_1", "social", "soc_1", "member_9")!)!.m, "member_9")
    assert.match(approveUrl("brand_1", "plan", "run_12345")!, /\/approve\?t=/)
  })
  await test("a link can't be turned into another kind, item or brand, and unknown kinds are refused", () => {
    const t = makeApproveToken("brand_1", "social", "soc_12345")!
    const [payload, mac] = t.split(".")
    const claim = JSON.parse(Buffer.from(payload, "base64url").toString())
    for (const change of [{ k: "plan" }, { i: "other_item" }, { u: "brand_2" }, { e: claim.e + 1 }]) {
      const forged = Buffer.from(JSON.stringify({ ...claim, ...change })).toString("base64url")
      assert.equal(readApproveToken(`${forged}.${mac}`), null, JSON.stringify(change))
    }
    assert.equal(readApproveToken(makeApproveToken("brand_1", "ads" as never, "x_12345")!), null)
    assert.equal(readApproveToken("a.b"), null)
  })
  await test("the POST refuses a token used for a different kind or item (route source)", () => {
    const src = readFileSync(join(__dirname, "../src/app/api/agent/approve/route.ts"), "utf8")
    assert.ok(src.includes("c.k !== input.kind || c.i !== input.id"), "the token's kind and item must match the request")
    assert.ok(/kind === "plan"[\s\S]{0,400}can\(actor, "publish"\)/.test(src), "a member needs publish rights for the plan")
    assert.ok(src.includes("goLive(userId, input.kind, input.id, actor)"), "a reviewer's link approves for a publisher")
    const page = readFileSync(join(__dirname, "../src/app/approve/page.tsx"), "utf8")
    assert.ok(!/approveItem|approvePlan|scheduleMade|pushCampaign/.test(page), "opening the page (a GET) approves nothing")
  })
  await test("the plan link covers only pieces still waiting for an OK", () => {
    const items = [
      { kind: "social", day: "Tuesday", title: "S1", why: "", status: "ready", socialId: "soc_1", socialStatus: "draft" },
      { kind: "social", day: "Thursday", title: "S2", why: "", status: "scheduled", socialId: "soc_2", socialStatus: "scheduled" },
      { kind: "google", day: "Monday", title: "G1", why: "", status: "ready", postId: "gbp_1" },
      { kind: "google", day: "Friday", title: "G2", why: "", status: "scheduled", postId: "gbp_2" },
      { kind: "blog", day: "Wednesday", title: "B1", why: "", status: "ready", draftId: "site_1" },
      { kind: "blog", day: "Wednesday", title: "B2", why: "", status: "published", draftId: "site_2" },
      { kind: "blog", day: "Wednesday", title: "B3", why: "", status: "failed" },
    ] as never
    assert.deepEqual(planTargets({ items }), [{ kind: "social", id: "soc_1", title: "S1" }, { kind: "gbp", id: "gbp_1", title: "G1" }, { kind: "site", id: "site_1", title: "B1" }])
    assert.deepEqual(planTargets({ items: [] }), [])
  })

  const base = {
    firstName: "Maria", brand: "Bright Smile Dental", lead: "I got 2 things done.", headline: "h", lights: [], ledger: [], dashboardUrl: "https://alphaa.app/briefing",
    inbox: [
      { needsOk: true, title: "A post for Facebook and Instagram", text: "Winter tune ups are open.", approveUrl: "https://alphaa.app/approve?t=social", approveLabel: "Approve it", openUrl: "https://alphaa.app/dashboard/social", openLabel: "Open Alphaa" },
      { needsOk: true, title: "This month’s email to your customers: “Winter”", text: "Hi there.", approveUrl: "https://alphaa.app/approve?t=email", approveLabel: "Put it in my email platform", openUrl: "https://alphaa.app/dashboard/email", openLabel: "Open Alphaa" },
      { needsOk: true, title: "Dan left you a 5-star review. Here’s my reply:", text: "Thank you, Dan.", approveUrl: "https://alphaa.app/approve?t=review", openUrl: "https://alphaa.app/briefing", openLabel: "Open Alphaa" },
    ],
  }
  await test("the briefing shows the right button per kind and ONE plan link; a quiet week shows no plan", async () => {
    const html = await render(React.createElement(BriefingEmail, { ...base, weekPlan: { url: "https://alphaa.app/approve?t=plan", count: 4, summary: "3 social posts and 1 Google post" } }))
    assert.equal(html.split("approve?t=plan").length - 1, 1, "one plan link")
    assert.ok(html.includes("Approve this week’s plan"))
    assert.ok(html.includes("Approve it") && html.includes("Put it in my email platform"))
    assert.ok(/approve\?t=review[^>]*>(?:<[^>]+>)*Approve &amp; publish/.test(html.replace(/\s+/g, " ")) || html.includes("Approve &amp; publish"), "review replies keep Approve & publish")
    assert.ok(!/Put it in my email platform[\s\S]{0,40}publish/i.test(html), "a customer email is never called published")
    const none = await render(React.createElement(BriefingEmail, { ...base, weekPlan: null }))
    assert.ok(!none.includes("Approve this week’s plan"))
    const quiet = await render(React.createElement(BriefingEmail, { ...base, quiet: true, weekPlan: { url: "https://alphaa.app/approve?t=plan", count: 4, summary: "x" } }))
    assert.ok(!quiet.includes("approve?t=plan"))
  })
  await test("the digest carries each brand's own plan link and button words", async () => {
    const built = { ...base, weekPlan: { url: "https://alphaa.app/approve?t=planA", count: 2, summary: "2 social posts" }, week: { brandId: "a", brand: "Bright Smile Dental", done: 2, needsOk: 3, everChecked: true } } as never
    const s = digestSection(built)
    assert.equal(s.weekPlan?.url, "https://alphaa.app/approve?t=planA")
    assert.equal(s.top?.approveLabel, "Approve it")
    const html = await render(React.createElement(BriefingDigestEmail, { firstName: "Maria", preview: "p", intro: "i", sections: [s, { ...s, brand: "Other", weekPlan: null }], dashboardUrl: "https://alphaa.app/briefing" }))
    assert.equal(html.split("approve?t=planA").length - 1, 1)
  })

  console.log(`\n${passed} passed`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
