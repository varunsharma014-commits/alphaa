// Tests for shopifyListingLive(): 200 = live, 404 / error / timeout = not live, cache, env override.
// No network, no database.   npx tsx scripts/test-shopify-listing-live.ts
process.env.DATABASE_URL ||= "postgresql://nobody@127.0.0.1:1/none"
process.env.ANTHROPIC_API_KEY ||= "test-key"
let fails = 0
const ok = (c: unknown, m: string) => { if (c) console.log(`  ok  ${m}`); else { fails++; console.log(`  FAIL ${m}`) } }
const realFetch = globalThis.fetch
let calls = 0
const mock = (f: (url: string) => Promise<Response>) => { calls = 0; globalThis.fetch = (async (u: string) => { calls++; return f(String(u)) }) as typeof fetch }

async function main() {
  const { shopifyListingLive, resetShopifyListingCache } = await import("../src/lib/connector/shopify-listing-live")
  delete process.env.SHOPIFY_LISTED
  process.env.SHOPIFY_APP_HANDLE = "test-handle"

  resetShopifyListingCache(); let url = ""
  mock(async (u) => { url = u; return new Response("ok", { status: 200 }) })
  ok(await shopifyListingLive() === true, "200 = live")
  ok(url === "https://apps.shopify.com/test-handle", "URL built from SHOPIFY_APP_HANDLE")
  await shopifyListingLive(); ok(calls === 1, "second call is cached")

  resetShopifyListingCache(); mock(async () => new Response("nope", { status: 404 }))
  ok(await shopifyListingLive() === false, "404 = not live")

  resetShopifyListingCache(); mock(async () => { throw new Error("network") })
  ok(await shopifyListingLive() === false, "error = not live")

  resetShopifyListingCache(); mock(() => new Promise<Response>((_, rej) => setTimeout(() => rej(new DOMException("t", "TimeoutError")), 3100)))
  ok(await shopifyListingLive() === false, "timeout = not live")

  mock(async () => new Response("nope", { status: 404 }))
  process.env.SHOPIFY_LISTED = "1"; resetShopifyListingCache()
  ok(await shopifyListingLive() === true && calls === 0, "SHOPIFY_LISTED=1 forces live, no fetch")
  mock(async () => new Response("ok", { status: 200 }))
  process.env.SHOPIFY_LISTED = "0"
  ok(await shopifyListingLive() === false && calls === 0, "SHOPIFY_LISTED=0 forces not live, no fetch")

  globalThis.fetch = realFetch
  if (fails) { console.log(`${fails} failed`); process.exit(1) }
  console.log("all passed")
}
main()
