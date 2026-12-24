// The shared social checks on Agent Winnie's own posts. Offline, no network, no DB.   npx tsx scripts/test-social-os.ts
import assert from "node:assert/strict"
import { ALL_SOCIAL_CODES, gate, gateSync } from "../src/lib/social-os/social-os-core.mjs"
import { creativeSkips, firstFreeTime, gatePost, postItem, socialConfig, summarise, verticalOf, type PostCtx } from "../src/lib/social-os/client"
import { planKey, PLAN_LIMITS } from "../src/lib/plan-limits"
import type { SocialAccount, SocialPost } from "../src/lib/social/types"

const acc = (id: string, platform: SocialAccount["platform"]): SocialAccount => ({ id, platform, externalId: id, name: id, tokenEnc: "x", status: "active", connectedAt: "2026-12-01T00:00:00Z" })
const FB = acc("fb1", "facebook"), IG = acc("ig1", "instagram"), TT = acc("tt1", "tiktok")
const post = (o: Partial<SocialPost> = {}): SocialPost => ({ id: "p1", text: "Three ways to keep bread fresh. Wrap it in cloth.", imageId: "img1", accountIds: ["fb1"], status: "draft", source: "week", title: "Keep bread fresh longer", ...o })
const cfg = (plan: string, accounts = [FB, IG], extra: object = {}) => ({ ...socialConfig({ plan, planKeyOf: planKey, hasMarketing: true, accounts, businessType: "Bakery" }), ...extra })
const ctx = (o: Partial<PostCtx> = {}): PostCtx => ({ accounts: [FB, IG], posts: [], at: "2026-12-30T15:00:00Z", ownerOk: true, autopilot: false, initiator: "agent", ...o })
const day = (n: number, h = 15) => `2026-12-${String(n).padStart(2, "0")}T${String(h).padStart(2, "0")}:00:00Z`
const sched = (id: string, at: string, accountIds = ["fb1"]): SocialPost => post({ id, status: "scheduled", scheduledFor: at, accountIds, imageId: "i" + id, text: "Another post number " + id + " about something else entirely" })

// 1. The default week post passes on every plan, with the creative checks' own skips listed.
for (const p of ["starter", "pro", "growth"]) {
  const g = gatePost("schedule", post(), cfg(p), ctx(), true)
  assert.equal(g.block, null, p + " " + g.block)
  assert.deepEqual(g.result.skipped.sort(), [])
}
const withCreative = post({ creative: { picked: {} } as never })
assert.deepEqual(creativeSkips(withCreative), ["ERR_SOCIAL_HEADLINE_WORDS", "ERR_SOCIAL_INVENTED_NUMBER"])
assert.deepEqual(gatePost("schedule", withCreative, cfg("pro"), ctx()).result.skipped.sort(), ["ERR_SOCIAL_HEADLINE_WORDS", "ERR_SOCIAL_INVENTED_NUMBER"])

// 2. Cadence comes from lib/plan-limits.ts: the plan's promise is the core's cap.
assert.equal(PLAN_LIMITS.starter.promise.socialPerWeek, 1); assert.equal(PLAN_LIMITS.pro.promise.socialPerWeek, 3); assert.equal(PLAN_LIMITS.growth.promise.socialPerWeek, 3)
for (const k of ["starter", "pro", "growth"] as const) assert.equal(cfg(k).plan, k)
const one = [sched("a", day(27))]
assert.match(gatePost("schedule", post(), cfg("starter"), ctx({ posts: one }), true).block ?? "", /plan has that many a week/)
assert.equal(gatePost("schedule", post(), cfg("pro"), ctx({ posts: one }), true).block, null)
const three = [sched("a", day(24)), sched("b", day(26)), sched("c", day(28))]
assert.ok(gatePost("schedule", post(), cfg("pro"), ctx({ posts: three }), true).block)
// 36 hours: 24 hours after another post on the same page is too close; a different page is fine.
assert.match(gatePost("schedule", post(), cfg("pro"), ctx({ posts: [sched("a", day(29))] }), true).block ?? "", /too close/)
assert.equal(gatePost("schedule", post({ accountIds: ["ig1"] }), cfg("pro"), ctx({ posts: [sched("a", day(29))] }), true).block, null)

// 2b. The owner's own steps: cadence and 36 hours are a plain note, never a stop. Safety still stops.
const own = gatePost("schedule", post(), cfg("starter"), ctx({ posts: one, ownerOk: true, initiator: "owner" }), true)
assert.equal(own.block, null); assert.match(own.warnings.join(" "), /because you asked/)
assert.equal(gatePost("schedule", post({ source: "manual" }), cfg("starter"), ctx({ posts: one, ownerOk: false, initiator: undefined }), true).block, null)
assert.ok(gatePost("schedule", post({ imageId: null }), cfg("starter"), ctx({ posts: one, initiator: "owner" }), true).codes.includes("ERR_SOCIAL_IMAGE_COUNT"))
assert.ok(gatePost("schedule", post(), cfg("starter"), ctx({ posts: one, ownerOk: false, autopilot: true }), true).block) // autopilot is the agent

// 3. The week run's time picker: moves a post to the first free time, never past the week; a full week gives null.
const w = new Date(day(29, 15))
const at = firstFreeTime(w, post(), cfg("pro"), { accounts: [FB, IG], posts: [sched("a", day(29))], ownerOk: true, autopilot: false })
assert.ok(at && at.getTime() - Date.parse(day(29)) >= 36 * 3_600_000, String(at))
assert.equal(firstFreeTime(w, post(), cfg("starter"), { accounts: [FB, IG], posts: [sched("a", day(28))], ownerOk: true, autopilot: false }), null)
assert.ok(firstFreeTime(w, post(), cfg("starter"), { accounts: [FB, IG], posts: [], ownerOk: true, autopilot: false }))

// 4. Channels: TikTok and X are not postable; a missing connection is not approval.
const tt = gatePost("schedule", post({ accountIds: ["tt1"] }), cfg("pro", [FB, TT]), ctx({ accounts: [FB, TT] }), true)
assert.ok(tt.codes.includes("ERR_SOCIAL_CHANNEL_NOT_CHOSEN"))
assert.ok(gatePost("schedule", post(), socialConfig({ plan: "pro", planKeyOf: planKey, hasMarketing: true, accounts: [] }), ctx({ accounts: [] }), true).codes.includes("ERR_SOCIAL_CHANNEL_NOT_CHOSEN"))
assert.ok(gatePost("schedule", post(), socialConfig({ plan: "free", planKeyOf: planKey, hasMarketing: false, accounts: [FB] }), ctx(), true).codes.includes("ERR_SOCIAL_CHANNEL_NOT_CHOSEN"))

// 5. One post to Instagram and Facebook is one upload. A second post with the same picture on the other page is a duplicate.
assert.equal(gatePost("post_publish", post({ accountIds: ["fb1", "ig1"] }), cfg("pro"), ctx(), true).block, null)
const dupe = gatePost("post_publish", post({ accountIds: ["ig1"] }), cfg("pro"), ctx({ posts: [{ ...sched("z", day(28)), imageId: "img1", text: post().text }] }), true)
assert.ok(dupe.codes.includes("ERR_SOCIAL_DUPLICATE_CROSSPOST"), dupe.codes.join())

// 6. Approval: an autopilot post publishes only while Autopilot is on; an unapproved one is held.
assert.ok(gatePost("post_publish", post(), cfg("pro"), ctx({ ownerOk: false, autopilot: false }), true).codes.includes("ERR_SOCIAL_NO_OWNER_APPROVAL"))
assert.equal(gatePost("post_publish", post(), socialConfig({ plan: "pro", planKeyOf: planKey, hasMarketing: true, accounts: [FB], autopilotSocial: "auto" }), ctx({ ownerOk: false, autopilot: true }), true).block, null)

// 7. Pictures: stock is blocked, a made-for-you picture is fine, an unknown source is unchecked and never passed.
assert.ok(gate("schedule", { ...postItem(post(), ctx()), image_source: "stock" }, cfg("pro")).blockers.some((b) => b.code === "ERR_SOCIAL_STOCK_OR_WEB_IMAGE"))
const canva = gatePost("schedule", post({ source: "manual" }), cfg("pro"), ctx(), true)
assert.equal(canva.block, null)
const unk = gatePost("schedule", post({ source: undefined }), cfg("pro"), ctx(), true)
assert.ok(unk.result.unchecked.some((u) => u.code === "ERR_SOCIAL_STOCK_OR_WEB_IMAGE"))
assert.ok(gatePost("schedule", post({ imageId: null }), cfg("pro"), ctx(), true).codes.includes("ERR_SOCIAL_IMAGE_COUNT"))
assert.ok(gatePost("schedule", post({ title: "Fresh bread" }), cfg("pro"), ctx(), true).codes.includes("ERR_SOCIAL_HEADLINE_WORDS"))

// 8. Videos: the owner's own library file has no caption or end card data, so those checks are unchecked, not passed.
const vid = gatePost("video_publish", post({ videoAssetId: "v1", imageId: null }), cfg("pro"), ctx(), true)
assert.equal(vid.block, null)
for (const c of ["ERR_SOCIAL_VIDEO_NO_CAPTIONS", "ERR_SOCIAL_VIDEO_NO_END_CTA", "ERR_SOCIAL_AI_PERSON_NO_CONSENT", "ERR_SOCIAL_WATERMARK"]) assert.ok(vid.result.unchecked.some((u) => u.code === c), c)
assert.equal(vid.requiresHuman, true)

// 9. Regulated business: autopilot alone is not a person's read; the owner's OK is.
assert.equal(verticalOf("Dental clinic"), "health"); assert.equal(verticalOf("Bakery"), "none"); assert.equal(verticalOf(null), undefined)
const dental = socialConfig({ plan: "pro", planKeyOf: planKey, hasMarketing: true, accounts: [FB], businessType: "Dental clinic", autopilotSocial: "auto" })
assert.ok(gatePost("post_publish", post(), dental, ctx({ ownerOk: false, autopilot: true }), true).codes.includes("ERR_SOCIAL_REGULATED_NO_REVIEW"))
assert.equal(gatePost("post_publish", post(), dental, ctx({ ownerOk: true }), true).block, null)

// 10. Kill switch and plain words: no codes in the owner's text; off = warnings only.
const blocked = gatePost("schedule", post({ imageId: null }), cfg("pro"), ctx(), true)
assert.ok(blocked.block && !/ERR_|social-os/i.test(blocked.block)); assert.ok(!/[\u2014\u2013!]/.test(blocked.block!))
const off = summarise(blocked.result, false); assert.equal(off.block, null); assert.ok(off.warnings.length)

// 11. Sync: the product reads stats through each platform's API only; a follow loop would stop.
assert.equal(gateSync({ access_method: "official_api", task: { actions: ["read_post_stats"] } }, {}).ok, true)
assert.equal(gateSync({ access_method: "official_api", task: { actions: ["follow"] } }, {}).ok, false)
assert.equal(gateSync({ access_method: "browser_automation", task: { actions: [] } }, {}).ok, false)

assert.equal(ALL_SOCIAL_CODES.length, 26)
console.log("social-os: ok")
