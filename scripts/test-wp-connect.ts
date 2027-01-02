// WordPress connect link safety (plugin 1.8.0): codes last 10 minutes, a used code is stored only
// as a hash, the code travels over https only, and the account shown before the click is masked.
// Also checks the plugin's version is the same everywhere. Pure: no database, no network.
//   npx tsx scripts/test-wp-connect.ts
import { readFileSync, existsSync } from "fs"
import { join } from "path"
process.env.CONNECTOR_SECRET ||= "test-secret"
import { createHmac } from "crypto"
import { CONNECT_CODE_MS, REKEY_PLUGIN, acceptsOldKeys, codeHash, connectCode, connectionKey, helloKey, indexNowKey, keyUserId, matchConnectionKey, signRoute, signingKeys, verifyConnectCode, verifyConnectionKey, versionAtLeast } from "../src/lib/connector/keys"
import { isLocalHost, maskEmail, resetKeyMessage, wpReturnUrl } from "../src/lib/connector/wp-links"

let pass = 0, fail = 0
const ok = (name: string, cond: unknown) => { if (cond) pass++; else { fail++; console.error(`FAIL ${name}`) } }
const eq = (name: string, a: unknown, b: unknown) => { const same = JSON.stringify(a) === JSON.stringify(b); if (!same) console.error(`  got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); ok(name, same) }

const uid = "cmabc123def456ghi789jkl0"
const t0 = 1_800_000_000_000
const code = connectCode(uid, t0)

eq("code: lasts 10 minutes", CONNECT_CODE_MS, 10 * 60_000)
eq("code: good at 10 minutes", verifyConnectCode(code, t0 + 10 * 60_000), uid)
eq("code: gone after 10 minutes", verifyConnectCode(code, t0 + 10 * 60_000 + 1), null)
eq("code: gone at the old 30 minutes", verifyConnectCode(code, t0 + 30 * 60_000), null)

ok("used code: stored as a hash, not the code", !codeHash(code).includes(uid) && /^[a-f0-9]{40}$/.test(codeHash(code)))
eq("used code: same code, same hash (any case, stray spaces)", codeHash(` ${code.toUpperCase()} `), codeHash(code))
ok("used code: another code, another hash", codeHash(connectCode(uid, t0 + 1000)) !== codeHash(code))
ok("the permanent key is still derived the same way", /^cmabc123def456ghi789jkl0\.[a-f0-9]{40}$/.test(connectionKey(uid)))

eq("mask: first letter and domain only", maskEmail("varun@example.com"), "v•••@example.com")
eq("mask: one-letter name", maskEmail("v@example.com"), "v•••@example.com")
eq("mask: a + tag never shows", maskEmail("varun+billing@example.com"), "v•••@example.com")
eq("mask: not an address", [maskEmail(""), maskEmail(null), maskEmail("nobody"), maskEmail("@example.com"), maskEmail("a@")], ["", "", "", "", ""])

const back = (origin: string) => `${origin}/wp-admin/options-general.php?page=agent-winnie`
const ret = (b: string, websiteUrl: string) => wpReturnUrl({ back: b, websiteUrl, code, state: "a1b2c3d4e5" })
ok("return: https goes back", ret(back("https://example.com"), "example.com")?.startsWith("https://example.com/wp-admin/") === true)
eq("return: http on a public site is refused", ret(back("http://example.com"), "example.com"), null)
ok("return: http on a .test site is allowed", ret(back("http://shop.test"), "shop.test")?.startsWith("http://shop.test/") === true)
ok("return: http on a .localhost site is allowed", ret(back("http://shop.localhost:8080"), "shop.localhost:8080")?.startsWith("http://shop.localhost:8080/") === true)
eq("return: another site still refused", ret(back("https://evil.com"), "example.com"), null)
eq("local hosts", ["localhost", "127.0.0.1", "a.localhost", "a.test", "example.com", "test.com", "localhost.evil.com"].map(isLocalHost), [true, true, true, true, false, false, false])

// The plugin: one version everywhere, the safety pieces present, nothing echoed inline.
const dir = join(__dirname, "..", "wordpress", "agent-winnie-connector")
const php = readFileSync(join(dir, "agent-winnie-connector.php"), "utf8")
const readme = readFileSync(join(dir, "readme.txt"), "utf8")
const v = php.match(/^ \* Version:\s+(\S+)/m)?.[1]
eq("plugin: header, constant, Stable tag and changelog agree", [php.match(/define\('AGENT_WINNIE_VERSION', '([^']+)'\)/)?.[1], readme.match(/^Stable tag: (\S+)/m)?.[1], readme.match(/== Changelog ==\s+= (\S+) =/)?.[1]], [v, v, v])
ok("plugin: text domain is the folder name", /Text Domain:\s+agent-winnie-connector\s/.test(php))
ok("plugin: License URI in header and readme", /License URI:/.test(php) && /^License URI:/m.test(readme))
ok("plugin: asks whose account before the confirming click", php.includes("'peek' => true") && php.includes("Continue only if this is your own Agent Winnie account"))
ok("plugin: JSON-LD cannot close its script block", php.includes("JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP") && !/ld\+json.*JSON_UNESCAPED_SLASHES/.test(php))
ok("plugin: no inline styles, no echoed script tags except JSON-LD", !/style="/.test(php) && !/<script(?! type=\\"application\/ld\+json\\")[ >]/.test(php.replace(/str_replace\('<script ', '<script async data-agent-winnie-tracking '/, "")))
ok("plugin: replay guard", php.includes("agent_winnie_replay"))
{
  // WordPress.org review 2027-01-02: the signature names the endpoint and carries a one-time number.
  const n = "a".repeat(32)
  const sig = signRoute("k", "1800000000", n, "status", "{}")
  eq("signature v2: the exact text the plugin signs", sig, createHmac("sha256", "k").update(`v2\n1800000000\n${n}\nstatus\n{}`).digest("hex"))
  ok("signature v2: another endpoint, number, time or body needs another signature", [signRoute("k", "1800000000", n, "undo", "{}"), signRoute("k", "1800000000", "b".repeat(32), "status", "{}"), signRoute("k", "1800000001", n, "status", "{}"), signRoute("k", "1800000000", n, "status", "{ }")].every((x) => x !== sig))
  ok("plugin: checks the v2 signature only, and every endpoint is single use", php.includes("array('v2', $ts, $nonce, $endpoint, $req->get_body())") && !/get_header\('x-agent-winnie-signature'\)/.test(php) && !php.includes("'/agent-winnie/v1/status', '/agent-winnie/v1/orders'"))
  ok("plugin: Google, the Pixel, lead events and the visit count all wait for consent", ["w.when('statistics',function(){window.dataLayer", "w.when('marketing',function(){!function(f,b,e,v,n,t,s)", "if(!c.id||!w.has('statistics'))return;", 'w.when("statistics",function(){try{var r='].every((x) => php.includes(x)))
}
ok("plugin: no blanket Allow for the AI bots", !php.includes("admin-ajax.php\\nAllow: /\\n"))
ok("plugin: uninstall.php clears tracking options and post meta", existsSync(join(dir, "uninstall.php")) && ["agent_winnie_tracking", "agent_winnie_tracking_prev", "'_agent_winnie'", "_agent_winnie_schema", "_agent_winnie_prev_", "_agent_winnie_click"].every((k) => readFileSync(join(dir, "uninstall.php"), "utf8").includes(k)))
ok("readme: Google, Meta and IndexNow under External services", ["googletagmanager.com/gtag/js", "connect.facebook.net/en_US/fbevents.js", "api.indexnow.org", "policies.google.com/privacy", "facebook.com/privacy/policy"].every((k) => readme.includes(k)))

// ── Key reset per site, and moving from the CLERK_SECRET_KEY fallback to CONNECTOR_SECRET (audit P8) ──
{
  const env = { c: process.env.CONNECTOR_SECRET, k: process.env.CLERK_SECRET_KEY, a: process.env.CONNECTOR_ACCEPT_OLD }
  const set = (c?: string, k?: string, a?: string) => {
    for (const [name, v] of [["CONNECTOR_SECRET", c], ["CLERK_SECRET_KEY", k], ["CONNECTOR_ACCEPT_OLD", a]] as const) { if (v === undefined) delete process.env[name]; else process.env[name] = v }
  }
  const byHand = (secret: string, value: string) => `${uid}.${createHmac("sha256", secret).update(`wp:${value}`).digest("hex").slice(0, 40)}`

  // One secret, as every site was connected until today.
  set("one-secret")
  const k0 = connectionKey(uid)
  eq("key: version 0 is exactly the key sites already hold", [k0, connectionKey(uid, 0), connectionKey(uid, undefined)], [byHand("one-secret", uid), k0, k0])
  eq("key: a site that never reset still verifies", [verifyConnectionKey(k0), matchConnectionKey(k0), matchConnectionKey(k0, 0)], [uid, { userId: uid, legacy: false }, { userId: uid, legacy: false }])
  const k1 = connectionKey(uid, 1)
  ok("reset: the next version is another key", k1 !== k0 && /^[a-z0-9]+\.[a-f0-9]{40}$/.test(k1) && connectionKey(uid, 2) !== k1)
  eq("reset: the old key is refused at the new version", matchConnectionKey(k0, 1), null)
  eq("reset: the new key is accepted at the new version only", [matchConnectionKey(k1, 1)?.userId, matchConnectionKey(k1, 0), verifyConnectionKey(k1)], [uid, null, null])
  eq("reset: another brand's key never matches", matchConnectionKey(connectionKey("cmzzz999yyy888xxx777www6", 1).replace("cmzzz999yyy888xxx777www6", uid), 1), null)
  eq("key shape: junk is not a key", [keyUserId(""), keyUserId(null), keyUserId("abc"), keyUserId(`${uid}.xyz`), keyUserId(`${k0}.extra`), keyUserId(code), keyUserId(` ${k0} `)], [null, null, null, null, null, null, uid])
  eq("signing: one secret, one key to sign with", signingKeys(uid, {}), [{ key: k0, legacy: false }])
  eq("signing: the version the site holds", signingKeys(uid, { keyV: 1 }), [{ key: k1, legacy: false }])
  eq("hello: a good key, nothing to send back", helloKey(k0, 0, "1.8.0"), { userId: uid, held: { keyV: 0, legacy: false }, send: null })
  eq("hello: a key from before the reset is refused", [helloKey(k0, 1, "1.8.1"), helloKey("nonsense", 0, "1.8.1")], [null, null])
  ok("no earlier secret: old keys are not a thing", !acceptsOldKeys())

  // The fallback: only CLERK_SECRET_KEY set. Then CONNECTOR_SECRET is added.
  set(undefined, "clerk-secret")
  const old0 = connectionKey(uid)
  const old1 = connectionKey(uid, 1)
  const oldIndex = indexNowKey(uid)
  eq("fallback: CLERK_SECRET_KEY makes the key when CONNECTOR_SECRET is unset", old0, byHand("clerk-secret", uid))
  set("connector-secret", "clerk-secret")
  const new0 = connectionKey(uid)
  ok("moving: CONNECTOR_SECRET makes a new key", new0 === byHand("connector-secret", uid) && new0 !== old0 && acceptsOldKeys())
  eq("moving: the key a site already holds is still accepted, marked legacy", [matchConnectionKey(old0), matchConnectionKey(new0)], [{ userId: uid, legacy: true }, { userId: uid, legacy: false }])
  eq("moving: still at the brand's own version", [matchConnectionKey(old0, 1), matchConnectionKey(old1, 1)?.legacy], [null, true])
  eq("moving: plugin 1.8.1 gets the new key back on its next hello", helloKey(old0, 0, "1.8.1"), { userId: uid, held: { keyV: 0, legacy: false }, send: new0 })
  eq("moving: a newer plugin too", helloKey(old1, 1, "1.10.0")?.send, connectionKey(uid, 1))
  eq("moving: an older plugin keeps its key, and I keep signing with it", helloKey(old0, 0, "1.8.0"), { userId: uid, held: { keyV: 0, legacy: true }, send: null })
  eq("moving: a site already on the new key gets nothing back", helloKey(new0, 0, "1.8.1"), { userId: uid, held: { keyV: 0, legacy: false }, send: null })
  eq("signing: not on record which key the site holds = new first, then old", signingKeys(uid, {}), [{ key: new0, legacy: false }, { key: old0, legacy: true }])
  eq("signing: on record as old", signingKeys(uid, { legacy: true }), [{ key: old0, legacy: true }])
  eq("signing: on record as new", signingKeys(uid, { legacy: false, keyV: 1 }), [{ key: connectionKey(uid, 1), legacy: false }])
  eq("the old key can be made on purpose, the new one by default", [connectionKey(uid, 0, true), connectionKey(uid, 1, true)], [old0, old1])
  eq("IndexNow: a site on the old key keeps the key file it serves", [indexNowKey(uid, true), indexNowKey(uid) !== oldIndex], [oldIndex, true])
  set("connector-secret", "clerk-secret", "0")
  eq("CONNECTOR_ACCEPT_OLD=0: old keys are refused from then on", [matchConnectionKey(old0), acceptsOldKeys(), signingKeys(uid, { legacy: true })], [null, false, [{ key: new0, legacy: false }]])
  set("same", "same")
  ok("both secrets the same: nothing is 'old'", !acceptsOldKeys() && matchConnectionKey(connectionKey(uid))?.legacy === false)
  set(env.c, env.k, env.a)

  eq("plugin versions", [versionAtLeast("1.8.1", "1.8.1"), versionAtLeast("1.8.0", "1.8.1"), versionAtLeast("1.10.0", "1.8.1"), versionAtLeast("2.0", "1.8.1"), versionAtLeast("1.8", "1.8.1"), versionAtLeast("", "1.8.1"), versionAtLeast("1.8.1-beta", "1.8.1"), versionAtLeast(undefined, "1.8.1")], [true, false, true, true, false, false, false, false])
  eq("the plugin version that can be re-keyed is the one in the repo or older", versionAtLeast(v, REKEY_PLUGIN), true)

  // What the owner reads after the reset: first person, no dashes, says what to do.
  const msgs = [resetKeyMessage({ wasConnected: false, told: false }), resetKeyMessage({ wasConnected: true, told: true }), resetKeyMessage({ wasConnected: true, told: false })]
  ok("reset copy: three different sentences, in my voice, no dashes", new Set(msgs).size === 3 && msgs.every((m) => /^I made a new key/.test(m) && !/[—–]| - /.test(m) && /Connect/.test(m)))
  ok("reset copy: says so when the site still trusts the old key", /still trusts the old key/.test(msgs[2]) && !/still trusts/.test(msgs[1]))

  // Wiring: the route is owner/admin only, and the plugin has its half.
  const src = (p: string) => readFileSync(join(__dirname, "..", "src", p), "utf8")
  ok("team: POST /api/connect/wp/key needs the connect role", src("lib/team/routes.ts").includes('entry("POST", "/api/connect/wp/key", "connect")') && src("app/api/connect/wp/key/route.ts").includes('requireCan("connect")'))
  ok("hello: a refused key says rekey, and the key sent back is at the brand's version", src("app/api/connect/wp/hello/route.ts").includes("rekey: true") && src("app/api/connect/wp/hello/route.ts").includes("connectionKey(user.id, keyV)"))
  ok("status: the key shown is at the brand's version", src("app/api/connect/wp/status/route.ts").includes("connectionKey(user.id, s.wpKey?.v)"))
  ok("nothing signs with a bare connectionKey any more", !src("lib/connector/wordpress.ts").includes("connectionKey("))
  const uninstall = readFileSync(join(dir, "uninstall.php"), "utf8")
  ok("plugin: forget route, drops the key, asks to connect again", php.includes("'forget' => 'agent_winnie_rest_forget'") && php.includes("delete_option('agent_winnie_key')") && php.includes("Connect again") && php.includes("agent_winnie_rekey"))
  ok("plugin: a key Alphaa sends back is saved, on either path", php.includes("update_option('agent_winnie_key', $got_ok ? $got : $key, false)"))
  ok("plugin: the reset marker is removed on uninstall", uninstall.includes("'agent_winnie_reset'"))
  ok("plugin: replay marker is the signature itself, which already names the endpoint (1.9.1)", php.includes("hash('sha256', $sig)"))
  ok("readme: tested with WordPress 7 or newer", Number(readme.match(/^Tested up to: (\d+)/m)?.[1]) >= 7)
}

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
