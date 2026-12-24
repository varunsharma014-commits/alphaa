// The job list (lib/plan-jobs.ts) is the one source for the pricing page. This checks that
//  1. the counts on the cards equal the counts computed from the list,
//  2. each job's plan cells follow its gate (open / paid / pro / growth) and the gate matches the real helpers in lib/billing.ts,
//  3. the numbers in job lines agree with lib/plan-limits.ts,
//  4. copy rules (no em dashes, no exclamation marks, no priority chat).
// No database, no network.   npx tsx scripts/test-plan-jobs.ts
import assert from "node:assert/strict"
import { JOBS, JOB_AREAS, JOB_PLANS, areaCounts, jobCounts, jobsFor, type JobGate, type JobPlan } from "../src/lib/plan-jobs"
import { FREE_FEATURES, STARTER_FEATURES, PRO_FEATURES, GROWTH_FEATURES } from "../src/lib/plan-features"
import { hasGrowth, hasMarketing, hasPro } from "../src/lib/billing"
import { promiseFor } from "../src/lib/plan-limits"
import { readFileSync } from "node:fs"

let n = 0
const ok = (name: string, f: () => void) => { f(); n++; console.log("PASS", name) }

ok("every job sits in a known area, with a status and a proof file", () => {
  for (const j of JOBS) { assert.ok((JOB_AREAS as readonly string[]).includes(j.area), j.text); assert.ok(j.proof.length > 0, j.text) }
  assert.equal(new Set(JOBS.map((j) => j.text)).size, JOBS.length, "duplicate job line")
})

ok("card first bullets are the computed counts", () => {
  const cards: Record<JobPlan, string[]> = { free: FREE_FEATURES, starter: STARTER_FEATURES, pro: PRO_FEATURES, growth: GROWTH_FEATURES }
  for (const p of JOB_PLANS) {
    const c = jobCounts(p)
    const first = cards[p][0]
    assert.ok(first.startsWith(`${c.jobs} jobs I do for you, across ${c.areas} areas`), `${p}: ${first}`)
    assert.ok(cards[p].length <= 6, `${p} card has ${cards[p].length} bullets`)
    if (p === "growth") assert.ok(first.includes(`${c.early} of them start when ads open`), first)
  }
  assert.equal(jobCounts("growth").jobs, JOBS.length, "Growth gets every job")
})

ok("area counts add up to the plan counts", () => {
  const rows = areaCounts()
  for (const p of JOB_PLANS) assert.equal(rows.reduce((a, r) => a + r.byPlan[p], 0), jobsFor(p).length, p)
  assert.equal(rows.reduce((a, r) => a + r.total + r.early, 0), JOBS.length)
})

// A user of each plan, run through the real gate helpers.
const user = (plan: string) => ({ plan, email: "walk@example.test" })
const gateOpen: Record<JobGate, (p: JobPlan) => boolean> = {
  open: () => true,
  paid: (p) => hasMarketing(user(p)),
  pro: (p) => hasPro(user(p)),
  growth: (p) => hasGrowth(user(p)),
}
ok("every job's plan cells follow its gate and billing.ts (every job)", () => {
  for (const j of JOBS) for (const p of JOB_PLANS) {
    const want = gateOpen[j.gate](p)
    assert.equal(!!j[p], want, `${j.text} (${j.gate}) on ${p}: list says ${String(j[p])}, billing says ${want}`)
  }
})

ok("a sample of 20 named jobs matches the helper that gates it in code", () => {
  const sample: [RegExp, JobGate][] = [
    [/crawl your site/, "paid"], [/Core Web Vitals/, "paid"], [/Google posts for your listing/, "paid"], [/publish to Facebook and Instagram/, "paid"],
    [/publish to your LinkedIn/, "paid"], [/llms\.txt/, "paid"], [/I research keywords/, "paid"], [/structured data to your site/, "pro"],
    [/learn your voice/, "pro"], [/content calendar/, "pro"], [/Canva/, "pro"], [/Autopilot/, "pro"],
    [/Team seats/, "paid"], [/trending in your niche/, "pro"], [/Approvals: nothing/, "open"], [/wrong facts/, "paid"],
    [/Every week I ask/, "open"], [/finished blog posts/, "open"], [/sees which|Undo for website/, "paid"], [/review requests|Review requests/i, "pro"],
  ]
  let hit = 0
  for (const [re, gate] of sample) {
    const js = JOBS.filter((j) => re.test(j.text))
    if (!js.length) continue
    hit++
    for (const j of js) assert.equal(j.gate, gate, `${j.text}: gate is ${j.gate}, expected ${gate}`)
  }
  assert.ok(hit >= 15, `only ${hit} sample lines found`)
})

ok("numbers in the list agree with plan-limits", () => {
  const blog = JOBS.find((j) => /finished blog posts/.test(j.text))!
  for (const p of ["free", "starter", "pro", "growth"] as const) assert.equal(blog[p], `${promiseFor(p).blogsPerMonth} a month`, p)
  const social = JOBS.find((j) => /^I write social posts/.test(j.text))!
  for (const p of ["starter", "pro", "growth"] as const) assert.equal(social[p], `${promiseFor(p).socialPerWeek} a week`, p)
  const gbp = JOBS.find((j) => /^I write Google posts/.test(j.text))!
  for (const p of ["starter", "pro", "growth"] as const) assert.equal(gbp[p], `${promiseFor(p).gbpPerWeek} a week`, p)
  const q = JOBS.find((j) => /^Every week I ask/.test(j.text))!
  assert.equal(q.free, "1 question a week")
  assert.equal(promiseFor("free").questions, 1, "Free runs one question a week, and the limits table says so")
})

ok("copy rules: no em dashes, no exclamation marks, no priority chat", () => {
  const all = [...JOBS.map((j) => j.text), ...FREE_FEATURES, ...STARTER_FEATURES, ...PRO_FEATURES, ...GROWTH_FEATURES].join("\n")
  assert.ok(!/[—–]/.test(all)); assert.ok(!all.includes("!")); assert.ok(!/priority chat/i.test(all))
  const up = readFileSync("src/app/(dashboard)/dashboard/upgrade/page.tsx", "utf8")
  assert.ok(!/Priority chat/.test(up))
})

console.log(`${n} groups passed`)
