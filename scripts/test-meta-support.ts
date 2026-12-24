// Search title changes the connected site cannot take (lib/connector/meta-support.ts + publish/push; no network).
// Run: npx tsx scripts/test-meta-support.ts
import assert from "node:assert/strict"
import { canPublishMeta, shopifyMetaTarget, SHOPIFY_HOME_META_STEPS } from "../src/lib/connector/meta-support"

assert.equal(shopifyMetaTarget(undefined), "home")
assert.equal(shopifyMetaTarget("https://shop.myshopify.com/"), "home")
assert.equal(shopifyMetaTarget("https://shop.com/fr"), "home")
assert.equal(shopifyMetaTarget("https://shop.com/blogs/news/how-to"), "article")
assert.equal(shopifyMetaTarget("https://shop.com/en-ca/blogs/news/how-to"), "article")
assert.equal(shopifyMetaTarget("https://shop.com/pages/about"), "page")
assert.equal(shopifyMetaTarget("https://shop.com/collections/all"), "other")

assert.equal(canPublishMeta("shopify", "https://shop.com/"), false, "homepage: never publish")
assert.equal(canPublishMeta("shopify", null), false)
assert.equal(canPublishMeta("shopify", "https://shop.com/collections/all"), false)
assert.equal(canPublishMeta("shopify", "https://shop.com/blogs/news/how-to"), true, "articles keep working")
assert.equal(canPublishMeta("shopify", "https://shop.com/pages/about"), true, "pages keep working")
assert.equal(canPublishMeta("wix", "https://x.com/"), true)
assert.equal(canPublishMeta("webflow", null), true)

assert.ok(!/[—–!]/.test(SHOPIFY_HOME_META_STEPS))

async function main() {
  // React's server-only cache() is not in the plain-node build of react: pass-through for this script.
  const react = (await import("node:module")).createRequire(import.meta.url)("react") as { cache?: unknown }
  react.cache ||= (f: unknown) => f
  process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"
  // The Shopify connector says "not applied" for the homepage and other addresses, with no id.
  const { shopify } = await import("../src/lib/connector/shopify")
  const conn = { platform: "shopify", siteUrl: "https://shop.myshopify.com", label: "shop.myshopify.com", tokenEnc: "x", config: { shop: "shop.myshopify.com" }, connectedAt: new Date().toISOString() } as const
  for (const url of ["https://shop.myshopify.com/", "https://shop.myshopify.com/collections/all"]) {
    const r = await shopify.updateMeta!(conn as never, { url, title: "T", description: "D" })
    assert.equal(r.applied, false, url)
    assert.equal(r.id, "")
    assert.ok(r.note && r.note.length > 20)
  }

  // updateMetaOnSite must not log a site_change or return an Undo id when nothing was applied.
  const created: unknown[] = []
  const { db } = await import("../src/lib/db")
  const orig = { create: db.mockActivity.create, findFirst: db.mockActivity.findFirst }
  ;(db.mockActivity as unknown as { create: unknown }).create = async (a: unknown) => { created.push(a); return {} }
  ;(db.mockActivity as unknown as { findFirst: unknown }).findFirst = async () => ({ metadata: { site: conn } })
  try {
    const { updateMetaOnSite } = await import("../src/lib/connector/publish")
    const r = await updateMetaOnSite("u1", "https://shop.myshopify.com/", "T", "D")
    assert.equal(r.applied, false)
    assert.equal(r.changeId, "")
    assert.equal(created.length, 0, "no activity entry for a change that did not happen")
  } finally {
    ;(db.mockActivity as unknown as { create: unknown }).create = orig.create
    ;(db.mockActivity as unknown as { findFirst: unknown }).findFirst = orig.findFirst
  }
  console.log("meta support: all checks passed")
}
main().catch((e) => { console.error(e); process.exit(1) })
