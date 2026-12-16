// Shopify webhooks + app config (App Store 2.2 privacy / webhook rules). No database, no Shopify.
// Covers: HMAC check, 401 for unsigned/garbled, 200 for the signed GDPR topics (no DB touched),
// and that every webhook URI in shopify-app/shopify.app.toml has a route + a known topic.
//   SHOPIFY_API_SECRET=test-only npx tsx scripts/test-shopify-webhooks.ts
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { readFileSync, existsSync } from "node:fs"
process.env.SHOPIFY_API_SECRET = "test-only-secret"
// lib/auth.ts calls React.cache(), which only exists in the server build of React: stub it for this script.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const React = require("react") as { cache?: <T>(f: T) => T }
if (!React.cache) React.cache = (f) => f
const sign = (body: string, secret = "test-only-secret") => createHmac("sha256", secret).update(body, "utf8").digest("base64")

async function main() {
  const { verifyShopifyWebhook, SHOPIFY_SCOPES } = await import("@/lib/connector/shopify")
  const { handleShopifyWebhook, topicFromSlug, SHOPIFY_TOPICS } = await import("@/lib/connector/shopify-webhooks")

  const body = JSON.stringify({ shop_domain: "alphaa-test.myshopify.com", shop_id: 1, orders_to_redact: [] })
  assert.equal(verifyShopifyWebhook(body, sign(body)), true, "a correct signature passes")
  assert.equal(verifyShopifyWebhook(body, sign(body, "wrong")), false, "wrong secret")
  assert.equal(verifyShopifyWebhook(body + " ", sign(body)), false, "body changed after signing")
  assert.equal(verifyShopifyWebhook(body, null), false, "no header")
  assert.equal(verifyShopifyWebhook(body, "AAAA"), false, "short garbage")
  assert.equal(verifyShopifyWebhook(body, sign(body), ""), false, "no secret configured = refuse")

  const req = (b: string, hmac: string | null, topic: string) =>
    new Request("https://x.test/api/webhooks/shopify/t", { method: "POST", body: b, headers: { ...(hmac ? { "x-shopify-hmac-sha256": hmac } : {}), "x-shopify-topic": topic, "x-shopify-shop-domain": "alphaa-test.myshopify.com" } })

  for (const t of ["customers/data_request", "customers/redact"] as const) {
    assert.equal((await handleShopifyWebhook(req(body, null, t), t)).status, 401, `${t}: unsigned = 401`)
    assert.equal((await handleShopifyWebhook(req(body, sign(body, "bad"), t), t)).status, 401, `${t}: bad hmac = 401`)
    assert.equal((await handleShopifyWebhook(req(body, sign(body), t), t)).status, 200, `${t}: signed = 200 (no customer data held)`)
  }
  // shop/redact and uninstall also refuse unsigned calls before touching anything
  for (const t of ["shop/redact", "app/uninstalled", "app_subscriptions/update"] as const) {
    assert.equal((await handleShopifyWebhook(req(body, null, t), t)).status, 401, `${t}: unsigned = 401`)
  }
  // a signed non-shop payload on a state-changing topic is acknowledged without work
  assert.equal((await handleShopifyWebhook(new Request("https://x.test", { method: "POST", body: "{}", headers: { "x-shopify-hmac-sha256": sign("{}") } }), "shop/redact")).status, 200)

  // slugs <-> topics
  assert.equal(topicFromSlug("customers-data-request"), "customers/data_request")
  assert.equal(topicFromSlug("app-subscriptions-update"), "app_subscriptions/update")
  assert.equal(topicFromSlug("shop-redact"), "shop/redact")
  assert.equal(topicFromSlug("nope"), null)

  // toml: every subscription URI maps to a route topic; the three privacy topics are declared
  const toml = readFileSync("shopify-app/shopify.app.toml", "utf8")
  const uris = [...toml.matchAll(/uri = "https:\/\/alphaa\.app\/api\/webhooks\/shopify\/([a-z-]+)"/g)].map((m) => m[1])
  assert.equal(uris.length, 5)
  for (const slug of uris) assert.ok(topicFromSlug(slug), `toml webhook ${slug} has a handler topic`)
  assert.equal(new Set(uris.map((s) => topicFromSlug(s))).size, SHOPIFY_TOPICS.length, "every handler topic is subscribed")
  for (const t of ["customers/data_request", "customers/redact", "shop/redact"]) assert.ok(toml.includes(`compliance_topics = ["${t}"]`), `${t} is declared as a compliance topic`)
  assert.ok(existsSync("src/app/api/webhooks/shopify/[topic]/route.ts"))

  // toml scopes = code scopes; app URLs stay on alphaa.app (OAuth runs there)
  assert.ok(toml.includes(`scopes = "${SHOPIFY_SCOPES}"`), "toml scopes match SHOPIFY_SCOPES")
  assert.ok(toml.includes('application_url = "https://alphaa.app/api/connect/shopify/start"'))
  assert.ok(toml.includes('redirect_urls = ["https://alphaa.app/api/connect/shopify/callback"]'))
  assert.ok(toml.includes("embedded = false"))
  assert.ok(toml.includes('name = "Agent Winnie"'))
  assert.ok(toml.includes('handle = "alphaa-ai-agent"'))
  console.log("shopify webhooks + config: all checks passed")
}
main().catch((e) => { console.error(e); process.exit(1) })
