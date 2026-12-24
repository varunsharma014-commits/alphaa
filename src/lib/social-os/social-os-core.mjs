// SOCIAL-OS v1.0 (26 hard-fail checks, each scoped to the workflow it gates).
// One source for every brand and for Agent Winnie: growth-ops/social/core. Copies elsewhere are never edited (social/sync-core.sh).
// Pure and dependency-free: no network. A check with no data to judge is "unchecked", never a pass.
// classifier+human codes take a verdict from the caller in item.verdicts[code] ("pass" | "fail"); with none they are unchecked and requires_human_approval is true.
// Rule text: playbook/social-os.md section 7. Tests: node --test social/tests/
export const VERSION = "social-os-core 1.0 (SOCIAL-OS v1.0)"

export const WORKFLOWS = ["schedule", "post_publish", "video_publish", "reply", "sync"]
const ACTION_OF = { schedule: "blocks_schedule", post_publish: "blocks_post_publish", video_publish: "blocks_video_publish", reply: "blocks_reply", sync: "blocks_sync" }
export const POSTABLE = ["instagram", "facebook", "linkedin"]
export const PLAN_CADENCE = { starter: 1, pro: 3, growth: 3 }
export const THRESHOLDS = {
  _note: "Starting values from SOCIAL-OS v1.0. Tune on data.",
  window_days: 7, min_hours_apart: 36, near_duplicate_days: 60, near_duplicate_similarity: 0.8,
  headline_words: [4, 5], end_card_seconds: [4, 5], growth_review_weeks: 6,
}
// Cadence is a cost limit on what the agent generates. For the owner's own posts, moves and Post now it is a warning, never a blocker (owner decision 2026-12-24).
const OWNER_SOFT = ["ERR_SOCIAL_CADENCE_EXCEEDED", "ERR_SOCIAL_TOO_CLOSE"]
const DAY = 86_400_000, HOUR = 3_600_000

// code -> { actions, type, runsIn (warnings only), text }
const R = (actions, type, text, runsIn) => ({ actions, type, text, ...(runsIn ? { runsIn } : {}) })
const PUB = ["blocks_schedule", "blocks_post_publish", "blocks_video_publish"]
export const RULES = {
  ERR_SOCIAL_CHANNEL_NOT_CHOSEN: R(PUB, "deterministic", "Target is not connected, not approved, or not one the product can post to."),
  ERR_SOCIAL_CADENCE_EXCEEDED: R(PUB, "deterministic", "More posts on a channel in 7 days than the plan allows."),
  ERR_SOCIAL_TOO_CLOSE: R(PUB, "deterministic", "Another post on the same channel within 36 hours."),
  ERR_SOCIAL_FAILS_VALUE_TEST: R(["blocks_schedule"], "classifier+human", "Post teaches nothing a stranger can use."),
  ERR_SOCIAL_DUPLICATE_CROSSPOST: R(["blocks_post_publish", "blocks_video_publish"], "deterministic", "Same item uploaded separately to Instagram and Facebook."),
  ERR_SOCIAL_NEAR_DUPLICATE: R(["blocks_schedule"], "deterministic", "Text or image matches a post in the last 60 days."),
  ERR_SOCIAL_IMAGE_COUNT: R(["blocks_schedule"], "deterministic", "A single-image post has no image or more than one."),
  ERR_SOCIAL_HEADLINE_WORDS: R(["blocks_schedule"], "deterministic", "Image headline is not 4 to 5 words."),
  ERR_SOCIAL_STOCK_OR_WEB_IMAGE: R(["blocks_schedule", "blocks_post_publish"], "deterministic", "Image is stock or taken from the web."),
  ERR_SOCIAL_DISCLAIMER_IN_HEADLINE: R(["blocks_schedule"], "deterministic", "Headline carries a disclaimer."),
  ERR_SOCIAL_INVENTED_NUMBER: R(["blocks_schedule"], "deterministic", "A number is not in the owner's facts."),
  ERR_SOCIAL_REGULATED_NO_REVIEW: R(PUB, "classifier+human", "Regulated business and no person has read the post."),
  ERR_SOCIAL_PAID_UNDISCLOSED: R(["blocks_schedule"], "classifier+human", "Paid or gifted relationship with no disclosure."),
  ERR_SOCIAL_BRAND_BLEED: R(["blocks_schedule"], "deterministic", "Post names a sister brand."),
  ERR_SOCIAL_NO_OWNER_APPROVAL: R(["blocks_post_publish", "blocks_video_publish"], "deterministic", "No owner OK and Autopilot is off for this kind."),
  ERR_SOCIAL_VIDEO_NO_CAPTIONS: R(["blocks_video_publish"], "deterministic", "Video has no captions."),
  ERR_SOCIAL_VIDEO_NO_END_CTA: R(["blocks_video_publish"], "deterministic", "Video lacks a spoken CTA, the same CTA on screen, or a 4 to 5 second end card."),
  ERR_SOCIAL_AI_PERSON_NO_CONSENT: R(["blocks_video_publish"], "deterministic", "AI video of a real person with no recorded approval."),
  ERR_SOCIAL_AI_NOT_LABELED: R(["blocks_post_publish", "blocks_video_publish"], "deterministic", "Realistic AI media with no label set."),
  ERR_SOCIAL_WATERMARK: R(["blocks_video_publish"], "classifier+human", "Another app's watermark on the video."),
  ERR_SOCIAL_FOLLOW_TACTIC: R(["blocks_sync"], "deterministic", "A task follows or unfollows accounts."),
  ERR_SOCIAL_UNOFFICIAL_ACCESS: R(["blocks_sync"], "deterministic", "Access is not the official API."),
  ERR_SOCIAL_REPLY_NOT_APPROVED: R(["blocks_reply"], "deterministic", "A comment reply would post without a person's OK."),
  ERR_SOCIAL_LINK_IN_BODY: R(["warning"], "deterministic", "URL in a LinkedIn or Facebook body.", ["schedule", "post_publish"]),
  ERR_SOCIAL_FOLLOWING_EXCEEDS_FOLLOWERS: R(["warning"], "deterministic", "Following is above followers.", ["sync", "schedule"]),
  ERR_SOCIAL_NO_GROWTH_REVIEW: R(["warning"], "deterministic", "6 weeks of posts and no growth review.", ["schedule"]),
}
export const ALL_SOCIAL_CODES = Object.keys(RULES)

const known = (v) => v !== undefined && v !== null && !(typeof v === "number" && Number.isNaN(v))
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()
const words = (s) => String(s ?? "").trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
const nums = (s) => (String(s ?? "").match(/\d[\d,.]*/g) ?? []).map((x) => x.replace(/[,.]+$/, "").replace(/,/g, ""))
const t = (v) => (known(v) ? Date.parse(v) : NaN)
const jaccard = (a, b) => { const A = new Set(norm(a).split(" ")), B = new Set(norm(b).split(" ")); if (!A.size || !B.size) return 0; let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i) }
const PASS = { status: "pass" }
const FAIL = (detail) => ({ status: "fail", detail })
const UNK = (detail) => ({ status: "unchecked", detail })
const verdict = (item, code, what) => { const v = item.verdicts?.[code]; return v === "pass" ? PASS : v === "fail" ? FAIL(what) : UNK(`A person must decide: ${what}`) }
const ownerWritten = (item) => item.owner_written === true
const isVideo = (item) => item.kind === "video"

/** Cadence cap for a plan: the plan sets it, the config may only lower it. null = plan unknown. */
export function capFor(config = {}) {
  const base = PLAN_CADENCE[String(config.plan ?? "").toLowerCase()]
  if (base === undefined) return null
  const o = Number(config.cadence_per_week)
  return Number.isFinite(o) && o > 0 ? Math.min(base, Math.floor(o)) : base
}

const sameAccount = (item, p) => (item.accounts ?? []).some((a) => a.id === p.account_id)
const others = (item) => (item.recent_posts ?? []).filter((p) => p.id !== item.id)

const CHECKS = {
  ERR_SOCIAL_CHANNEL_NOT_CHOSEN(item, config) {
    if (config.social_approved !== true) return FAIL("the owner has not approved social posting yet")
    const accs = item.accounts
    if (!Array.isArray(accs)) return UNK("Needs the accounts this item targets.")
    if (!accs.length) return FAIL("no account to post to")
    const connected = config.platforms_connected
    if (!Array.isArray(connected)) return UNK("Needs the platforms the owner connected.")
    const bad = accs.map((a) => a.platform).filter((p) => !POSTABLE.includes(p) || !connected.includes(p))
    return bad.length ? FAIL(`not connected or not postable: ${[...new Set(bad)].join(", ")}`) : PASS
  },
  ERR_SOCIAL_CADENCE_EXCEEDED(item, config) {
    const cap = capFor(config)
    if (cap === null) return UNK("Needs the plan to know the weekly cap.")
    if (!Array.isArray(item.recent_posts) || !known(item.at)) return UNK("Needs the other posts on the channel and the time of this one.")
    const at = t(item.at); if (Number.isNaN(at)) return UNK("Needs a valid time for this post.")
    for (const a of item.accounts ?? []) {
      const times = others(item).filter((p) => p.account_id === a.id).map((p) => t(p.at)).filter((x) => !Number.isNaN(x))
      const all = [...times, at].sort((x, y) => x - y)
      for (const s of all) {
        const inWin = all.filter((x) => x >= s && x < s + THRESHOLDS.window_days * DAY)
        if (inWin.includes(at) && s <= at && at < s + THRESHOLDS.window_days * DAY && inWin.length > cap) return FAIL(`${inWin.length} posts in 7 days on one channel (plan allows ${cap})`)
      }
    }
    return PASS
  },
  ERR_SOCIAL_TOO_CLOSE(item) {
    if (!Array.isArray(item.recent_posts) || !known(item.at)) return UNK("Needs the other posts on the channel and the time of this one.")
    const at = t(item.at); if (Number.isNaN(at)) return UNK("Needs a valid time for this post.")
    for (const p of others(item)) if (sameAccount(item, p)) { const d = Math.abs(t(p.at) - at); if (d < THRESHOLDS.min_hours_apart * HOUR) return FAIL(`${Math.round(d / HOUR)} hours from another post on the same channel (need 36)`) }
    return PASS
  },
  ERR_SOCIAL_FAILS_VALUE_TEST(item) { return ownerWritten(item) ? PASS : verdict(item, "ERR_SOCIAL_FAILS_VALUE_TEST", "does a stranger learn one thing they can use?") },
  ERR_SOCIAL_DUPLICATE_CROSSPOST(item) {
    if (item.separate_upload === true) return FAIL("uploaded separately to Instagram and Facebook")
    if (!Array.isArray(item.recent_posts)) return item.separate_upload === false ? PASS : UNK("Needs the recent posts to look for a copy on the other channel.")
    const mine = new Set((item.accounts ?? []).map((a) => a.platform))
    for (const p of others(item)) {
      if (!["instagram", "facebook"].includes(p.platform) || mine.has(p.platform)) continue
      if (!(mine.has("instagram") || mine.has("facebook"))) continue
      const at = t(item.at ?? p.at), pt = t(p.at)
      if (Math.abs(at - pt) > THRESHOLDS.window_days * DAY) continue
      if ((known(p.image_id) && p.image_id === item.image_id) || jaccard(p.text, item.text) >= THRESHOLDS.near_duplicate_similarity) return FAIL(`the same item already went to ${p.platform} as its own post`)
    }
    return PASS
  },
  ERR_SOCIAL_NEAR_DUPLICATE(item) {
    if (!Array.isArray(item.recent_posts)) return UNK("Needs the posts of the last 60 days.")
    const at = t(item.at ?? item.now); const when = Number.isNaN(at) ? Date.now() : at
    for (const p of others(item)) {
      const age = Math.abs(when - t(p.at)); if (age > THRESHOLDS.near_duplicate_days * DAY) continue
      if ((known(p.image_id) && p.image_id === item.image_id) || jaccard(p.text, item.text) >= THRESHOLDS.near_duplicate_similarity) return FAIL("matches a post from the last 60 days")
    }
    return PASS
  },
  ERR_SOCIAL_IMAGE_COUNT(item) {
    if (ownerWritten(item) || isVideo(item) || item.kind === "reply") return PASS
    if (!known(item.image_count)) return UNK("Needs the number of images.")
    if (item.kind === "carousel") return item.image_count >= 2 ? PASS : FAIL(`a carousel has ${item.image_count} images`)
    return item.image_count === 1 ? PASS : FAIL(`${item.image_count} images, need exactly one`)
  },
  ERR_SOCIAL_HEADLINE_WORDS(item) {
    if (ownerWritten(item) || isVideo(item)) return PASS
    if (!known(item.headline)) return UNK("Needs the headline on the image.")
    const n = words(item.headline).length, [lo, hi] = THRESHOLDS.headline_words
    return n >= lo && n <= hi ? PASS : FAIL(`headline is ${n} words, needs 4 or 5`)
  },
  ERR_SOCIAL_STOCK_OR_WEB_IMAGE(item) {
    if (!known(item.image_source)) return item.image_count === 0 || ownerWritten(item) ? PASS : UNK("Needs where the image came from.")
    return ["stock", "web", "third_party"].includes(item.image_source) ? FAIL(`image source is ${item.image_source}`) : PASS
  },
  ERR_SOCIAL_DISCLAIMER_IN_HEADLINE(item) {
    if (!known(item.headline)) return UNK("Needs the headline on the image.")
    return /\b(illustrative|for illustration|illustration only|results may vary|not (financial|legal|medical) advice|disclaimer|terms apply|conditions apply)\b/i.test(item.headline) ? FAIL("disclaimer wording in the headline") : PASS
  },
  ERR_SOCIAL_INVENTED_NUMBER(item, config) {
    if (ownerWritten(item)) return PASS
    const allowed = known(item.allowed_numbers) ? item.allowed_numbers : config.owner_facts_numbers
    if (!Array.isArray(allowed)) return UNK("Needs the numbers the owner confirmed.")
    const ok = new Set(allowed.map((x) => String(x).replace(/,/g, "")))
    const bad = [...new Set(nums(`${item.text ?? ""}\n${item.headline ?? ""}`).filter((n) => !ok.has(n)))]
    return bad.length ? FAIL(`not in the owner's facts: ${bad.join(", ")}`) : PASS
  },
  ERR_SOCIAL_REGULATED_NO_REVIEW(item, config) {
    const v = config.regulated_vertical
    if (!known(v)) return UNK("Needs the business's regulated vertical.")
    if (v === "none") return PASS
    if (item.human_reviewed === true) return PASS
    return item.verdicts?.ERR_SOCIAL_REGULATED_NO_REVIEW === "fail" || item.human_reviewed === false ? FAIL(`${v} business and no person has read it`) : UNK("A person must read this before it goes out.")
  },
  ERR_SOCIAL_PAID_UNDISCLOSED(item) {
    if (known(item.paid_relationship)) return item.paid_relationship.present && !item.paid_relationship.disclosed ? FAIL("paid or gifted relationship with no disclosure line") : PASS
    return verdict(item, "ERR_SOCIAL_PAID_UNDISCLOSED", "is there a paid or gifted relationship that needs a disclosure?")
  },
  ERR_SOCIAL_BRAND_BLEED(item, config) {
    if (!Array.isArray(config.sisters_no_bleed) || !config.sisters_no_bleed.length) return UNK("No sister brand names are configured.")
    const text = norm(`${item.text ?? ""} ${item.headline ?? ""}`)
    const hit = config.sisters_no_bleed.find((n) => text.includes(norm(n)))
    return hit ? FAIL(`names ${hit}`) : PASS
  },
  ERR_SOCIAL_NO_OWNER_APPROVAL(item, config) {
    const a = item.approval
    if (!known(a)) return UNK("Needs to know whether the owner approved it.")
    if (a.owner_ok === true) return PASS
    const kind = item.kind === "carousel" ? "carousel" : item.kind === "video" ? "video" : "image_post"
    if (a.autopilot_on === true && (config.autopilot_kinds ?? []).includes(kind)) return PASS
    if (a.owner_ok === false || a.autopilot_on === false) return FAIL("no owner OK and Autopilot is off for this kind")
    return UNK("Needs to know whether the owner approved it.")
  },
  ERR_SOCIAL_VIDEO_NO_CAPTIONS(item) {
    if (!isVideo(item)) return PASS
    const v = item.video; if (!known(v) || !known(v.captions)) return UNK("Needs to know whether the video has captions.")
    return v.captions ? PASS : FAIL("no captions")
  },
  ERR_SOCIAL_VIDEO_NO_END_CTA(item) {
    if (!isVideo(item)) return PASS
    const v = item.video; if (!known(v) || !["spoken_cta", "onscreen_cta", "end_card_seconds"].some((k) => known(v[k]))) return UNK("Needs the spoken call to action, the on-screen one and the end card length.")
    const miss = []
    if (v.spoken_cta === false) miss.push("spoken call to action")
    if (v.onscreen_cta === false) miss.push("on-screen call to action")
    if (known(v.end_card_seconds) && (v.end_card_seconds < THRESHOLDS.end_card_seconds[0] || v.end_card_seconds > THRESHOLDS.end_card_seconds[1])) miss.push(`end card of ${v.end_card_seconds} seconds (need 4 to 5)`)
    if (miss.length) return FAIL(`missing: ${miss.join(", ")}`)
    return ["spoken_cta", "onscreen_cta", "end_card_seconds"].every((k) => known(v[k])) ? PASS : UNK("Needs all three: spoken call to action, on-screen one, end card length.")
  },
  ERR_SOCIAL_AI_PERSON_NO_CONSENT(item) {
    if (!isVideo(item)) return PASS
    const v = item.video; if (!known(v) || !known(v.ai_person)) return UNK("Needs to know whether the video shows an AI version of a real person.")
    return v.ai_person && v.ai_person_consent !== true ? FAIL("AI video of a real person with no recorded approval") : PASS
  },
  ERR_SOCIAL_AI_NOT_LABELED(item) {
    if (!known(item.ai_realistic)) return UNK("Needs to know whether the media is realistic AI.")
    return item.ai_realistic && item.ai_label_set !== true ? FAIL("realistic AI media with no label") : PASS
  },
  ERR_SOCIAL_WATERMARK(item) { return isVideo(item) ? verdict(item, "ERR_SOCIAL_WATERMARK", "does the video carry another app's watermark?") : PASS },
  ERR_SOCIAL_FOLLOW_TACTIC(item) {
    if (!known(item.task)) return UNK("Needs the task's actions.")
    const bad = (item.task.actions ?? []).filter((x) => /follow|unfollow/i.test(x))
    return bad.length ? FAIL(`task does: ${[...new Set(bad)].join(", ")}`) : PASS
  },
  ERR_SOCIAL_UNOFFICIAL_ACCESS(item) {
    if (!known(item.access_method)) return UNK("Needs how the platform is reached.")
    return item.access_method === "official_api" ? PASS : FAIL(`access is ${item.access_method}`)
  },
  ERR_SOCIAL_REPLY_NOT_APPROVED(item) {
    if (item.kind !== "reply") return PASS
    const r = item.reply; if (!known(r) || !known(r.auto_post)) return UNK("Needs to know whether the reply posts without a person.")
    return r.auto_post || r.approved_by_person === false ? FAIL("reply would post without a person's OK") : PASS
  },
  ERR_SOCIAL_LINK_IN_BODY(item) {
    const plats = (item.accounts ?? []).map((a) => a.platform)
    if (!plats.some((p) => p === "linkedin" || p === "facebook")) return PASS
    if (!known(item.text)) return UNK("Needs the post text.")
    return /https?:\/\/\S+|\bwww\.\S+/i.test(item.text) ? FAIL("a link in the body; put it in the first comment") : PASS
  },
  ERR_SOCIAL_FOLLOWING_EXCEEDS_FOLLOWERS(item) {
    const s = item.account_stats; if (!known(s) || !known(s.followers) || !known(s.following)) return UNK("Needs follower and following counts.")
    return s.following > s.followers ? FAIL(`following ${s.following}, followers ${s.followers}`) : PASS
  },
  ERR_SOCIAL_NO_GROWTH_REVIEW(item) {
    if (!known(item.weeks_posting) || !known(item.growth_reviewed)) return UNK("Needs how long posting has run and whether growth was reviewed.")
    return item.weeks_posting >= THRESHOLDS.growth_review_weeks && !item.growth_reviewed ? FAIL(`${item.weeks_posting} weeks of posts and no growth review`) : PASS
  },
}

/**
 * Gate one workflow. item and config are plain data; leave a field out when it is not known.
 * item.initiator: "agent" (default) | "owner". For "owner", the cadence codes (CADENCE_EXCEEDED, TOO_CLOSE) are warnings; every safety code still blocks.
 * workflow: "schedule" | "post_publish" | "video_publish" | "reply" | "sync"
 * Returns { ok, blockers[], warnings[], unchecked[], requires_human_approval, workflow, version }.
 * ok = no blocker. It never means "everything was checked": read unchecked[].
 * ctx: { skip?: string[] } codes to skip when another gate already judged them (they are then listed in skipped[]).
 */
export function gate(workflow, item = {}, config = {}, ctx = {}) {
  if (!WORKFLOWS.includes(workflow)) throw new Error(`unknown workflow ${workflow}`)
  const action = ACTION_OF[workflow]
  const out = { version: VERSION, workflow, ok: true, blockers: [], warnings: [], unchecked: [], skipped: [], requires_human_approval: false }
  for (const [code, rule] of Object.entries(RULES)) {
    const blocks = rule.actions.includes(action)
    const warns = rule.actions.includes("warning") && (rule.runsIn ?? []).includes(workflow)
    if (!blocks && !warns) continue
    if ((ctx.skip ?? []).includes(code)) { out.skipped.push(code); continue }
    const r = CHECKS[code](item, config)
    if (r.status === "pass") continue
    if (r.status === "unchecked") { out.unchecked.push({ code, type: rule.type, text: r.detail }); if (rule.type === "classifier+human") out.requires_human_approval = true; continue }
    const soft = blocks && item.initiator === "owner" && OWNER_SOFT.includes(code)
    const entry = { code, action: blocks && !soft ? action : "warning", type: rule.type, detail: r.detail }
    if (blocks && !soft) out.blockers.push(entry); else out.warnings.push(entry)
  }
  out.ok = out.blockers.length === 0
  return out
}
export const gateSchedule = (item, config, ctx) => gate("schedule", item, config, ctx)
export const gatePostPublish = (item, config, ctx) => gate("post_publish", item, config, ctx)
export const gateVideoPublish = (item, config, ctx) => gate("video_publish", item, config, ctx)
export const gateReply = (item, config, ctx) => gate("reply", item, config, ctx)
export const gateSync = (item, config, ctx) => gate("sync", item, config, ctx)
