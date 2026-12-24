// Creates the Stripe prices for the 2026-12-24 price list. DRY RUN BY DEFAULT: it only reads from Stripe and
// prints what it would create. Nothing is created unless you pass --apply.
//
//   Dry run (reads only):  railway run --service alphaa -- npx tsx scripts/stripe-create-prices-dec24.ts
//   Create:                railway run --service alphaa -- npx tsx scripts/stripe-create-prices-dec24.ts --apply
//
// Creates (each only if no active price with that lookup key already has the right amount and interval):
//   Starter $29 / $290, Pro $79 / $790, Growth $199 / $1,990   (monthly / yearly)
//   Extra ad account $49 a month, and $490 a year (the yearly one is needed so a yearly Growth plan can add accounts)
// Lookup keys: alphaa_<plan>_<monthly|yearly>_2026_12_24 and alphaa_extra_ad_account_<monthly|yearly>_2026_12_24.
// Prices are created with transfer_lookup_key, so if an OLD price still holds one of these keys the key moves to the
// new price; the old price is not archived, edited or deleted, and existing subscribers keep what they pay.
// Products are looked up by name (and metadata for the add-on) and reused; a product is created only if none exists.
// Free needs no Stripe object: no product, no price, no checkout (the plan is set in our database).
// It never touches customers, subscriptions, invoices, coupons, credit packs, or any price outside this list,
// and it never archives anything. STRIPE_SECRET_KEY is read from the environment and never printed.
//
// Keep in sync with PLAN_PRICES and EXTRA_AD_ACCOUNT_PRICE (src/lib/constants.ts) and AMOUNTS /
// EXTRA_AD_ACCOUNT_AMOUNTS (src/content/markets/prices.ts). scripts/test-plan-limits.ts checks the USD numbers.
import Stripe from "stripe"

export const STAMP = "2026_12_24" // equals PLAN_PRICE_STAMP in src/lib/stripe.ts

type Row = {
  key: string // lookup key
  product: string
  productMeta?: Record<string, string>
  interval: "month" | "year"
  usd: number
  local?: { eur: number; gbp: number; aed: number } // monthly prices only; yearly stays USD
  metadata: Record<string, string>
}

const plan = (name: "starter" | "pro" | "growth", label: string, monthly: number, yearly: number, local: Row["local"]): Row[] => [
  { key: `alphaa_${name}_monthly_${STAMP}`, product: `Agent Winnie ${label}`, interval: "month", usd: monthly, local, metadata: { alphaa_plan: name, interval: "monthly" } },
  { key: `alphaa_${name}_yearly_${STAMP}`, product: `Agent Winnie ${label}`, interval: "year", usd: yearly, metadata: { alphaa_plan: name, interval: "annual" } },
]

export const ROWS: Row[] = [
  ...plan("starter", "Starter", 29, 290, { eur: 29, gbp: 23, aed: 109 }),
  ...plan("pro", "Pro", 79, 790, { eur: 79, gbp: 63, aed: 289 }),
  ...plan("growth", "Growth", 199, 1990, { eur: 199, gbp: 159, aed: 739 }),
  { key: `alphaa_extra_ad_account_monthly_${STAMP}`, product: "Extra ad account", productMeta: { alphaa_addon: "extra_ad_account" }, interval: "month", usd: 49, local: { eur: 49, gbp: 39, aed: 179 }, metadata: { alphaa_addon: "extra_ad_account", interval: "monthly" } },
  { key: `alphaa_extra_ad_account_yearly_${STAMP}`, product: "Extra ad account", productMeta: { alphaa_addon: "extra_ad_account" }, interval: "year", usd: 490, metadata: { alphaa_addon: "extra_ad_account", interval: "annual" } },
]

const apply = process.argv.includes("--apply")

async function main() {
  const secret = process.env.STRIPE_SECRET_KEY
  if (!secret) {
    console.error("STRIPE_SECRET_KEY is not set. Nothing was done.")
    process.exit(1)
  }
  const stripe = new Stripe(secret)
  console.log(apply ? "MODE: APPLY (will create what is missing)" : "MODE: DRY RUN (reads only; pass --apply to create)")

  const productCache = new Map<string, string>()
  async function productFor(row: Row): Promise<string> {
    const hit = productCache.get(row.product)
    if (hit) return hit
    const found = await stripe.products.search({ query: `name:'${row.product}' AND active:'true'`, limit: 10 })
    // The Stripe account is shared with another business: reuse a product only if its name matches and, for the add-on, its metadata is ours.
    const mine = found.data.find((p) => p.name === row.product && Object.entries(row.productMeta ?? {}).every(([k, v]) => p.metadata?.[k] === v))
    let id: string
    if (mine) id = mine.id
    else if (!apply) id = `(new product "${row.product}")`
    else id = (await stripe.products.create({ name: row.product, ...(row.productMeta ? { metadata: row.productMeta } : {}) })).id
    productCache.set(row.product, id)
    return id
  }

  const table: { key: string; id: string; amount: string; interval: string; action: string }[] = []
  for (const row of ROWS) {
    const existing = await stripe.prices.list({ lookup_keys: [row.key], active: true, limit: 1 })
    const p = existing.data[0]
    const wantAmount = row.usd * 100
    if (p && p.unit_amount === wantAmount && p.currency === "usd" && p.recurring?.interval === row.interval) {
      table.push({ key: row.key, id: p.id, amount: `$${row.usd}`, interval: row.interval, action: "exists, kept" })
      continue
    }
    const note = p ? `key held by ${p.id} (${(p.unit_amount ?? 0) / 100} ${p.currency}/${p.recurring?.interval}); key would MOVE to the new price, old price left active` : "no price with this key"
    const product = await productFor(row)
    if (!apply) {
      console.log(`would create ${row.key}: ${row.usd} usd/${row.interval}${row.local ? ` + ${JSON.stringify(row.local)}` : ""} on ${product}; ${note}`)
      table.push({ key: row.key, id: "(not created)", amount: `$${row.usd}`, interval: row.interval, action: "would create" })
      continue
    }
    const created = await stripe.prices.create({
      product,
      currency: "usd",
      unit_amount: wantAmount,
      recurring: { interval: row.interval },
      lookup_key: row.key,
      transfer_lookup_key: true,
      nickname: `${row.product} ${row.interval === "month" ? "monthly" : "yearly"} (2026-12-24)`,
      metadata: row.metadata,
      ...(row.local ? { currency_options: Object.fromEntries(Object.entries(row.local).map(([c, n]) => [c, { unit_amount: n * 100 }])) } : {}),
    })
    console.log(`created ${row.key}: ${created.id}; ${note}`)
    table.push({ key: row.key, id: created.id, amount: `$${row.usd}`, interval: row.interval, action: "created" })
  }

  console.log("")
  console.log("lookup key | price id | amount | interval | action")
  for (const r of table) console.log(`${r.key} | ${r.id} | ${r.amount} | ${r.interval} | ${r.action}`)
  console.log("")
  console.log("Free needs no Stripe object. Railway env ids are optional: checkout finds these prices by lookup key.")
}

// Only run when called directly (the test imports ROWS without running anything).
if (process.argv[1] && /stripe-create-prices-dec24/.test(process.argv[1])) {
  main().catch((e) => {
    console.error("failed:", e instanceof Error ? e.message : "unknown error")
    process.exit(1)
  })
}
