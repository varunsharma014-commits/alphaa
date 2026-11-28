// Unit tests for the Google Ads manager link (agency-style access): request builders, parsers and
// owner messages, with a mocked fetch. Never calls Google, never sends an invitation.
// Run: npx tsx scripts/test-gads-manager.ts
import assert from "node:assert/strict"
import * as api from "../src/lib/gads/api"
import { ACCEPT_URL, findLink, formatCustomerId, inviteBody, linkErrorText, linkQuery, linkStatusBody, parseCustomerId, parseLinks, sendInvite, setLinkStatus } from "../src/lib/gads/manager-api"

type Call = { url: string; init: RequestInit }
function mockFetch(responses: unknown[], status = 200) {
  const calls: Call[] = []
  const impl: api.FetchLike = async (url, init) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(responses.shift()), { status, headers: { "Content-Type": "application/json" } })
  }
  return { calls, impl }
}
const headers = (c: Call) => c.init.headers as Record<string, string>
const json = (c: Call) => JSON.parse(String(c.init.body))
let passed = 0
async function test(name: string, fn: () => Promise<void> | void) { await fn(); passed++; console.log(`ok - ${name}`) }

const MGR = "6640836362"
const row = (client: string, linkId: string, status: string) => ({ customerClientLink: { resourceName: `customers/${MGR}/customerClientLinks/${client}~${linkId}`, clientCustomer: `customers/${client}`, managerLinkId: linkId, status } })

async function main() {
  await test("parseCustomerId: accepts the ways owners type it, refuses the rest", () => {
    assert.equal(parseCustomerId("123-456-7890"), "1234567890")
    assert.equal(parseCustomerId(" 123 456 7890 "), "1234567890")
    assert.equal(parseCustomerId("1234567890"), "1234567890")
    for (const bad of ["", "123-456-789", "12345678901", "abc-def-ghij", "123-456-7890x", "AW-1234567890", "customers/1234567890"]) assert.equal(parseCustomerId(bad), null, bad)
    assert.equal(formatCustomerId("1234567890"), "123-456-7890")
  })

  await test("inviteBody: one create operation, status PENDING, client as a resource name", () => {
    assert.deepEqual(inviteBody("123-456-7890"), { operation: { create: { clientCustomer: "customers/1234567890", status: "PENDING" } } })
    assert.equal(inviteBody("1234567890", true).validateOnly, true)
  })

  await test("sendInvite: POST on the MANAGER account with login-customer-id = manager", async () => {
    const m = mockFetch([{ result: { resourceName: `customers/${MGR}/customerClientLinks/1234567890~55` } }])
    const rn = await sendInvite(MGR, "1234567890", { token: "tok", fetchImpl: m.impl })
    assert.equal(rn, `customers/${MGR}/customerClientLinks/1234567890~55`)
    assert.equal(m.calls[0].url, `${api.GADS_BASE}/customers/${MGR}/customerClientLinks:mutate`)
    assert.equal(m.calls[0].init.method, "POST")
    assert.equal(headers(m.calls[0])["login-customer-id"], MGR)
    assert.equal(headers(m.calls[0]).Authorization, "Bearer tok")
    assert.equal(json(m.calls[0]).validateOnly, undefined)
  })

  await test("sendInvite dry run: validateOnly goes in the body", async () => {
    const m = mockFetch([{}])
    assert.equal(await sendInvite(MGR, "1234567890", { token: "t", fetchImpl: m.impl, validateOnly: true }), "")
    assert.equal(json(m.calls[0]).validateOnly, true)
  })

  await test("unlink / withdraw: update the link's status with a status mask", async () => {
    const rn = `customers/${MGR}/customerClientLinks/1234567890~55`
    assert.deepEqual(linkStatusBody(rn, "INACTIVE"), { operation: { update: { resourceName: rn, status: "INACTIVE" }, updateMask: "status" } })
    const m = mockFetch([{ result: { resourceName: rn } }])
    await setLinkStatus(MGR, rn, "CANCELED", { token: "t", fetchImpl: m.impl })
    assert.equal(json(m.calls[0]).operation.update.status, "CANCELED")
    assert.equal(headers(m.calls[0])["login-customer-id"], MGR)
  })

  await test("findLink: GAQL on the manager, filtered to the client", async () => {
    assert.match(linkQuery("123-456-7890"), /FROM customer_client_link WHERE customer_client_link\.client_customer = 'customers\/1234567890'$/)
    const m = mockFetch([[{ results: [row("1234567890", "55", "PENDING")] }]])
    const l = await findLink(MGR, "1234567890", { token: "t", fetchImpl: m.impl })
    assert.deepEqual(l, { resourceName: `customers/${MGR}/customerClientLinks/1234567890~55`, clientId: "1234567890", managerLinkId: "55", status: "PENDING" })
    assert.equal(m.calls[0].url, `${api.GADS_BASE}/customers/${MGR}/googleAds:searchStream`)
    assert.equal(headers(m.calls[0])["login-customer-id"], MGR)
  })

  await test("parseLinks: active beats pending beats ended; newest ended one wins; none = null", () => {
    assert.equal(parseLinks([]), null)
    assert.equal(parseLinks([row("1", "5", "REFUSED"), row("1", "9", "PENDING")])!.status, "PENDING")
    assert.equal(parseLinks([row("1", "9", "PENDING"), row("1", "5", "ACTIVE")])!.status, "ACTIVE")
    assert.equal(parseLinks([row("1", "5", "INACTIVE"), row("1", "9", "INACTIVE")])!.managerLinkId, "9")
    assert.equal(parseLinks([row("1", "5", "SOMETHING_NEW")])!.status, "UNKNOWN")
  })

  await test("linkErrorText: wrong id, already linked, already invited, manager, too many managers", () => {
    assert.match(linkErrorText(["requestError:INVALID_CUSTOMER_ID"])!, /doesn’t know that account ID/)
    assert.match(linkErrorText(["authenticationError:CUSTOMER_NOT_FOUND"])!, /doesn’t know that account ID/)
    assert.match(linkErrorText(["mutateError:RESOURCE_NOT_FOUND"])!, /doesn’t know that account ID/) // what Google really answers for an unknown id (probed 2026-11-29)
    assert.match(linkErrorText(["managerLinkError:ALREADY_MANAGED_BY_THIS_MANAGER"])!, /already linked/)
    assert.match(linkErrorText(["managerLinkError:ALREADY_INVITED_BY_THIS_MANAGER"])!, /already waiting/)
    assert.match(linkErrorText(["managerLinkError:ACCOUNTS_NOT_COMPATIBLE_FOR_LINKING"])!, /kind of account/)
    assert.match(linkErrorText(["managerLinkError:CLIENT_HAS_TOO_MANY_MANAGERS"])!, /most managers/)
    assert.match(linkErrorText(["managerLinkError:CANNOT_UNLINK_ACCOUNT_WITHOUT_ACTIVE_USER"])!, /nobody else can sign in/)
    assert.equal(linkErrorText(["quotaError:RESOURCE_EXHAUSTED"]), null)
  })

  await test("a Google error on the invitation surfaces its codes", async () => {
    const m = mockFetch([{ error: { code: 400, message: "bad", details: [{ errors: [{ errorCode: { managerLinkError: "ALREADY_INVITED_BY_THIS_MANAGER" }, message: "Already invited." }] }] } }], 400)
    await assert.rejects(sendInvite(MGR, "1234567890", { token: "t", fetchImpl: m.impl }), (e: unknown) => e instanceof api.GadsError && !!linkErrorText(e.codes))
  })

  await test("owner copy has no dashes; accept link is Google Ads", () => {
    const all = ["requestError:INVALID_CUSTOMER_ID", "managerLinkError:ALREADY_MANAGED_BY_THIS_MANAGER", "managerLinkError:ALREADY_INVITED_BY_THIS_MANAGER", "managerLinkError:ACCOUNTS_NOT_COMPATIBLE_FOR_LINKING", "managerLinkError:TOO_MANY_MANAGERS", "managerLinkError:TOO_MANY_INVITES", "managerLinkError:CANNOT_LINK_TO_SELF", "authorizationError:CUSTOMER_NOT_ENABLED", "managerLinkError:CANNOT_UNLINK_ACCOUNT_WITHOUT_ACTIVE_USER", "authorizationError:USER_PERMISSION_DENIED"]
    for (const c of all) assert.doesNotMatch(linkErrorText([c])!, /[—–]/, c)
    assert.ok(ACCEPT_URL.startsWith("https://ads.google.com/"))
  })

  console.log(`\n${passed} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
