// Unit tests for "send from your own domain" (lib/email-campaigns/domain-rules.ts) and the
// Mailchimp / Klaviyo payload builders + parsers (lib/email-integrations/payloads.ts).
// No database, no network, no email. Run: RESEND_API_KEY=re_test npx tsx scripts/test-email-integrations.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { apexOf, cleanValue, dmarcRow, dnsRows, dnsText, findDmarc, parseSendingAddress, recommendedDomain, senderVerified, statusLine, type ResendRecord, type SenderDomain } from "../src/lib/email-campaigns/domain-rules"
import {
  KLAVIYO_KEY_RE, MERGE, klaviyoAssignTemplateBody, klaviyoCampaignBody, klaviyoError, klaviyoHeaders, klaviyoScheduleBody, klaviyoSendJobBody, klaviyoTemplateBody,
  mailchimpAuthUrl, mailchimpCampaignBody, mailchimpContentBody, mailchimpEditUrl, mailchimpError, mailchimpScheduleBody, mailchimpTokenBody, parseKlaviyoAccount,
  parseKlaviyoCampaign, parseKlaviyoLists, parseKlaviyoProfiles, parseMailchimpLists, parseMailchimpMembers, parseMailchimpMetadata, quarterHour, safeKlaviyoNext,
  scheduleProblem, type PushInput,
} from "../src/lib/email-integrations/payloads"
import { render } from "../src/lib/email-campaigns/render"

const F = JSON.parse(readFileSync(join(__dirname, "fixtures/email-integrations/fixtures.json"), "utf8"))
let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
  console.log(`ok - ${name}`)
}

test("address: own domain ok, free mail and our domains refused, junk refused", () => {
  const p = parseSendingAddress("  Hello@TheirBusiness.com ")
  assert.ok(p.ok && p.email === "hello@theirbusiness.com" && p.domain === "theirbusiness.com" && p.apex === "theirbusiness.com" && p.local === "hello")
  assert.equal(parseSendingAddress("owner@gmail.com").ok, false)
  assert.equal(parseSendingAddress("x@hotmail.ca").ok, false)
  assert.equal(parseSendingAddress("hi@alphaa.app").ok, false)
  assert.equal(parseSendingAddress("hi@mail.gigaboost.ai").ok, false)
  assert.equal(parseSendingAddress("not an email").ok, false)
  assert.equal(parseSendingAddress("a@b").ok, false)
})

test("apex + recommended subdomain (co.uk aware, typed subdomain kept)", () => {
  assert.equal(apexOf("mail.example.co.uk"), "example.co.uk")
  assert.equal(apexOf("shop.example.com"), "example.com")
  assert.equal(apexOf("example.ca"), "example.ca")
  assert.equal(recommendedDomain({ domain: "example.com", apex: "example.com" }), "mail.example.com")
  assert.equal(recommendedDomain({ domain: "news.example.com", apex: "example.com" }), "news.example.com")
})

test("dns rows from a real subdomain record set: hosts relative to the apex, fqdn, purposes, order", () => {
  const rows = dnsRows(F.resendSubdomain.records as ResendRecord[], "gigaboost.ai")
  assert.equal(rows.length, 4)
  assert.equal(rows[0].purpose, "dkim")
  assert.equal(rows[0].host, "resend._domainkey.mail")
  assert.equal(rows[0].fqdn, "resend._domainkey.mail.gigaboost.ai")
  const mx = rows.find((r) => r.type === "MX")!
  assert.equal(mx.host, "send.mail")
  assert.equal(mx.priority, 10)
  assert.equal(mx.purpose, "return")
  assert.equal(rows.find((r) => r.type === "TXT" && r.purpose === "spf")!.value, "v=spf1 include:amazonses.com ~all")
  assert.equal(rows.find((r) => r.type === "CNAME")!.label, "Bounce handling (CNAME)")
  assert.ok(rows.every((r) => r.status === "verified"))
  assert.ok(senderVerified({ status: F.resendSubdomain.status }))
})

test("dns rows from a create response: quotes stripped, receiving dropped, statuses kept, full names shortened", () => {
  const rows = dnsRows(F.resendCreate.records as ResendRecord[], "example.com")
  assert.equal(rows.length, 3) // Receiving MX is not used
  assert.equal(rows.find((r) => r.purpose === "spf")!.value, "v=spf1 include:amazonses.com ~all")
  assert.equal(rows.find((r) => r.purpose === "dkim")!.status, "pending")
  const full = dnsRows([{ record: "SPF", name: "send.mail.example.com", type: "TXT", value: "v=spf1 x", status: "weird" }], "example.com")
  assert.equal(full[0].host, "send.mail")
  assert.equal(full[0].status, "not_started")
  assert.equal(cleanValue('"abc"'), "abc")
})

test("dmarc: advice only when the apex has none; found among TXT chunks", () => {
  assert.equal(findDmarc([["v=spf1 -all"], ["v=DMARC1; ", "p=reject;"]]), "v=DMARC1; p=reject;")
  assert.equal(findDmarc([["google-site-verification=x"]]), null)
  const row = dmarcRow("example.com", null)!
  assert.ok(row.optional && row.host === "_dmarc" && row.value === "v=DMARC1; p=none;")
  assert.equal(dmarcRow("example.com", "v=DMARC1; p=none"), null)
})

test("status line + text for the web person", () => {
  const rows = dnsRows(F.resendCreate.records as ResendRecord[], "example.com")
  const s: SenderDomain = { replyTo: "hello@example.com", from: "hello@mail.example.com", domain: "mail.example.com", apex: "example.com", sub: true, domainId: "d", status: "pending", records: [...rows, dmarcRow("example.com", null)!], createdAt: "2026-11-28T00:00:00Z" }
  assert.match(statusLine(s), /3 of 3 still to show up/)
  assert.match(statusLine({ ...s, status: "verified" }), /Verified/)
  assert.doesNotMatch(statusLine(s), /[—–]/)
  const t = dnsText(s)
  assert.match(t, /Host \/ Name: send/)
  assert.match(t, /Priority: 10/)
  assert.match(t, /\(optional\)/)
  assert.ok(!senderVerified(s) && !senderVerified(null))
})

test("mailchimp: auth url, token body, metadata (host pinned to the dc), lists, members (subscribed only)", () => {
  const u = new URL(mailchimpAuthUrl("cid", "https://alphaa.app/api/email/connect/mailchimp/callback", "st"))
  assert.equal(u.host, "login.mailchimp.com")
  assert.equal(u.searchParams.get("response_type"), "code")
  assert.equal(u.searchParams.get("redirect_uri"), "https://alphaa.app/api/email/connect/mailchimp/callback")
  assert.equal(mailchimpTokenBody({ clientId: "a", clientSecret: "b", redirectUri: "r", code: "c" }).get("grant_type"), "authorization_code")
  const m = parseMailchimpMetadata(F.mailchimpMetadata)!
  assert.equal(m.apiBase, "https://us19.api.mailchimp.com/3.0")
  assert.equal(m.account, "Sample Bakery")
  assert.equal(parseMailchimpMetadata({ ...F.mailchimpMetadata, dc: "evil.com/x" }), null)
  const lists = parseMailchimpLists(F.mailchimpLists)
  assert.deepEqual(lists, [{ id: "a1b2c3d4e5", name: "Sample Bakery Customers", count: 412 }, { id: "f6g7h8i9j0", name: "Wholesale", count: 18 }])
  const mem = parseMailchimpMembers(F.mailchimpMembers, "2026-11-28T00:00:00Z")
  assert.deepEqual(mem.contacts.map((c) => [c.e, c.n, c.src]), [["jane.doe@example.com", "Jane Doe", "mailchimp"], ["sam@example.org", undefined, "mailchimp"]])
  assert.equal(mem.skipped, 3)
  assert.equal(mem.total, 5)
})

const input: PushInput = { subject: "Open Sundays from December", preview: "New hours", title: "Open Sundays from December (from Alphaa)", fromName: "Sample Bakery", fromEmail: "hello@sampleshop.com", replyTo: "hello@samplebakery.com", html: "<p>x</p>", text: "x", listId: "a1b2c3d4e5" }

test("mailchimp: campaign + content + schedule bodies, edit url, errors", () => {
  const b = mailchimpCampaignBody(input)
  assert.equal(b.type, "regular")
  assert.equal(b.recipients.list_id, "a1b2c3d4e5")
  assert.equal(b.settings.subject_line, input.subject)
  assert.equal(b.settings.reply_to, "hello@samplebakery.com")
  assert.deepEqual(mailchimpContentBody(input), { html: "<p>x</p>", plain_text: "x" })
  assert.equal(quarterHour("2026-12-01T15:01:30Z"), "2026-12-01T15:15:00Z")
  assert.equal(quarterHour("2026-12-01T15:15:00Z"), "2026-12-01T15:15:00Z")
  assert.deepEqual(mailchimpScheduleBody("2026-12-01T15:44:00Z"), { schedule_time: "2026-12-01T15:45:00Z" })
  assert.equal(mailchimpEditUrl("us19", 12345), "https://us19.admin.mailchimp.com/campaigns/edit?id=12345")
  assert.equal(mailchimpEditUrl("us19", "x"), null)
  assert.match(mailchimpError(F.mailchimpError), /^settings\.reply_to: This email address/)
})

test("klaviyo: key shape, headers, account, lists + safe paging, profiles (consent SUBSCRIBED, not suppressed)", () => {
  assert.ok(KLAVIYO_KEY_RE.test("pk_0123456789abcdef0123456789abcdef01"))
  assert.ok(!KLAVIYO_KEY_RE.test("sk_live_123"))
  const h = klaviyoHeaders("pk_x")
  assert.equal(h.Authorization, "Klaviyo-API-Key pk_x")
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(h.revision))
  const a = parseKlaviyoAccount(F.klaviyoAccounts)!
  assert.deepEqual(a, { id: "AbC123", account: "Sample Shop Inc.", fromEmail: "hello@sampleshop.com", fromName: "Sample Shop" })
  const l = parseKlaviyoLists(F.klaviyoLists)
  assert.equal(l.lists.length, 2)
  assert.ok(l.next?.startsWith("https://a.klaviyo.com/api/lists/"))
  assert.equal(safeKlaviyoNext("https://evil.example.com/api/lists"), null)
  assert.equal(safeKlaviyoNext("http://a.klaviyo.com/api/lists"), null)
  const p = parseKlaviyoProfiles(F.klaviyoProfiles, "2026-11-28T00:00:00Z")
  assert.deepEqual(p.contacts.map((c) => [c.e, c.n, c.src]), [["ana@example.com", "Ana Silva", "klaviyo"]])
  assert.equal(p.skipped, 4)
  assert.equal(p.next, null)
})

test("klaviyo: template, campaign (definition shape), assign, schedule, send job, errors", () => {
  const t = klaviyoTemplateBody(input)
  assert.equal(t.data.attributes.editor_type, "CODE")
  const c = klaviyoCampaignBody(input)
  assert.deepEqual(c.data.attributes.audiences.included, ["a1b2c3d4e5"])
  const msg = c.data.attributes["campaign-messages"].data[0].attributes.definition
  assert.equal(msg.channel, "email")
  assert.equal(msg.content.from_email, "hello@sampleshop.com")
  assert.equal(msg.content.reply_to_email, "hello@samplebakery.com")
  assert.deepEqual(parseKlaviyoCampaign(F.klaviyoCampaignCreated), { id: "01JCAMPAIGN", messageId: "01JMESSAGE" })
  assert.equal(klaviyoAssignTemplateBody("m", "t").data.relationships.template.data.id, "t")
  const s = klaviyoScheduleBody("01JCAMPAIGN", "2026-12-01T15:00:00.000Z")
  assert.equal(s.data.attributes.send_strategy.method, "static")
  assert.equal(s.data.attributes.send_strategy.datetime, "2026-12-01T15:00:00+00:00")
  assert.equal(klaviyoSendJobBody("01JCAMPAIGN").data.type, "campaign-send-job")
  assert.match(klaviyoError(F.klaviyoError), /not a verified sending address/)
})

test("schedule window: 20 minutes to 60 days", () => {
  const now = Date.parse("2026-11-28T12:00:00Z")
  assert.ok(scheduleProblem(undefined, now))
  assert.ok(scheduleProblem("2026-11-28T12:10:00Z", now))
  assert.equal(scheduleProblem("2026-11-28T13:00:00Z", now), null)
  assert.ok(scheduleProblem("2027-03-01T13:00:00Z", now))
  assert.ok(scheduleProblem("tomorrow", now))
})

test("rendered email for each platform carries its own merge tags + unsubscribe, and the address", () => {
  const c = { subject: "S", preview: "P", paragraphs: ["One.", "Two."], cta: { label: "See hours", url: "https://samplebakery.com" } }
  const s = { biz: "Sample Bakery", signOff: "Sample Bakery", replyTo: "hello@samplebakery.com", address: "1 Main St, Ottawa ON", city: "Ottawa" }
  for (const p of ["mailchimp", "klaviyo"] as const) {
    const { html, text } = render(c, s, {}, MERGE[p].unsub, { mergeHi: MERGE[p].hi })
    assert.ok(html.includes(MERGE[p].hi), `${p} greeting kept raw`)
    assert.ok(html.includes(`href="${MERGE[p].unsub}"`), `${p} unsubscribe link`)
    assert.ok(text.includes(MERGE[p].unsub))
    assert.ok(html.includes("1 Main St, Ottawa ON"))
  }
  const normal = render(c, s, { n: "Jane <b>" }, "https://x/u").html
  assert.ok(normal.includes("Hi Jane,"))
})

console.log(`\n${passed} passed`)
