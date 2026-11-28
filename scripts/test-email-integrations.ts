// Unit tests for the
// email platform payload builders + parsers (lib/email-integrations/payloads.ts + platforms/*).
// No database, no network, no email. Run: RESEND_API_KEY=re_test npx tsx scripts/test-email-integrations.ts
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  KLAVIYO_KEY_RE, MERGE, klaviyoAssignTemplateBody, klaviyoCampaignBody, klaviyoError, klaviyoHeaders, klaviyoScheduleBody, klaviyoSendJobBody, klaviyoTemplateBody,
  mailchimpAuthUrl, mailchimpCampaignBody, mailchimpContentBody, mailchimpEditUrl, mailchimpError, mailchimpScheduleBody, mailchimpTokenBody, parseKlaviyoAccount,
  parseKlaviyoCampaign, parseKlaviyoLists, parseMailchimpLists, parseMailchimpMetadata, quarterHour, safeKlaviyoNext,
  scheduleProblem, type PushInput,
} from "../src/lib/email-integrations/payloads"
import { REPLY_UNSUB, render } from "../src/lib/email-campaigns/render"
import { PLATFORMS, PROVIDERS, PROVIDER_NAME, isProvider } from "../src/lib/email-integrations/types"
import * as CC from "../src/lib/email-integrations/platforms/constantcontact"
import * as BR from "../src/lib/email-integrations/platforms/brevo"
import * as ML from "../src/lib/email-integrations/platforms/mailerlite"
import * as AC from "../src/lib/email-integrations/platforms/activecampaign"
import * as KT from "../src/lib/email-integrations/platforms/kit"
import { kitHeaders } from "../src/lib/email-integrations/platforms/kit"

const F = JSON.parse(readFileSync(join(__dirname, "fixtures/email-integrations/fixtures.json"), "utf8"))
let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
  console.log(`ok - ${name}`)
}

test("mailchimp: auth url, token body, metadata (host pinned to the dc), lists", () => {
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

test("klaviyo: key shape, headers, account, lists + safe paging", () => {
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

test("copy / download version (no platform): Hi there, the address, reply to unsubscribe, no link", () => {
  const c = { subject: "S", preview: "P", paragraphs: ["One."] }
  const s = { biz: "Sample Bakery", signOff: "Sample Bakery", replyTo: "", address: "1 Main St, Ottawa ON", city: "Ottawa" }
  const { html, text } = render(c, s, {}, "reply")
  assert.ok(html.includes("Hi there,"))
  assert.ok(html.includes("1 Main St, Ottawa ON") && text.includes("1 Main St, Ottawa ON"))
  assert.ok(html.includes("unsubscribe") && text.includes(REPLY_UNSUB))
  assert.ok(!/href="reply"/.test(html), "never a fake link")
  assert.ok(!/[–—]/.test(REPLY_UNSUB), "no dashes in owner copy")
})

test("hand-off only: no sending code paths are left (mailbox, own domain, Resend batch)", () => {
  const root = join(__dirname, "..", "src")
  for (const gone of ["lib/email-mailbox", "lib/email-campaigns/send.ts", "lib/email-campaigns/domain.ts", "app/api/webhooks/unipile", "app/api/webhooks/resend", "app/api/email/domain", "app/api/email/mailbox"]) {
    assert.ok(!existsSync(join(root, gone)), `${gone} should be gone`)
  }
})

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

test("constant contact: account, confirmed senders only, lists + relative next link", () => {
  assert.deepEqual(CC.parseCcAccount(PF.ccAccount), { account: "Sample Bakery", email: "owner@samplebakery.com" })
  assert.deepEqual(CC.parseCcSenders(PF.ccEmails), [{ id: "1", email: "hello@samplebakery.com", name: null }])
  const l = CC.parseCcLists(PF.ccLists)
  assert.deepEqual(l.lists[0], { id: "04fe9a97-a579-43c5-bb1a-58ed29bf0a6a", name: "Customers", count: 412 })
  assert.equal(l.lists[1].count, null)
  assert.equal(l.next, "https://api.cc.email/v3/contact_lists?cursor=bGltaXQ9MSZuZXh0PTI=")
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

test("brevo: key shape, account, active senders, lists (uniqueSubscribers)", () => {
  assert.ok(BR.BREVO_KEY_RE.test("xkeysib-0123456789abcdef0123456789abcdef-AbCdEf"))
  assert.ok(!BR.BREVO_KEY_RE.test("pk_123"))
  assert.equal(BR.brevoHeaders("k")["api-key"], "k")
  assert.deepEqual(BR.parseBrevoAccount(PF.brevoAccount), { account: "Sample Bakery", email: "owner@samplebakery.com" })
  assert.deepEqual(BR.parseBrevoSenders(PF.brevoSenders), [{ id: "1", email: "hello@samplebakery.com", name: "Sample Bakery" }])
  const l = BR.parseBrevoLists(PF.brevoLists)
  assert.deepEqual(l.lists[0], { id: "2", name: "Newsletter", count: 412 })
  assert.equal(l.total, 2)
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

test("mailerlite: groups, campaign body, UTC zone, schedule (never instant), errors", () => {
  const g = ML.parseMlGroups(PF.mlGroups)
  assert.deepEqual(g.lists[0], { id: "1234567890", name: "Customers", count: 412 })
  assert.equal(g.lastPage, 1)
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

test("activecampaign: API URL pinned to their hosts, user, lists, message/campaign/edit/link bodies, schedule", () => {
  assert.equal(AC.acBase("https://SampleBakery.api-us1.com/"), "https://samplebakery.api-us1.com")
  assert.equal(AC.acBase("https://samplebakery.api-us1.com/api/3"), "https://samplebakery.api-us1.com")
  assert.equal(AC.acBase("https://samplebakery.activehosted.com"), "https://samplebakery.activehosted.com")
  for (const bad of ["http://x.api-us1.com", "https://evil.com", "https://x.api-us1.com.evil.com", "https://a@x.api-us1.com", "https://169.254.169.254"]) assert.equal(AC.acBase(bad), null, bad)
  assert.equal(AC.acEditUrl("https://samplebakery.api-us1.com"), "https://samplebakery.activehosted.com/app/campaigns")
  assert.equal(AC.acHeaders("k")["Api-Token"], "k")
  assert.deepEqual(AC.parseAcUser(PF.acUser), { account: "Sam Baker", email: "sam@samplebakery.com" })
  assert.deepEqual(AC.parseAcLists(PF.acLists).lists, [{ id: "1", name: "Customers", count: 412 }])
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

test("kit: account + verified senders (default first), tags + cursor, draft broadcast, schedule", () => {
  const a = KT.parseKitAccount(PF.kitAccount)!
  assert.equal(a.account, "Sample Bakery")
  assert.deepEqual(a.senders.map((s) => s.email), ["hello@samplebakery.com", "old@samplebakery.com"])
  const t = KT.parseKitTags(PF.kitTags)
  assert.deepEqual(t.lists, [{ id: "101", name: "Customers", count: 412 }])
  assert.equal(t.next, "WzEwMV0=")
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
