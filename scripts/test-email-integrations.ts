// Unit tests for "send from your own domain" (lib/email-campaigns/domain-rules.ts) and the
// email platform payload builders + parsers (lib/email-integrations/payloads.ts + platforms/*).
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
import { PLATFORMS, PROVIDERS, PROVIDER_NAME, isProvider } from "../src/lib/email-integrations/types"
import * as CC from "../src/lib/email-integrations/platforms/constantcontact"
import * as BR from "../src/lib/email-integrations/platforms/brevo"
import * as ML from "../src/lib/email-integrations/platforms/mailerlite"
import * as AC from "../src/lib/email-integrations/platforms/activecampaign"
import * as KT from "../src/lib/email-integrations/platforms/kit"
import { kitHeaders } from "../src/lib/email-integrations/platforms/kit"
import {
  DAILY_CAP, REFUSAL, allowance, bigList, capLine, daysFor, effectiveMethod, estimateLine, gateMailbox, hourCap, hourKey, isConsumerDomain, mxHost, providerOf, record, sendsDirectly, trimWindow, usage, type SendWindow,
} from "../src/lib/email-mailbox/rules"
import { ACCOUNT_RE, WEBHOOK_EVENTS, accountUsable, authLinkBody, errorKind, parseAccount, parseSent, parseWebhook, sendBody, signFixture, verifySignature } from "../src/lib/email-mailbox/unipile"
import { readMailboxState, signMailboxState } from "../src/lib/email-mailbox/state-token"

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


// ── Business mailbox via Unipile (lib/email-mailbox) ────────────────────────

test("mailbox: consumer domains refused (exact + families), business domains pass", () => {
  for (const d of ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "hotmail.fr", "live.com", "msn.com", "yahoo.com", "yahoo.ca", "yahoo.co.jp", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.de", "gmx.net", "zohomail.com", "outlook.fr"]) assert.ok(isConsumerDomain(d), d)
  for (const d of ["samplebakery.com", "sampleclinic.ca", "zoho-partner.com", "mylive.com", "gmxsolutions.com"]) assert.ok(!isConsumerDomain(d), d)
})

test("mailbox: MX classification (Google Workspace, Microsoft 365, other, none)", () => {
  assert.equal(mxHost(F.mxGoogle), "google")
  assert.equal(mxHost(F.mxGoogleNew), "google")
  assert.equal(mxHost(F.mxMicrosoft), "microsoft")
  assert.equal(mxHost(F.mxOther), "other")
  assert.equal(mxHost([]), "none")
  assert.equal(mxHost(["evil.google.com.attacker.net"]), "other")
  assert.equal(providerOf("google"), "google")
  assert.equal(providerOf("outlook"), "microsoft")
  assert.equal(providerOf("imap"), null)
})

test("mailbox gate: business Google + Google MX ok; personal, wrong MX, IMAP, failed lookup refused with the owner sentence", () => {
  const g = parseAccount(F.unipileAccountGoogle)!
  const ok = gateMailbox({ email: g.email, provider: g.provider, mx: F.mxGoogle })
  assert.ok(ok.ok && ok.provider === "google" && ok.email === "hello@samplebakery.com" && ok.domain === "samplebakery.com")
  const ms = parseAccount(F.unipileAccountOutlook)!
  assert.ok(gateMailbox({ email: ms.email, provider: ms.provider, mx: F.mxMicrosoft }).ok)
  const cases: [Parameters<typeof gateMailbox>[0], string][] = [
    [{ email: parseAccount(F.unipileAccountGmail)!.email, provider: "google", mx: F.mxGoogle }, "consumer"],
    [{ email: "team@sampleclinic.ca", provider: "outlook", mx: F.mxGoogle }, "mx"],
    [{ email: "hello@samplebakery.com", provider: "google", mx: F.mxMicrosoft }, "mx"],
    [{ email: "hello@samplebakery.com", provider: "google", mx: F.mxOther }, "mx"],
    [{ email: "hello@samplebakery.com", provider: "google", mx: null }, "mx"],
    [{ email: "hello@samplebakery.com", provider: "imap", mx: F.mxGoogle }, "provider"],
    [{ email: null, provider: "google", mx: F.mxGoogle }, "no_address"],
    [{ email: "x@hotmail.co.uk", provider: "outlook", mx: F.mxMicrosoft }, "consumer"],
  ]
  for (const [input, reason] of cases) {
    const r = gateMailbox(input)
    assert.ok(!r.ok && r.reason === reason && r.error === REFUSAL, `${JSON.stringify(input)} → ${reason}`)
  }
  assert.equal(REFUSAL, "I can only send from a business email on your own domain (Google Workspace or Microsoft 365), not a personal Gmail or Outlook.")
})

test("pacing: hourly cap spreads the day, daily cap is a rolling 24 hours", () => {
  assert.equal(DAILY_CAP.google, 1500)
  assert.equal(DAILY_CAP.microsoft, 1000)
  assert.equal(hourCap("google"), 125)
  assert.equal(hourCap("microsoft"), 84)
  const t0 = Date.parse("2026-11-28T15:20:00Z")
  assert.deepEqual(allowance("google", [], t0), { now: 125, nextAt: null })
  let w: SendWindow = record([], t0, 125)
  const full = allowance("google", w, t0)
  assert.equal(full.now, 0)
  assert.equal(full.nextAt, Date.parse("2026-11-28T16:01:00Z"), "next clock hour + 1 min")
  assert.equal(allowance("google", w, Date.parse("2026-11-28T16:05:00Z")).now, 125)
  // A full day: 12 hours of 125 → waits until the oldest hour leaves the 24 hours.
  w = []
  for (let h = 0; h < 12; h++) w = record(w, Date.parse(`2026-11-28T${String(h).padStart(2, "0")}:10:00Z`), 125)
  const at = Date.parse("2026-11-28T13:30:00Z")
  assert.equal(usage(w, at).day, 1500)
  const day = allowance("google", w, at)
  assert.equal(day.now, 0)
  assert.equal(day.nextAt, Date.parse("2026-11-29T01:01:00Z"), "the 00:xx hour is fully 24h old at 01:00 next day")
  assert.equal(allowance("google", w, Date.parse("2026-11-29T00:30:00Z")).now, 0, "strictly rolling: 00:10 sends are not 24h old yet")
  assert.equal(allowance("google", w, Date.parse("2026-11-29T01:30:00Z")).now, 125)
  // Old buckets fall out; record adds to the current hour.
  assert.equal(trimWindow(w, Date.parse("2026-11-29T11:30:00Z")).length, 1)
  const w2 = record(record([], t0, 3), t0 + 60_000, 2)
  assert.deepEqual(w2, [{ h: hourKey(t0), n: 5 }])
  // Partial hour: room = hour cap minus what went this hour, never above what's left of the day.
  assert.equal(allowance("microsoft", record([], t0, 80), t0).now, 4)
  assert.equal(allowance("google", [{ h: "2026-11-28T03", n: 1450 }], t0).now, 50)
})

test("pacing: a 2,000 list on Google resumes across days and finishes; on Microsoft takes 2 days", () => {
  // Simulate the cron: every 10 minutes, send what allowance() lets through.
  for (const [p, days] of [["google", 2], ["microsoft", 2]] as const) {
    let w: SendWindow = []
    let left = 2000
    let t = Date.parse("2026-11-28T09:00:00Z")
    const end = t + 4 * 86_400_000
    while (left > 0 && t < end) {
      const a = allowance(p, w, t)
      const n = Math.min(a.now, left)
      if (n) { w = record(w, t, n); left -= n }
      assert.ok(usage(w, t).day <= DAILY_CAP[p], "never over the daily cap")
      assert.ok(usage(w, t).hour <= hourCap(p), "never over the hourly cap")
      t += 10 * 60_000
    }
    assert.equal(left, 0, `${p} finished`)
    assert.ok(t - Date.parse("2026-11-28T09:00:00Z") <= days * 86_400_000, `${p} within ${days} days`)
  }
})

test("estimate + cap lines + big list", () => {
  assert.equal(estimateLine(1200, "google", "hello@yourbusiness.com"), "Your 1,200 contacts go out over 1 day from hello@yourbusiness.com.")
  assert.equal(estimateLine(1800, "microsoft", "a@b.com"), "Your 1,800 contacts go out over 2 days from a@b.com.")
  assert.equal(estimateLine(40, "google", "a@b.com"), "Your 40 contacts go out within about an hour from a@b.com.")
  assert.equal(estimateLine(1, "google", "a@b.com"), "Your 1 contact goes out within about an hour from a@b.com.")
  assert.equal(estimateLine(0, "google", "a@b.com"), "Your emails go out from a@b.com, up to 1,500 a day.")
  assert.equal(capLine("google"), "Up to 1,500 a day, about 125 an hour, so your mailbox stays in good standing.")
  assert.equal(daysFor(3000, "microsoft"), 3)
  assert.equal(bigList(2000, "google"), false)
  assert.equal(bigList(3001, "microsoft"), true)
  assert.equal(bigList(3000, "microsoft"), false)
  assert.ok(!/[—–]/.test(estimateLine(5000, "google", "a@b.com") + capLine("microsoft")), "no dashes in owner copy")
})

test("which way it sends: the owner's pick wins, else the first ready; tools never send directly", () => {
  const none = { tool: false, mailbox: false, domain: false }
  assert.equal(effectiveMethod(null, none), null)
  assert.equal(effectiveMethod(undefined, { ...none, tool: true }), "tool")
  assert.equal(effectiveMethod(null, { tool: true, mailbox: true, domain: false }), "mailbox")
  assert.equal(effectiveMethod(null, { tool: true, mailbox: true, domain: true }), "domain")
  assert.equal(effectiveMethod("tool", { tool: true, mailbox: true, domain: true }), "tool")
  assert.equal(effectiveMethod("mailbox", none), "mailbox")
  assert.equal(sendsDirectly("tool", { mailbox: true, domain: true }), false)
  assert.equal(sendsDirectly("mailbox", { mailbox: false, domain: true }), false, "picked mailbox not ready = blocked, no fallback")
  assert.equal(sendsDirectly("mailbox", { mailbox: true, domain: false }), true)
  assert.equal(sendsDirectly("domain", { mailbox: true, domain: false }), false)
  assert.equal(sendsDirectly(null, { mailbox: true, domain: true }), false)
})

test("Unipile hosted auth link: Google + Outlook only, expiry, state, Outlook send scopes", () => {
  const now = Date.parse("2026-11-28T15:00:00Z")
  const b = authLinkBody({ redirectUri: "https://alphaa.app/api/email/mailbox/callback", state: "mb.s.t", now })
  assert.deepEqual(b.providers, ["google", "outlook"])
  assert.equal(b.expires_on, "2026-11-28T15:30:00.000Z")
  assert.equal(b.redirect_uri, "https://alphaa.app/api/email/mailbox/callback")
  assert.equal(b.state, "mb.s.t")
  assert.deepEqual(b.config.outlook.oauth_scope, ["Mail.Send", "Mail.ReadWrite"])
  assert.ok(!("domain" in b) && !("account_scope_id" in b))
  const c = authLinkBody({ redirectUri: "https://x", state: "s", domain: "connect.alphaa.app", scopeId: "scp_1", now })
  assert.equal(c.domain, "connect.alphaa.app")
  assert.equal(c.account_scope_id, "scp_1")
})

test("Unipile send body: one recipient, from = mailbox, html + plain text, List-Unsubscribe headers", () => {
  const b = sendBody({ from: { email: "hello@samplebakery.com", name: "Sample Bakery" }, to: { email: "jane@example.com", name: "Jane" }, subject: "S", html: "<p>h</p>", text: "t", unsubscribe: "https://alphaa.app/api/unsubscribe?t=abc" })
  assert.deepEqual(b.from, { email: "hello@samplebakery.com", display_name: "Sample Bakery" })
  assert.deepEqual(b.to, [{ email: "jane@example.com", display_name: "Jane" }])
  assert.equal(b.plain_text, "t")
  assert.deepEqual(b.custom_headers, [
    { name: "List-Unsubscribe", value: "<https://alphaa.app/api/unsubscribe?t=abc>" },
    { name: "List-Unsubscribe-Post", value: "List-Unsubscribe=One-Click" },
  ])
  assert.ok(!("cc" in b) && !("bcc" in b) && !("reply_to" in b) && !("tracking_options" in b), "no Cc/Bcc, no tracking")
  const nameless = sendBody({ from: { email: "a@b.com" }, to: { email: "c@d.com" }, subject: "S", html: "h", text: "t", unsubscribe: "u" })
  assert.deepEqual(nameless.to, [{ email: "c@d.com" }])
})

test("Unipile parsers: account, sent, error kinds", () => {
  const g = parseAccount(F.unipileAccountGoogle)!
  assert.equal(g.id, "acc_9f2kQ1x7")
  assert.ok(ACCOUNT_RE.test(g.id))
  assert.ok(!ACCOUNT_RE.test("acc_../x") && !ACCOUNT_RE.test("usr_1"))
  assert.equal(g.provider, "google")
  assert.equal(g.createdAt, "2026-11-28T15:00:10.000Z")
  assert.ok(accountUsable(g))
  assert.equal(accountUsable(parseAccount(F.unipileAccountOutlook)!), false)
  assert.equal(parseAccount({ object: "Account" }), null)
  assert.equal(parseAccount({ id: "acc_x1234", name: "Jane Doe", provider: "google" })!.email, null)
  assert.equal(parseSent(F.unipileEmailSent).id, "em_123abc")
  assert.equal(parseSent(F.unipileEmailSentNoId).id, null)
  assert.equal(errorKind(F.unipileError429.status, F.unipileError429.type), "limit")
  assert.equal(errorKind(401, "errors/disconnected_account"), "auth")
  assert.equal(errorKind(503, "provider/service_unavailable"), "temporary")
  assert.equal(errorKind(422, "provider/unprocessable_entity"), "rejected")
})

test("Unipile webhooks: signature (t.v0, 5 min window) and events", () => {
  const raw = JSON.stringify(F.unipileWebhookBounce)
  const t = 1_800_000_000
  const sig = signFixture("whsec_test", raw, t)
  assert.ok(verifySignature("whsec_test", sig, raw, t + 10))
  assert.ok(!verifySignature("whsec_test", sig, raw, t + 400), "stale")
  assert.ok(!verifySignature("whsec_other", sig, raw, t), "wrong secret")
  assert.ok(!verifySignature("whsec_test", sig, raw + " ", t), "body changed")
  assert.ok(!verifySignature("whsec_test", null, raw, t))
  assert.ok(!verifySignature("", sig, raw, t))
  const b = parseWebhook(F.unipileWebhookBounce)
  assert.ok(b.kind === "bounce" && b.accountId === "acc_9f2kQ1x7")
  assert.deepEqual(b.kind === "bounce" && b.addresses, ["gone@example.com", "bad@nowhere.org"])
  const a = parseWebhook(F.unipileWebhookAdded)
  assert.ok(a.kind === "added" && a.state === "mb.x.y")
  const d = parseWebhook(F.unipileWebhookDisconnected)
  assert.ok(d.kind === "account" && d.status === "broken")
  assert.equal(parseWebhook({ type: "email.new", account_id: "acc_x" }).kind, "ignore")
  assert.equal(parseWebhook({ type: "email.new.bounce" }).kind, "ignore")
  assert.ok(WEBHOOK_EVENTS.includes("email.new.bounce") && !(WEBHOOK_EVENTS as readonly string[]).includes("email.new"), "never subscribes to every new email")
})

test("mailbox sign-in state: signed, brand-bound, 1 hour, tamper-proof", () => {
  const now = Date.parse("2026-11-28T15:00:00Z")
  const s = signMailboxState("user_abc", now)
  assert.ok(s.startsWith("mb."))
  assert.deepEqual(readMailboxState(s, now + 60_000)?.u, "user_abc")
  assert.equal(readMailboxState(s, now + 61 * 60_000), null, "expired")
  const [tag, body, sig] = s.split(".")
  const forged = Buffer.from(JSON.stringify({ u: "user_other", n: "x", t: now })).toString("base64url")
  assert.equal(readMailboxState(`${tag}.${forged}.${sig}`, now), null)
  assert.equal(readMailboxState(`${tag}.${body}.x${sig.slice(1)}`, now), null)
  assert.equal(readMailboxState("garbage", now), null)
  assert.equal(readMailboxState(null, now), null)
})

// ── More email platforms (lib/email-integrations/platforms/*) ────────────────

const PF = JSON.parse(readFileSync(join(__dirname, "fixtures/email-integrations/platforms.json"), "utf8"))
const at = "2026-11-28T00:00:00Z"
const pin: PushInput = { ...input, listId: "2", senderId: "1", fromEmail: "hello@samplebakery.com" }

test("platform registry: 7 platforms, one name/mark each, HubSpot not offered", () => {
  assert.deepEqual([...PROVIDERS], ["mailchimp", "klaviyo", "constantcontact", "brevo", "mailerlite", "activecampaign", "kit"])
  for (const p of PROVIDERS) { assert.ok(PLATFORMS[p].name && PLATFORMS[p].mark.length <= 2, p); assert.ok(p in MERGE, p) }
  assert.equal(isProvider("hubspot"), false)
  assert.equal(PROVIDER_NAME.constantcontact, "Constant Contact")
})

test("rendered email: each new platform's merge tags; Constant Contact points to its own footer", () => {
  const c = { subject: "S", preview: "P", paragraphs: ["One."] }
  const s = { biz: "Sample Bakery", signOff: "Sample Bakery", replyTo: "hello@samplebakery.com", address: "1 Main St, Ottawa ON", city: "Ottawa" }
  for (const p of ["brevo", "mailerlite", "activecampaign", "kit"] as const) {
    const { html, text } = render(c, s, {}, MERGE[p].unsub, { mergeHi: MERGE[p].hi })
    assert.ok(html.includes(MERGE[p].hi), p)
    assert.ok(html.includes(`href="${MERGE[p].unsub}"`), `${p} unsubscribe`)
    assert.ok(text.includes(MERGE[p].unsub!))
  }
  const cc = render(c, s, {}, MERGE.constantcontact.unsub, { mergeHi: MERGE.constantcontact.hi })
  assert.ok(cc.html.includes('Hi [[FIRSTNAME OR "there"]],'))
  assert.ok(!cc.html.includes("href=\"null\"") && cc.html.includes("The unsubscribe link is at the very bottom."))
  assert.ok(cc.html.includes("1 Main St, Ottawa ON"))
})

test("constant contact: auth url (scopes, state), Basic token request, tokens with rotation + expiry", () => {
  const u = new URL(CC.ccAuthUrl("cid", "https://alphaa.app/api/email/connect/constantcontact/callback", "st"))
  assert.equal(u.origin + u.pathname, "https://authz.constantcontact.com/oauth2/default/v1/authorize")
  assert.equal(u.searchParams.get("scope"), "account_read contact_data campaign_data offline_access")
  assert.equal(u.searchParams.get("response_type"), "code")
  assert.equal(u.searchParams.get("state"), "st")
  const t = CC.ccTokenRequest({ clientId: "a", clientSecret: "b", code: "c", redirectUri: "r" })
  assert.equal(t.headers.Authorization, `Basic ${Buffer.from("a:b").toString("base64")}`)
  assert.equal(t.body.get("grant_type"), "authorization_code")
  assert.equal(CC.ccTokenRequest({ clientId: "a", clientSecret: "b", refreshToken: "rt" }).body.get("grant_type"), "refresh_token")
  const tok = CC.parseTokens(PF.ccToken, Date.parse(at))!
  assert.equal(tok.refresh, "rt_sample_1")
  assert.equal(tok.expiresAt, "2026-11-28T08:00:00.000Z")
  assert.ok(tok.scopes.includes("offline_access"))
  assert.equal(CC.parseTokens({}), null)
})

test("constant contact: account, confirmed senders only, lists + relative next link, contacts (implicit/explicit only)", () => {
  assert.deepEqual(CC.parseCcAccount(PF.ccAccount), { account: "Sample Bakery", email: "owner@samplebakery.com" })
  assert.deepEqual(CC.parseCcSenders(PF.ccEmails), [{ id: "1", email: "hello@samplebakery.com", name: null }])
  const l = CC.parseCcLists(PF.ccLists)
  assert.deepEqual(l.lists[0], { id: "04fe9a97-a579-43c5-bb1a-58ed29bf0a6a", name: "Customers", count: 412 })
  assert.equal(l.lists[1].count, null)
  assert.equal(l.next, "https://api.cc.email/v3/contact_lists?cursor=bGltaXQ9MSZuZXh0PTI=")
  const c = CC.parseCcContacts(PF.ccContacts, at)
  assert.deepEqual(c.contacts.map((x) => [x.e, x.n, x.src]), [["jane@example.com", "Jane Doe", "constantcontact"], ["sam@example.org", "Sam", "constantcontact"]])
  assert.equal(c.skipped, 4)
  assert.equal(c.next, null, "absolute / foreign next links are ignored")
})

test("constant contact: campaign body (custom code, tracking image, unique name), list update, schedule, errors", () => {
  const b = CC.ccCampaignBody({ ...pin, html: "<html><body><p>x ${y} [#z]</p></body></html>" }, Date.parse("2026-11-28T10:30:00Z"))
  assert.ok(b.name.endsWith("2026-11-28 10:30") && b.name.length <= 80)
  const a = b.email_campaign_activities[0]
  assert.equal(a.format_type, 5)
  assert.equal(a.from_email, "hello@samplebakery.com")
  assert.equal(a.reply_to_email, "hello@samplebakery.com")
  assert.ok(a.html_content.includes("[[trackingImage]]</body>"))
  assert.ok(!a.html_content.includes("${") && !a.html_content.includes("[#"))
  assert.deepEqual(CC.parseCcCampaign(PF.ccCreated), { id: "2a5b7d6e-0000-4000-8000-00000000000a", activityId: "act-primary-1" })
  const up = CC.ccActivityUpdateBody(pin)
  assert.deepEqual(up.contact_list_ids, ["2"])
  assert.equal(up.subject, pin.subject)
  assert.deepEqual(CC.ccScheduleBody("2026-12-01T15:00:00.000Z"), { scheduled_date: "2026-12-01T15:00:00Z" })
  assert.notEqual(CC.ccScheduleBody("2026-12-01T15:00:00Z").scheduled_date, "0")
  assert.match(CC.ccError(PF.ccError), /confirmed account email/)
})

test("brevo: key shape, account, active senders, lists (uniqueSubscribers), contacts skip blocklisted / list unsubscribed / consent", () => {
  assert.ok(BR.BREVO_KEY_RE.test("xkeysib-0123456789abcdef0123456789abcdef-AbCdEf"))
  assert.ok(!BR.BREVO_KEY_RE.test("pk_123"))
  assert.equal(BR.brevoHeaders("k")["api-key"], "k")
  assert.deepEqual(BR.parseBrevoAccount(PF.brevoAccount), { account: "Sample Bakery", email: "owner@samplebakery.com" })
  assert.deepEqual(BR.parseBrevoSenders(PF.brevoSenders), [{ id: "1", email: "hello@samplebakery.com", name: "Sample Bakery" }])
  const l = BR.parseBrevoLists(PF.brevoLists)
  assert.deepEqual(l.lists[0], { id: "2", name: "Newsletter", count: 412 })
  assert.equal(l.total, 2)
  const c = BR.parseBrevoContacts(PF.brevoContacts, "2", at)
  assert.deepEqual(c.contacts.map((x) => [x.e, x.n]), [["jane@example.com", "Jane Doe"], ["sam@example.org", "Sam"]])
  assert.equal(c.skipped, 3)
})

test("brevo: draft campaign body (sender by id, list, no scheduledAt), schedule body, errors", () => {
  const b = BR.brevoCampaignBody(pin)
  assert.deepEqual(b.sender, { name: "Sample Bakery", id: 1 })
  assert.ok(!("email" in b.sender))
  assert.deepEqual(b.recipients, { listIds: [2] })
  assert.equal(b.previewText, pin.preview)
  assert.equal(b.replyTo, pin.replyTo)
  assert.ok(!("scheduledAt" in b), "no scheduledAt = a draft")
  assert.deepEqual(BR.brevoScheduleBody("2026-12-01T15:00:00.000Z"), { scheduledAt: "2026-12-01T15:00:00Z" })
  assert.match(BR.brevoError(PF.brevoError), /inactive/)
})

test("mailerlite: groups, active subscribers + cursor, campaign body, UTC zone, schedule (never instant), errors", () => {
  const g = ML.parseMlGroups(PF.mlGroups)
  assert.deepEqual(g.lists[0], { id: "1234567890", name: "Customers", count: 412 })
  assert.equal(g.lastPage, 1)
  const s = ML.parseMlSubscribers(PF.mlSubscribers, at)
  assert.deepEqual(s.contacts.map((x) => [x.e, x.n, x.src]), [["jane@example.com", "Jane Doe", "mailerlite"]])
  assert.equal(s.skipped, 2)
  assert.ok(s.next?.startsWith("eyJ"))
  const b = ML.mlCampaignBody({ ...pin, listId: "1234567890" })
  assert.equal(b.type, "regular")
  assert.deepEqual(b.groups, ["1234567890"])
  assert.equal(b.emails[0].from, "hello@samplebakery.com")
  assert.equal(b.emails[0].content, pin.html)
  assert.deepEqual(ML.parseMlCampaign(PF.mlCampaign), { id: "998877", canSchedule: true })
  assert.equal(ML.mlUtcZone(PF.mlTimezones), 74)
  assert.equal(ML.mlUtcZone({ data: [] }), null)
  const sch = ML.mlScheduleBody("2026-12-01T15:05:00.000Z", 74)
  assert.deepEqual(sch, { delivery: "scheduled", schedule: { date: "2026-12-01", hours: "15", minutes: "05", timezone_id: 74 } })
  assert.match(ML.mlError(PF.mlError), /^emails\.0\.from: The from email must be verified/)
})

test("activecampaign: API URL pinned to their hosts, user, lists, contacts (status=1), message/campaign/edit/link bodies, schedule", () => {
  assert.equal(AC.acBase("https://SampleBakery.api-us1.com/"), "https://samplebakery.api-us1.com")
  assert.equal(AC.acBase("https://samplebakery.api-us1.com/api/3"), "https://samplebakery.api-us1.com")
  assert.equal(AC.acBase("https://samplebakery.activehosted.com"), "https://samplebakery.activehosted.com")
  for (const bad of ["http://x.api-us1.com", "https://evil.com", "https://x.api-us1.com.evil.com", "https://a@x.api-us1.com", "https://169.254.169.254"]) assert.equal(AC.acBase(bad), null, bad)
  assert.equal(AC.acEditUrl("https://samplebakery.api-us1.com"), "https://samplebakery.activehosted.com/app/campaigns")
  assert.equal(AC.acHeaders("k")["Api-Token"], "k")
  assert.deepEqual(AC.parseAcUser(PF.acUser), { account: "Sam Baker", email: "sam@samplebakery.com" })
  assert.deepEqual(AC.parseAcLists(PF.acLists).lists, [{ id: "1", name: "Customers", count: 412 }])
  const c = AC.parseAcContacts(PF.acContacts, at)
  assert.deepEqual(c.contacts.map((x) => x.e), ["jane@example.com"])
  assert.equal(c.skipped, 1)
  assert.match(AC.acContactsPath("1", 100), /listid=1&status=1&limit=100&offset=100$/)
  const m = AC.acMessageBody(pin).message
  assert.equal(m.format, "html")
  assert.equal(m.fromemail, "hello@samplebakery.com")
  assert.equal(m.reply2, pin.replyTo)
  assert.ok(!("htmlconstructor" in m), "v3 rejects extra properties")
  assert.deepEqual(AC.acCampaignBody(pin), { name: pin.title, type: "single", canSplitContent: false })
  assert.deepEqual(AC.acEditBody(pin).listIds, [2])
  assert.deepEqual(AC.acCampaignMessageBody("77", "41"), { campaignMessage: { campaignid: 77, messageid: 41, percentage: 100 } })
  assert.equal(AC.parseAcId(PF.acMessage, "message"), "41")
  assert.equal(AC.parseAcId(PF.acCampaign), "77")
  assert.equal(AC.parseAcId(PF.acCampaignMessage, "campaignMessage"), "5")
  assert.deepEqual(AC.acScheduleBody("2026-12-01T15:00:00.000Z"), { scheduledDate: "2026-12-01T15:00:00+00:00" })
  assert.equal(AC.acEnabled(PF.acEnableOk), true)
  assert.equal(AC.acEnabled(PF.acEnableNo), false, "a 200 with succeeded 0 is a refusal")
  assert.match(AC.acError(PF.acError), /fromemail must be a valid/)
})

test("kit: account + verified senders (default first), tags + cursor, active subscribers only, draft broadcast, schedule", () => {
  const a = KT.parseKitAccount(PF.kitAccount)!
  assert.equal(a.account, "Sample Bakery")
  assert.deepEqual(a.senders.map((s) => s.email), ["hello@samplebakery.com", "old@samplebakery.com"])
  const t = KT.parseKitTags(PF.kitTags)
  assert.deepEqual(t.lists, [{ id: "101", name: "Customers", count: 412 }])
  assert.equal(t.next, "WzEwMV0=")
  const s = KT.parseKitSubscribers(PF.kitSubscribers, at)
  assert.deepEqual(s.contacts.map((x) => [x.e, x.n, x.src]), [["jane@example.com", "Jane", "kit"]])
  assert.equal(s.skipped, 2)
  assert.equal(s.next, null)
  const b = KT.kitBroadcastBody({ ...pin, listId: "101" }, Date.parse(at))
  assert.equal(b.send_at, null, "send_at null = draft")
  assert.equal(b.public, false)
  assert.deepEqual(b.subscriber_filter, [{ all: [{ type: "tag", ids: [101] }] }])
  assert.equal(b.email_address, "hello@samplebakery.com")
  assert.equal(KT.parseKitBroadcast(PF.kitBroadcast), "555")
  assert.deepEqual(KT.kitScheduleBody("2026-12-01T15:00:00.000Z"), { public: true, send_at: "2026-12-01T15:00:00Z" })
  assert.equal(KT.kitError(PF.kitError), "Email template not found")
  assert.equal(kitHeaders("k")["X-Kit-Api-Key"], "k")
})

console.log(`\n${passed} passed`)
