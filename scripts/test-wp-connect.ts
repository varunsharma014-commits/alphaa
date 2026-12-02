// WordPress connect link safety (plugin 1.8.0): codes last 10 minutes, a used code is stored only
// as a hash, the code travels over https only, and the account shown before the click is masked.
// Also checks the plugin's version is the same everywhere. Pure: no database, no network.
//   npx tsx scripts/test-wp-connect.ts
import { readFileSync, existsSync } from "fs"
import { join } from "path"
process.env.CONNECTOR_SECRET ||= "test-secret"
import { CONNECT_CODE_MS, codeHash, connectCode, connectionKey, verifyConnectCode } from "../src/lib/connector/keys"
import { isLocalHost, maskEmail, wpReturnUrl } from "../src/lib/connector/wp-links"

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

const back = (origin: string) => `${origin}/wp-admin/options-general.php?page=alphaa`
const ret = (b: string, websiteUrl: string) => wpReturnUrl({ back: b, websiteUrl, code, state: "a1b2c3d4e5" })
ok("return: https goes back", ret(back("https://example.com"), "example.com")?.startsWith("https://example.com/wp-admin/") === true)
eq("return: http on a public site is refused", ret(back("http://example.com"), "example.com"), null)
ok("return: http on a .test site is allowed", ret(back("http://shop.test"), "shop.test")?.startsWith("http://shop.test/") === true)
ok("return: http on a .localhost site is allowed", ret(back("http://shop.localhost:8080"), "shop.localhost:8080")?.startsWith("http://shop.localhost:8080/") === true)
eq("return: another site still refused", ret(back("https://evil.com"), "example.com"), null)
eq("local hosts", ["localhost", "127.0.0.1", "a.localhost", "a.test", "example.com", "test.com", "localhost.evil.com"].map(isLocalHost), [true, true, true, true, false, false, false])

// The plugin: one version everywhere, the safety pieces present, nothing echoed inline.
const dir = join(__dirname, "..", "wordpress", "alphaa-connector")
const php = readFileSync(join(dir, "alphaa-connector.php"), "utf8")
const readme = readFileSync(join(dir, "readme.txt"), "utf8")
const v = php.match(/^ \* Version:\s+(\S+)/m)?.[1]
eq("plugin: header, constant, Stable tag and changelog agree", [php.match(/define\('ALPHAA_VERSION', '([^']+)'\)/)?.[1], readme.match(/^Stable tag: (\S+)/m)?.[1], readme.match(/== Changelog ==\s+= (\S+) =/)?.[1]], [v, v, v])
ok("plugin: text domain is the folder name", /Text Domain:\s+alphaa-connector\s/.test(php))
ok("plugin: License URI in header and readme", /License URI:/.test(php) && /^License URI:/m.test(readme))
ok("plugin: asks whose account before the confirming click", php.includes("'peek' => true") && php.includes("Continue only if this is your own Alphaa account"))
ok("plugin: JSON-LD cannot close its script block", php.includes("JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP") && !/ld\+json.*JSON_UNESCAPED_SLASHES/.test(php))
ok("plugin: no inline styles, no echoed script tags except JSON-LD", !/style="/.test(php) && !/<script(?! type=\\"application\/ld\+json\\")[ >]/.test(php.replace(/str_replace\('<script ', '<script async data-alphaa-tracking '/, "")))
ok("plugin: replay guard", php.includes("alphaa_replay"))
ok("plugin: no blanket Allow for the AI bots", !php.includes("admin-ajax.php\\nAllow: /\\n"))
ok("plugin: uninstall.php clears tracking options and post meta", existsSync(join(dir, "uninstall.php")) && ["alphaa_tracking", "alphaa_tracking_prev", "'_alphaa'", "_alphaa_schema", "_alphaa_prev_", "_alphaa_click"].every((k) => readFileSync(join(dir, "uninstall.php"), "utf8").includes(k)))
ok("readme: Google, Meta and IndexNow under External services", ["googletagmanager.com/gtag/js", "connect.facebook.net/en_US/fbevents.js", "api.indexnow.org", "policies.google.com/privacy", "facebook.com/privacy/policy"].every((k) => readme.includes(k)))

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
