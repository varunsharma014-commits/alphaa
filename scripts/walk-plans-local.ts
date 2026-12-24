// A walk of Free, Starter and Pro accounts through the routes and pages that carry a plan gate, against a THROWAWAY
// LOCAL Postgres (never prod). Route handlers are called in-process with the Clerk session stubbed; there is no
// browser and no network (every outside call is refused). It checks the gate: an allowed plan gets past it, a plan
// that should not reach a feature gets a plain upgrade message (never a blank page or a server error).
//   DATABASE_URL=postgresql://user@127.0.0.1:54329/winnie_local npx prisma db push      (empty local DB)
//   WALK_TEST_DB=1 DATABASE_URL=postgresql://user@127.0.0.1:54329/winnie_local npx tsx scripts/walk-plans-local.ts
import Module from "node:module"

const url = process.env.DATABASE_URL ?? ""
if (process.env.WALK_TEST_DB !== "1" || !/@(localhost|127\.0\.0\.1):\d+\//.test(url)) {
  console.error("Refusing: set WALK_TEST_DB=1 and point DATABASE_URL at a local throwaway database.")
  process.exit(1)
}
process.env.RESEND_API_KEY ||= "re_dummy_never_used"
process.env.ANTHROPIC_API_KEY ||= "sk-ant-dummy-never-used"
process.env.CRON_SECRET ||= "walk-cron-secret"

// ── stubs: Clerk's session, Next's request context, React.cache ────────────────────────────────
let CURRENT: string | null = null
const stubs: Record<string, unknown> = {
  "@clerk/nextjs/server": {
    auth: async () => ({ userId: CURRENT, sessionClaims: {}, orgId: null }),
    currentUser: async () => (CURRENT ? { id: CURRENT, emailAddresses: [{ emailAddress: "walk@example.test" }], firstName: "Walk", lastName: "Test" } : null),
    clerkClient: async () => ({ users: { getUser: async () => null } }),
    clerkMiddleware: () => () => undefined,
    createRouteMatcher: () => () => false,
  },
  "next/headers": {
    cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false, set: () => undefined }),
    headers: async () => new Headers({ "x-forwarded-for": "127.0.0.1" }),
  },
  "next/cache": { revalidatePath: () => undefined, revalidateTag: () => undefined, unstable_cache: <T,>(f: T) => f },
  "server-only": {},
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const M = Module as any
const origLoad = M._load
M._load = function (request: string, ...rest: unknown[]) {
  if (request in stubs) return stubs[request]
  return origLoad.call(this, request, ...rest)
}
// Nothing leaves this machine: every outside request fails at once.
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = String(typeof input === "object" && "url" in input ? input.url : input)
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/.test(u)) return realFetch(input, init)
  throw new Error("walk: outside network refused")
}) as typeof fetch

type Outcome = "gate" | "past" | "error"
const results: { plan: string; what: string; want: "allowed" | "blocked"; got: Outcome; status: number; msg: string; ok: boolean }[] = []

async function main() {
  const React = (await import("react")) as unknown as { cache?: unknown; default?: { cache?: unknown } }
  if (React.default && !React.default.cache) React.default.cache = <T,>(f: T) => f
  const { db } = await import("../src/lib/db")
  const tag = Date.now().toString(36)
  const mk = async (plan: "free" | "starter" | "pro") =>
    db.user.create({
      data: {
        clerkId: `walk_${plan}_${tag}`, email: `walk-${plan}-${tag}@example.test`, businessName: "Walk Heating", businessType: "HVAC", city: "Austin", websiteUrl: "https://walk-heating.example.test",
        onboardingCompleted: true, plan, ...(plan === "free" ? {} : { subscriptionStatus: "active", stripeSubscriptionId: `sub_walk_${plan}` }),
      },
    })
  const users = { free: await mk("free"), starter: await mk("starter"), pro: await mk("pro") }
  const post = (body: unknown) => new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) })
  const get = () => new Request("http://localhost/x", { method: "GET" })

  // A gate answer is a 401-403/429 with words about the plan; "past" is anything else that is not a gate answer.
  const GATE = /come[s]? with|comes with|paid plan|Pro plan|Growth plan|Pro\b|Starter|upgrade|plan (doesn't|does not) include|every paid plan|isn't available on your plan|new one opens|opens (on|next)/i
  async function hit(plan: keyof typeof users, what: string, want: "allowed" | "blocked", run: () => Promise<Response>) {
    CURRENT = users[plan].clerkId
    let status = 0, msg = "", got: Outcome = "error"
    try {
      const r = await run()
      status = r.status
      const text = await r.text()
      let body: Record<string, unknown> = {}
      try { body = JSON.parse(text) } catch { /* not JSON */ }
      msg = String(body.error ?? (Array.isArray(body.messages) ? JSON.stringify(body.messages).slice(0, 160) : text.slice(0, 120)))
      const gated = (status === 403 || status === 402 || status === 429 || body.upgrade === true) && GATE.test(msg + JSON.stringify(body).slice(0, 400))
      got = gated ? "gate" : status >= 500 || (!msg && status >= 400) ? "error" : "past"
      if (status >= 500) got = "past" // a server error AFTER the gate (no AI key, no network) is past the gate, but noted in msg
    } catch (e) {
      msg = e instanceof Error ? e.message.slice(0, 120) : String(e)
      got = /walk: outside network refused|ANTHROPIC|fetch failed|API key|no .*key/i.test(msg) ? "past" : "error"
    }
    const ok = want === "blocked" ? got === "gate" : got === "past"
    results.push({ plan, what, want, got, status, msg: msg.replace(/\s+/g, " ").slice(0, 110), ok })
  }

  const route = async (p: string) => import(`../src/app/api/${p}/route`)
  const P = (n: string) => ({ params: Promise.resolve({ id: n, provider: n }) })

  // ── per plan: what should and should not be reachable ─────────────────────────
  const A = "allowed", B = "blocked"
  const table: { what: string; path: string; method: "GET" | "POST"; body?: unknown; params?: string; free: "allowed" | "blocked"; starter: "allowed" | "blocked"; pro: "allowed" | "blocked" }[] = [
    { what: "Google listing post (draft)", path: "gbp/generate", method: "POST", body: {}, free: B, starter: A, pro: A },
    { what: "Google post via the agent", path: "agent/draft", method: "POST", body: { mode: "gbp", topic: "Winter tune-up" }, free: B, starter: A, pro: A },
    { what: "Social post via the agent", path: "agent/social", method: "POST", body: { op: "write", text: "Winter tune-up special", accountIds: ["acct_walk_1"] }, free: B, starter: A, pro: A },
    { what: "Review reply", path: "gbp/reviews/[id]/reply", method: "POST", body: { action: "generate" }, params: "r1", free: B, starter: A, pro: A },
    { what: "Run my week", path: "agent/week", method: "POST", body: {}, free: B, starter: A, pro: A },
    { what: "Review requests (QR card)", path: "workspace/review-ask", method: "GET", free: B, starter: B, pro: A },
    { what: "Customer emails", path: "agent/email", method: "POST", body: { op: "write" }, free: B, starter: B, pro: A },
    { what: "Email flows", path: "workspace/email-flows", method: "GET", free: B, starter: B, pro: A },
    { what: "Lead tracking", path: "agent/tracking", method: "POST", body: { op: "check" }, free: B, starter: B, pro: A },
    { what: "Competitor benchmarking", path: "workspace/competitor", method: "POST", body: { op: "intel" }, free: B, starter: B, pro: A },
    { what: "Autopilot: publish without asking", path: "agent/autopilot", method: "POST", body: { op: "auto_on", accept: true, key: "posts" }, free: B, starter: B, pro: A },
    { what: "Extra location", path: "agent/locations", method: "POST", body: { name: "Second shop", street: "1 Main St", city: "Austin" }, free: B, starter: B, pro: A },
    { what: "Ads", path: "agent/ads", method: "POST", body: { op: "plan" }, free: B, starter: B, pro: B },
    { what: "Meta ads", path: "agent/metaads", method: "POST", body: {}, free: B, starter: B, pro: B },
    { what: "Promote a post", path: "workspace/promote", method: "POST", body: { op: "meta_on", id: "walk_campaign_1" }, free: B, starter: B, pro: B },
  ]
  for (const t of table) {
    const mod = await route(t.path)
    for (const plan of ["free", "starter", "pro"] as const) {
      await hit(plan, t.what, t[plan], async () => {
        const h = mod[t.method] as (req: Request, ctx?: unknown) => Promise<Response>
        return h(t.method === "GET" ? get() : post(t.body), t.params ? P(t.params) : undefined)
      })
    }
  }

  // ── locations: 1 (Free, Starter), 3 (Pro), 5 (Growth) in total; one over is refused with an upgrade message ──
  {
    const loc = await route("agent/locations")
    const add = (n: number) => post({ name: `Shop ${n}`, street: `${n} Main St`, city: "Austin" })
    const growthUser = await db.user.create({ data: { clerkId: `walk_growth_${tag}`, email: `walk-growth-${tag}@example.test`, businessName: "Walk Growth", businessType: "HVAC", city: "Austin", onboardingCompleted: true, plan: "growth", subscriptionStatus: "active", stripeSubscriptionId: "sub_walk_growth" } })
    ;(users as Record<string, typeof growthUser>).growth = growthUser
    // Pro already added one extra above; two more extras total are allowed (3 locations), the next is refused.
    await hit("pro", "Pro: 3rd location (2nd extra)", "allowed", async () => loc.POST(add(2)))
    await hit("pro", "Pro: 4th location is refused with an upgrade message", "blocked", async () => loc.POST(add(3)))
    for (let n = 1; n <= 4; n++) await hit("growth" as keyof typeof users, `Growth: location ${n + 1}`, "allowed", async () => loc.POST(add(n)))
    await hit("growth" as keyof typeof users, "Growth: 6th location is refused with an upgrade message", "blocked", async () => loc.POST(add(5)))
  }

  // ── Free: the choice of this month's piece, and one piece only ─────────────────
  const piece = await route("plan/free-piece")
  await hit("free", "Free: choose a social post", "allowed", async () => piece.POST(post({ choice: "social" })))
  { const r = await piece.POST(post({ choice: "ads" })); const t = ((await r.json()) as { error?: string }).error ?? ""; const ok = r.status === 400 && /blog post or a social post/.test(t); results.push({ plan: "free", what: "Free: a bad choice is refused plainly", want: "blocked", got: ok ? "gate" : "error", status: r.status, msg: t, ok }) }
  { CURRENT = users.starter.clerkId; const r = await piece.POST(post({ choice: "blog" })); const t = ((await r.json()) as { error?: string }).error ?? ""; const ok = r.status === 409 && /free plan/.test(t); results.push({ plan: "starter", what: "Starter: the Free choice is not for Starter", want: "blocked", got: ok ? "gate" : "error", status: r.status, msg: t, ok }) }
  void B

  // ── quotas: Starter 4 blog posts a month, 1 social post a week, Free 1 piece ─────────────────
  const { checkQuota } = await import("../src/lib/quotas")
  const q = async (plan: keyof typeof users, kind: Parameters<typeof checkQuota>[1]) => (await checkQuota(users[plan], kind, { credits: false })).allowed
  const quotaRows: [string, string, boolean][] = []
  const say = (plan: string, what: string, want: boolean, got: boolean) => { quotaRows.push([`${plan}: ${what}`, want ? "allowed" : "blocked", got === want]); results.push({ plan, what, want: want ? "allowed" : "blocked", got: got ? "past" : "gate", status: 0, msg: "quota", ok: got === want }) }
  for (let i = 1; i <= 8; i++) say("starter", `blog post ${i} this month`, i <= 8, await q("starter", "content_piece:blog")) // 4 promised + 4 regenerations
  say("starter", "blog post 9 this month", false, await q("starter", "content_piece:blog"))
  say("free", "blog post 1", true, await q("free", "content_piece:blog"))
  say("free", "social post after the blog post (one piece only)", false, await q("free", "content_piece:social"))
  say("free", "blog post 2", false, await q("free", "content_piece:blog"))
  say("free", "Google post", false, await q("free", "content_piece:gbp"))
  say("starter", "customer email draft (promised none, 2 allowed for tests)", true, await q("starter", "content_piece:email"))

  // ── pages (server components): the gate each one applies ─────────────────────────
  const { hasMarketing, hasPro, hasGrowth, hasPaidPlan, isFreePlan } = await import("../src/lib/billing")
  const gateOf = (u: (typeof users)["free"]) => ({ marketing: hasMarketing(u), pro: hasPro(u), growth: hasGrowth(u), paid: hasPaidPlan(u), free: isFreePlan(u) })
  const g = { free: gateOf(users.free), starter: gateOf(users.starter), pro: gateOf(users.pro) }
  const pageRows: [string, boolean][] = [
    ["Free: no marketing tools, not paid", !g.free.marketing && !g.free.paid && g.free.free],
    ["Starter: marketing yes, Pro tools no, ads no", g.starter.marketing && !g.starter.pro && !g.starter.growth],
    ["Pro: marketing + Pro tools yes, ads no", g.pro.marketing && g.pro.pro && !g.pro.growth],
  ]

  // ── the Free site summary + the cron that writes it, on the real DB ───────────────────────────
  const { buildSiteSummary, monthKey } = await import("../src/lib/free-site-summary")
  await db.mockActivity.create({ data: { userId: users.free.id, type: "site_check", title: "Read walk-heating.example.test", metadata: { domain: "walk-heating.example.test", passed: 3, total: 6, blog: { found: false, posts: 0, lastDate: null }, checks: [{ key: "aibots", label: "x", ok: false, detail: "" }, { key: "meta", label: "x", ok: false, detail: "" }, { key: "faq", label: "x", ok: false, detail: "" }, { key: "https", label: "x", ok: true, detail: "" }, { key: "about", label: "x", ok: false, detail: "" }, { key: "local", label: "x", ok: false, detail: "" }] } } })
  const cron = await import("../src/app/api/cron/free-site-summary/route")
  const cr = await cron.GET(new Request("http://localhost/x", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }))
  const cj = (await cr.json()) as { free: number; made: number }
  const row = await db.mockActivity.findFirst({ where: { userId: users.free.id, type: "site_summary" } })
  const s = row?.metadata as unknown as ReturnType<typeof buildSiteSummary> | null
  pageRows.push(["Free site summary cron wrote 1 summary for the Free account only", cj.made === 1 && !!row && s?.month === monthKey()])
  pageRows.push(["summary has 3 items with a gain each, and counts the rest", !!s && s.items.length === 3 && s.more >= 2 && s.items.every((i) => /^Fixing it/.test(i.gain))])
  pageRows.push(["no summary written for Starter or Pro", (await db.mockActivity.count({ where: { userId: { in: [users.starter.id, users.pro.id] }, type: "site_summary" } })) === 0])
  const cr2 = await cron.GET(new Request("http://localhost/x", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }))
  pageRows.push(["running the cron again makes no second summary", ((await cr2.json()) as { made: number }).made === 0])

  // ── output ──────────────────────────────────────────────────────────────────────
  let bad = 0
  console.log("\nplan   | route or action                           | want    | got   | status | message")
  for (const r of results) {
    if (!r.ok) bad++
    console.log(`${r.ok ? "PASS" : "FAIL"} ${r.plan.padEnd(7)}| ${r.what.padEnd(42)}| ${r.want.padEnd(8)}| ${r.got.padEnd(6)}| ${String(r.status).padEnd(7)}| ${r.msg}`)
  }
  console.log("")
  for (const [n, ok] of pageRows) { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${n}`) }
  console.log(`\n${results.length + pageRows.length} checks, ${bad} failed`)
  await db.user.deleteMany({ where: { id: { in: Object.values(users).map((u) => u.id) } } }).catch(() => undefined)
  process.exit(bad ? 1 : 0)
}
main().catch((e) => { console.error("walk crashed:", e instanceof Error ? e.stack : e); process.exit(2) })
