// The shared email checks on a customer's email. Offline, no network, no DB.   npx tsx scripts/test-email-os.ts
import assert from "node:assert/strict"
import { ALL_CODES } from "../src/lib/email-os/email-os-core.mjs"
import { clientVerdict, draftProblem, gateClientEmail } from "../src/lib/email-os/client"
import { preflight } from "../src/lib/email-campaigns/preflight"

const ok = { subject: "Your spring tune-up slots", preview: "Three open days before the rush", paragraphs: ["We have three open days in March for tune-ups.", "Pick the one that suits you."], cta: { label: "Book a day", url: "https://acme.com/book" } }
const me = { businessName: "ACME Garage", fromEmail: "sam@acme.com", replyTo: "sam@acme.com", address: "1 Main St, Ottawa, ON" }
const stops = (over: object, setup = me) => clientVerdict({ ...ok, ...over }, setup).stop.length

;(async () => {
  assert.equal(ALL_CODES.length, 22)
  assert.deepEqual(clientVerdict(ok, me), { stop: [], advise: [] }, JSON.stringify(gateClientEmail(ok, me).results.filter((r) => !r.pass)))
  assert.deepEqual(clientVerdict(ok, { businessName: "Acme" }).stop, []) // the platform's default sender
  assert.equal(draftProblem(ok, "ACME Garage"), null)
  for (const [name, bad] of Object.entries({
    fakeReply: { subject: "Re: your spring tune-up" }, blankTag: { paragraphs: ["Hi {FirstName}, your car is ready."] }, shortener: { cta: { label: "Book", url: "https://bit.ly/x" } },
    bait: { cta: { label: "See the menu", url: "https://acme.com/checkout" } }, winnie: { paragraphs: ["Written by Agent Winnie for you."] }, season: { subject: "Our Halloween tune-up", preview: "Christmas prices" },
  })) if (name !== "season") assert.ok(stops(bad) > 0, name)
  assert.ok(stops({}, { ...me, fromEmail: "noreply@acme.com" }) > 0, "no-reply")
  assert.equal(draftProblem({ ...ok, preview: "Spring tune-up slots are open" }, "Acme"), "ERR_EMAIL_PREVIEW_ECHO")
  // Prices, weekends and phrasing are the owner's call: advice at most, never a stop.
  assert.equal(stops({ paragraphs: ["Tune-ups are $49 until Friday 5pm."] }), 0)
  const sat = clientVerdict(ok, { ...me, sendAt: "2030-01-05T15:00:00Z" }); assert.equal(sat.stop.length, 0); assert.ok(sat.advise.length)
  const o = { fromName: "ACME Garage", fromEmail: "sam@acme.com", siteUrl: "acme.com", businessName: "ACME Garage", resolver: async () => ["v=spf1 -all"] }
  assert.equal((await preflight(ok, o)).block, null)
  assert.match((await preflight({ ...ok, subject: "Re: your tune-up" }, o)).block ?? "", /mislead/)
  console.log("email-os: all checks passed")
})().catch((e) => { console.error(e); process.exit(1) })
