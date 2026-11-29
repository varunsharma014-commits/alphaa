// "Ask at the moment of need" (owner decision 2026-11-29): what each item needs that's missing, per
// plan, kind and connection state; the essentials; approvals that wait for a connection; the one
// "Next step" on Tracking & Setup; the sidebar badge; the ads platform choice against the ad
// account allowance; and the hand-off emails for the technical steps. Pure: no database, no network.
//   npx tsx scripts/test-needs.ts
import {
  ADS_CHOICES, EXTRA_AD_ACCOUNT_COPY, NEED_OF, WAITING_TEXT, addWaiting, adsView, blocked, blockingCount, bothNote, dropWaiting, essentials, isAdsChoice, isWaiting,
  needFor, pickNextStep, planCovers, releasable, withBack,
  type ConnState, type ItemKind, type StepCand, type Waiting,
} from "../src/lib/needs-rules"
import { CONNECT_STEPS, HANDOFF_WHO, connectEmail, isConnectStep } from "../src/lib/connect-handoff"
import { allowanceFor, adAccountDecision } from "../src/lib/ad-account-rules"
import { safeReturnPath } from "../src/lib/connect-return"
import { safeFrom } from "../src/lib/workspace/from"

let pass = 0, fail = 0
function ok(name: string, cond: unknown) {
  if (cond) pass++
  else { fail++; console.error(`FAIL ${name}`) }
}
const eq = (name: string, a: unknown, b: unknown) => { const same = JSON.stringify(a) === JSON.stringify(b); if (!same) console.error(`  got ${JSON.stringify(a)}\n  want ${JSON.stringify(b)}`); ok(name, same) }

const NONE: ConnState = { tier: "pro", canConnect: true, social: false, socialOpen: ["meta", "linkedin", "linkedin_pages"], google: false, site: false, email: false, tracking: false, search: false, analytics: false, analyticsOpen: true }
const ALL: ConnState = { ...NONE, social: true, google: true, site: true, email: true, tracking: true, search: true, analytics: true }
const KINDS: ItemKind[] = ["social", "gbp", "review", "calls", "site", "email", "leads", "searches", "visits"]

// ── Nothing is asked when it's connected ────────────────────────────────────
for (const k of KINDS) eq(`connected: ${k} needs nothing`, needFor(k, ALL), null)
for (const k of KINDS) ok(`missing: ${k} asks for exactly its connection`, needFor(k, NONE)?.key === NEED_OF[k] && needFor(k, NONE)?.kind === k)
// Only the missing one is asked: connect each in turn.
for (const k of KINDS) {
  const key = NEED_OF[k]
  const st = { ...ALL, [key === "tracking" ? "tracking" : key === "search" ? "search" : key === "analytics" ? "analytics" : key]: false } as ConnState
  ok(`only ${key} missing: ${k} asks`, needFor(k, st)?.key === key)
  for (const other of KINDS.filter((o) => NEED_OF[o] !== key)) if (needFor(other, st)) { ok(`only ${key} missing: ${other} stays quiet`, false) }
}

// ── Plan gates unchanged ────────────────────────────────────────────────────
const STARTER: ConnState = { ...NONE, tier: "starter" }
for (const k of ["social", "gbp", "review", "email", "leads"] as ItemKind[]) {
  ok(`starter: ${k} isn't on the plan`, !planCovers(k, "starter"))
  eq(`starter: ${k} never asks for a connection`, needFor(k, STARTER), null)
}
for (const k of ["site", "searches", "calls"] as ItemKind[]) ok(`starter: ${k} still asks`, !!needFor(k, STARTER))
for (const tier of ["pro", "growth"] as const) for (const k of KINDS) ok(`${tier}: ${k} is covered`, planCovers(k, tier))

// ── The words (owner's examples) ────────────────────────────────────────────
const social = needFor("social", NONE)!
eq("social: the sentence", social.title, "Connect Instagram, Facebook or LinkedIn and I’ll post it")
eq("social: after approving", social.approved, "Approved. Connect Instagram, Facebook or LinkedIn and I’ll post it.")
eq("social: the status until then", social.waiting, "Approved, waiting for a connection")
eq("social: it is the shared constant", social.waiting, WAITING_TEXT)
eq("social: one button per login, Meta first", social.options.map((o) => o.href), ["/api/social/connect/meta", "/api/social/connect/linkedin_pages", "/api/social/connect/linkedin"])
ok("social: copy is the way around", social.alts.includes("copy") && !social.alts.includes("handoff"))
eq("social: only Meta open", needFor("social", { ...NONE, socialOpen: ["meta"] })!.title, "Connect Instagram or Facebook and I’ll post it")
eq("social: only LinkedIn open", needFor("social", { ...NONE, socialOpen: ["linkedin"] })!.title, "Connect LinkedIn and I’ll post it")
const soon = needFor("social", { ...NONE, socialOpen: [] })!
ok("social: no app approved yet = no buttons, copy only, not the owner's job", soon.soon && soon.options.length === 0 && soon.alts.includes("copy") && soon.askOwner === null)
eq("google update", needFor("gbp", NONE)!.title, "Connect your Google listing and I’ll post it")
eq("review reply", needFor("review", NONE)!.title, "Connect your Google listing and I’ll post your reply")
eq("google: asks Google for the listing only", needFor("gbp", NONE)!.options[0].href, "/api/integrations/google/connect?go=1&want=listing")
eq("google: permission already given = pick, no second consent screen", needFor("gbp", { ...NONE, pick: { listing: true } })!.options[0], { label: "Pick your listing", href: "/dashboard/settings/integrations", channel: "google", back: null })
const site = needFor("site", NONE)!
eq("website page", site.title, "Connect your website and I’ll publish it")
eq("website: connect, or Copy it / Send it to my web person", site.alts, ["copy", "handoff"])
eq("website: the steps can go to the web person", site.handoff, "site")
ok("website: the custom script alone can't publish (site = a platform I can publish to)", !!needFor("site", { ...ALL, site: false }))
const email = needFor("email", NONE)!
eq("customer email", email.title, "Pick your email platform and I’ll put it there as a draft")
eq("email: pick the platform, or Copy / Download", email.alts, ["copy", "download"])
eq("lead tracking", needFor("leads", NONE)!.title, "Turn on lead tracking and I’ll count every call, email and form your marketing brings")
eq("lead tracking: opens its thread, steps can go to the web person", [needFor("leads", NONE)!.options[0].topic, needFor("leads", NONE)!.handoff], ["tracking", "tracking"])
eq("search console (owner's sentence)", needFor("searches", NONE)!.title, "Connect Search Console and I’ll show which searches you almost rank for")
eq("analytics: never asked while Google hasn't opened it", needFor("visits", { ...NONE, analyticsOpen: false }), null)
ok("analytics: asked where it is open", needFor("visits", NONE)?.key === "analytics")
for (const k of KINDS) {
  const n = needFor(k, NONE)
  if (!n) continue
  ok(`${k}: no dashes in owner copy`, !/[—–]/.test(`${n.title} ${n.approved} ${n.waiting}`) && !/ - /.test(n.title))
  ok(`${k}: first person`, /I’ll/.test(n.title) && !/\b(we|We|us)\b/.test(n.title))
  ok(`${k}: every button says what it does`, n.options.every((o) => o.label.length > 4 && (!!o.href || !!o.topic)))
}

// ── Team permissions: a member without connect rights is told who to ask ────
for (const k of KINDS) {
  const n = needFor(k, { ...NONE, canConnect: false })!
  ok(`member/${k}: no connect buttons, no steps email`, n.options.length === 0 && n.handoff === null)
  ok(`member/${k}: "Ask your account owner to …"`, /^Ask your account owner to (connect|pick|turn on) /.test(n.askOwner ?? ""))
}
eq("member: the sentence", needFor("social", { ...NONE, canConnect: false })!.askOwner, "Ask your account owner to connect Instagram, Facebook or LinkedIn.")
ok("member: copy still works (it changes nothing)", needFor("social", { ...NONE, canConnect: false })!.alts.includes("copy"))
ok("owner: never told to ask someone", KINDS.every((k) => needFor(k, NONE)!.askOwner === null))

// ── The round trip lands back beside the work ───────────────────────────────
eq("back: OAuth start gets ?return=", withBack(social.options[0], "/dashboard/social"), "/api/social/connect/meta?return=%2Fdashboard%2Fsocial")
eq("back: Google keeps its own params", withBack(needFor("gbp", NONE)!.options[0], "/dashboard?x=1"), "/api/integrations/google/connect?go=1&want=listing&return=%2Fdashboard%3Fx%3D1")
eq("back: an app page gets ?from=", withBack(site.options[0], "/dashboard/research?tab=ideas"), "/dashboard/settings/website?from=%2Fdashboard%2Fresearch%3Ftab%3Dideas")
eq("back: the hash stays last", withBack(email.options[0], "/dashboard"), "/dashboard/email?tab=flow&from=%2Fdashboard#platform")
eq("back: only app pages ride along", withBack(social.options[0], "https://evil.com/dashboard"), "/api/social/connect/meta")
eq("back: no page known yet", withBack(social.options[0], null), "/api/social/connect/meta")
eq("back: a chat-thread option has no link", withBack(needFor("leads", NONE)!.options[0], "/dashboard"), null)
// The paths these produce are ones the start routes and "Back to where I was" accept.
ok("back: the return path passes the signed-return check", safeReturnPath("/dashboard/social") === "/dashboard/social" && safeReturnPath("/dashboard?x=1") === "/dashboard?x=1")
ok("back: the from path passes the from check", safeFrom("/dashboard/research?tab=ideas") === "/dashboard/research?tab=ideas")

// ── Essentials: the only things setup asks for ──────────────────────────────
eq("essentials: local = voice, brand, Google listing", essentials({ local: true }), ["voice", "brand", "google"])
eq("essentials: online = voice, brand, website", essentials({ local: false }), ["voice", "brand", "site"])
ok("essentials: never social, email, tracking, ads or autopilot", [true, false].every((local) => !essentials({ local }).some((k) => ["social", "email", "tracking", "ads", "autopilot", "search"].includes(k))))

// ── Approved, waiting for a connection ──────────────────────────────────────
const w1: Waiting = { kind: "social", id: "post_1", at: "2026-11-29T10:00:00.000Z", title: "Post one" }
const w2: Waiting = { kind: "gbp", id: "gbp_1", at: "2026-11-29T10:01:00.000Z" }
const w3: Waiting = { kind: "site", id: "draft_1", at: "2026-11-29T10:02:00.000Z" }
let list = addWaiting(null, w1)
list = addWaiting(list, w2)
list = addWaiting(list, w3)
eq("waiting: kept in order", list.map((w) => w.id), ["post_1", "gbp_1", "draft_1"])
eq("waiting: approving twice keeps one", addWaiting(list, { ...w1, at: "2026-11-29T11:00:00.000Z" }).filter((w) => w.id === "post_1").length, 1)
ok("waiting: is it waiting?", isWaiting(list, "social", "post_1") && !isWaiting(list, "gbp", "post_1"))
eq("waiting: undo removes only that one", dropWaiting(list, "gbp", "gbp_1").map((w) => w.id), ["post_1", "draft_1"])
eq("waiting: the list is capped, newest kept", (() => { let l: Waiting[] = []; for (let i = 0; i < 80; i++) l = addWaiting(l, { kind: "social", id: `p${i}`, at: "x" }); return [l.length, l[l.length - 1].id] })(), [60, "p79"])
eq("release: a social connection sends only social", releasable(list, ["social"]).map((w) => w.id), ["post_1"])
eq("release: Google sends the Google update", releasable(list, ["google"]).map((w) => w.id), ["gbp_1"])
eq("release: the website sends the page", releasable(list, ["site"]).map((w) => w.id), ["draft_1"])
eq("release: Search Console or email releases nothing", [releasable(list, ["search"]), releasable(list, ["email"])], [[], []])
eq("release: nothing waiting", releasable(undefined, ["social"]), [])
eq("blocked: all three while nothing is connected", blocked(list, NONE).length, 3)
eq("blocked: connecting social unblocks its post", blocked(list, { ...NONE, social: true }).map((w) => w.kind), ["gbp", "site"])
eq("blocked: nothing once everything is connected", blocked(list, ALL), [])

// ── The sidebar badge counts only what blocks approved work ─────────────────
eq("badge: nothing waiting = no badge, however many optional connections are missing", blockingCount({ waiting: 0 }), 0)
eq("badge: three approvals waiting", blockingCount({ waiting: 3 }), 3)
eq("badge: an expired login with posts scheduled behind it counts once", blockingCount({ waiting: 0, brokenWithScheduled: 1 }), 1)
eq("badge: both", blockingCount({ waiting: 2, brokenWithScheduled: 1 }), 3)
eq("badge: never negative", blockingCount({ waiting: -4 }), 0)

// ── Tracking & Setup: one "Next step" card ──────────────────────────────────
const cands = (o: Partial<Record<string, Partial<StepCand>>> = {}): StepCand[] => ["gbp", "ga", "gsc", "site", "leads", "social", "email", "ads", "sales"].map((key) => ({ key, missing: true, ...(key === "ads" || key === "sales" ? { later: true } : {}), ...(o[key] ?? {}) }))
eq("next: nothing done yet = the first in order", pickNextStep(cands()), "gbp")
eq("next: the essential connection first (online business)", pickNextStep(cands({ site: { essential: true } })), "site")
eq("next: finished work behind a connection beats plain order", pickNextStep(cands({ social: { made: 3 } })), "social")
eq("next: the essential beats drafts", pickNextStep(cands({ gbp: { essential: true }, social: { made: 3 } })), "gbp")
eq("next: approved work waiting beats everything", pickNextStep(cands({ gbp: { essential: true }, site: { waiting: 1 }, social: { made: 5, broken: true } })), "site")
eq("next: more waiting wins", pickNextStep(cands({ site: { waiting: 1 }, social: { waiting: 4 } })), "social")
eq("next: a broken login beats an untouched essential", pickNextStep(cands({ gbp: { essential: true }, social: { broken: true } })), "social")
eq("next: connected ones are never offered", pickNextStep(cands({ gbp: { missing: false }, ga: { missing: false } })), "gsc")
eq("next: Skip for now shows the next one", pickNextStep(cands(), ["gbp"]), "ga")
eq("next: and the one after", pickNextStep(cands(), ["gbp", "ga"]), "gsc")
eq("next: a skipped one comes back when approved work waits on it", pickNextStep(cands({ gbp: { waiting: 1 } }), ["gbp"]), "gbp")
eq("next: ad accounts are never a next step (asked on the Ads page)", pickNextStep(cands({ gbp: { missing: false }, ga: { missing: false }, gsc: { missing: false }, site: { missing: false }, leads: { missing: false }, social: { missing: false }, email: { missing: false } })), null)
eq("next: everything skipped = no card", pickNextStep(cands(), ["gbp", "ga", "gsc", "site", "leads", "social", "email"]), null)
eq("next: nothing at all", pickNextStep([]), null)

// ── Ads: where should I run your ads? (choice vs the ad account allowance) ──
const growth = allowanceFor("growth", false, 0)
eq("allowance: Growth covers 1 ad account in total", growth, 1)
ok("choices", ADS_CHOICES.join() === "meta,google,both" && isAdsChoice("both") && !isAdsChoice("tiktok") && !isAdsChoice(null))
const none = { meta: false, google: false }
eq("ads: nothing chosen = ask, no card", adsView({ choice: null, connected: none, allowed: growth }), { ask: true, show: [], add: null, accounts: 0, allowed: 1, extra: 0, note: null })
const onlyMeta = adsView({ choice: "meta", connected: none, allowed: growth })
eq("ads: Meta chosen = ONLY the Meta card", onlyMeta.show, ["meta"])
ok("ads: Meta chosen = Google never shown, offered as 'Add Google Ads', covered by the plan", onlyMeta.add === "google" && onlyMeta.extra === 0 && onlyMeta.note === null && !onlyMeta.ask)
const onlyGoogle = adsView({ choice: "google", connected: none, allowed: growth })
ok("ads: Google chosen = ONLY the Google card, 'Add Facebook & Instagram ads'", onlyGoogle.show.join() === "google" && onlyGoogle.add === "meta" && onlyGoogle.extra === 0)
const both = adsView({ choice: "both", connected: none, allowed: growth })
eq("ads: Both = both cards", both.show, ["meta", "google"])
ok("ads: Both on plain Growth = 1 extra ad account, with the price", both.extra === 1 && both.add === null && !!both.note?.includes(EXTRA_AD_ACCOUNT_COPY) && both.note.includes("covers 1 ad account in total"))
ok("ads: Both with one add-on = covered", adsView({ choice: "both", connected: none, allowed: allowanceFor("growth", false, 1) }).extra === 0)
ok("ads: comped accounts are never told about extras", adsView({ choice: "both", connected: none, allowed: allowanceFor("growth", true, 0) }).note === null)
eq("ads: a connected platform always shows, whatever was chosen", adsView({ choice: "meta", connected: { meta: false, google: true }, allowed: growth }).show, ["meta", "google"])
eq("ads: connected and nothing chosen = that card, no question", [adsView({ choice: null, connected: { meta: true, google: false }, allowed: growth }).ask, adsView({ choice: null, connected: { meta: true, google: false }, allowed: growth }).show], [false, ["meta"]])
eq("both note: plain Growth", bothNote(1), `Your plan covers 1 ad account in total, so both means one extra ad account: ${EXTRA_AD_ACCOUNT_COPY}.`)
eq("both note: covered", [bothNote(2), bothNote(Infinity)], ["Both are covered by your plan.", "Both are covered by your plan."])
eq("the extra-account copy is the existing one", EXTRA_AD_ACCOUNT_COPY, "+$200/month per additional ad account (Google or Meta)")
// The choice only decides which card shows: the allowance itself is still enforced where accounts are picked.
ok("ads: the allowance rule still refuses a second account on plain Growth", !adAccountDecision({ picks: { google: "111", meta: null }, live: { google: [], meta: [] } }, growth, "meta", "act_222", true).ok)
ok("ads: no dashes in the notes", !/[—–]/.test(`${both.note} ${bothNote(1)} ${bothNote(2)}`))

// ── "Send this to my web person / ads person" ───────────────────────────────
ok("steps: the four technical steps", CONNECT_STEPS.join() === "site,tracking,search,gads" && isConnectStep("gads") && !isConnectStep("meta") && !isConnectStep(undefined))
eq("steps: who each one is for", HANDOFF_WHO, { site: "web person", tracking: "web person", search: "web person", gads: "ads person" })
const SNIP = '<script async src="https://alphaa.app/tag.js?id=brand_1"></script>'
for (const step of CONNECT_STEPS) {
  const m = connectEmail({ step, business: "Kanata Dental", owner: "Sam Lee", site: "kanatadental.example", snippet: SNIP, ownerEmail: "sam@kanatadental.example", managerId: "664-083-6362", requestedFor: null })
  ok(`${step}: names the business in the subject`, m.subject.startsWith("Kanata Dental: "))
  ok(`${step}: numbered steps, 3 of them`, m.lines.length === 3 && m.text.includes("1. ") && m.text.includes("3. "))
  ok(`${step}: no password, key or token is ever sent`, !/connection key|api key|token|c1\./i.test(m.text) && !/password is (?!shared)/i.test(m.text))
  ok(`${step}: no dashes`, !/[—–]/.test(`${m.subject} ${m.text}`))
  ok(`${step}: says how the owner finishes`, /Sam Lee/.test(m.lines.join(" ")))
}
const mSite = connectEmail({ step: "site", business: "Kanata Dental", snippet: SNIP })
ok("site: the plugin link and the one line", mSite.text.includes("https://alphaa.app/downloads/alphaa-connector.zip") && mSite.code === SNIP && mSite.text.includes(SNIP))
ok("site: no owner name = the business finishes", mSite.lines[2].includes("Kanata Dental then finishes"))
ok("tracking: carries the line", connectEmail({ step: "tracking", business: "B", snippet: SNIP }).code === SNIP)
ok("search: no code, the owner's address is who gets access", (() => { const m = connectEmail({ step: "search", business: "B", ownerEmail: "o@b.example" }); return m.code === null && m.lines[1].includes("o@b.example") })())
const gNew = connectEmail({ step: "gads", business: "B", managerId: "664-083-6362", requestedFor: null })
const gSent = connectEmail({ step: "gads", business: "B", managerId: "664-083-6362", requestedFor: "123-456-7890" })
ok("gads: before a request = ask for the 10 digit account ID", /10 digit account ID/.test(gNew.lines[0]) && gNew.code === null)
ok("gads: after a request = accept it, naming the account and my manager account", gSent.lines[0].includes("123-456-7890") && gSent.lines[1].includes("664-083-6362") && /Managers tab/.test(gSent.lines[1]))

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
