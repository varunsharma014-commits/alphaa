// The shared social checks (social-os-core.mjs, copied from the shared source, never edited here) for ONE customer's post.
// Nothing is inherited from Winnie or another customer. A check with no data to judge is "unchecked": it is counted and shown, never passed.
// Blockers stop that one step (schedule or publish) and say why in plain first-person words. Warnings never stop it.
// Set SOCIAL_OS_ENFORCE=off to show blockers as warnings only (a kill switch, not the default).
// Copy, headline words and numbers are already checked by lib/creative when it wrote the post: those checks are skipped here, not repeated.
// Pure: no database. The database side is run.ts. Tests: scripts/test-social-os.ts
import { gate, PLAN_CADENCE, type GateResult, type SocialConfig, type SocialItem, type Workflow } from "./social-os-core.mjs"
import type { SocialAccount, SocialPost } from "@/lib/social/types"

/** The plain words the owner reads, per code. Each is the rulebook's "what the customer sees" line where it has one. */
const SAY: Record<string, (d: string) => string> = {
  ERR_SOCIAL_CHANNEL_NOT_CHOSEN: () => "I cannot post that yet. Connect the account you want me to post to, then I will send it there.",
  ERR_SOCIAL_CADENCE_EXCEEDED: () => "You already have a post going out on that page this week, and your plan has that many a week. I will hold this one for next week.",
  ERR_SOCIAL_TOO_CLOSE: () => "This is too close to your last post on that page. I will move it a day or more.",
  ERR_SOCIAL_FAILS_VALUE_TEST: () => "I cannot see that this post teaches anything yet. What would a customer learn from it?",
  ERR_SOCIAL_DUPLICATE_CROSSPOST: () => "This would post twice, once on Instagram and once on Facebook. I will send it once to both.",
  ERR_SOCIAL_NEAR_DUPLICATE: () => "You posted almost the same thing in the last two months. I will write a fresh one instead.",
  ERR_SOCIAL_IMAGE_COUNT: () => "A post needs exactly one picture. I will fix that before it goes out.",
  ERR_SOCIAL_HEADLINE_WORDS: () => "The words on the picture should be 4 or 5 words. I will shorten them.",
  ERR_SOCIAL_STOCK_OR_WEB_IMAGE: () => "This image is from a stock site or the web. I only post pictures I make for you or you took. Want me to make one?",
  ERR_SOCIAL_DISCLAIMER_IN_HEADLINE: () => "The headline carries small print. I will move it to a small note under the picture.",
  ERR_SOCIAL_INVENTED_NUMBER: (d) => `This post has a number I cannot find in your facts (${d.replace(/^not in the owner's facts: /, "")}). Which figure should I use?`,
  ERR_SOCIAL_REGULATED_NO_REVIEW: () => "Your kind of business needs a person to read each post before it goes out. Read this one and tell me yes.",
  ERR_SOCIAL_PAID_UNDISCLOSED: () => "This post mentions a free gift or a paid partner. I will add a line that says so, so readers know.",
  ERR_SOCIAL_BRAND_BLEED: () => "This post names another brand of yours. I will take that out.",
  ERR_SOCIAL_NO_OWNER_APPROVAL: () => "I need your OK before this goes out.",
  ERR_SOCIAL_VIDEO_NO_CAPTIONS: () => "This video has no captions. Add them and I will schedule it.",
  ERR_SOCIAL_VIDEO_NO_END_CTA: () => "Your video ends with no next step. Tell me what you want viewers to do, and I will add it on screen and say it at the end.",
  ERR_SOCIAL_AI_PERSON_NO_CONSENT: () => "This uses a real person's likeness. I need their OK in writing before I post it.",
  ERR_SOCIAL_AI_NOT_LABELED: () => "This looks like realistic AI media. I will add the label before it goes out.",
  ERR_SOCIAL_WATERMARK: () => "This video has another app's logo on it. Send me the clean file.",
  ERR_SOCIAL_FOLLOW_TACTIC: () => "I never follow or unfollow accounts. Followers come from useful posts and comments.",
  ERR_SOCIAL_UNOFFICIAL_ACCESS: () => "I only use each platform's own connection. I will not use anything else.",
  ERR_SOCIAL_REPLY_NOT_APPROVED: () => "I never post a reply to a comment on my own. Read it and tap approve.",
  ERR_SOCIAL_LINK_IN_BODY: () => "There is a link in the post. It reaches more people in the first comment.",
  ERR_SOCIAL_FOLLOWING_EXCEEDS_FOLLOWERS: () => "You follow more accounts than follow you. I would stop following for now.",
  ERR_SOCIAL_NO_GROWTH_REVIEW: () => "Six weeks in, I have not looked at your growth with you yet. Let us do that before posting more.",
}
/** The owner started this step, so cadence is advice, not a stop. */
const SAY_OWNER: Record<string, string> = {
  ERR_SOCIAL_CADENCE_EXCEEDED: "That is more posts this week than your plan plans for me. I went ahead because you asked.",
  ERR_SOCIAL_TOO_CLOSE: "That is close to your last post on that page. I went ahead because you asked.",
}
const say = (code: string, detail: string, soft = false) => (soft && SAY_OWNER[code]) || (SAY[code] ?? (() => "I could not check this."))(detail)

export type SocialGate = {
  /** Plain text when this step must stop, else null. */
  block: string | null
  /** Plain lines shown with the result; they never stop it. */
  warnings: string[]
  /** How many checks had no data, so were not judged (never counted as passed). */
  unchecked: number
  /** A person must decide something the code cannot (their OK is that decision). */
  requiresHuman: boolean
  /** Codes that stopped it. */
  codes: string[]
  result: GateResult
}

export function summarise(result: GateResult, enforce = process.env.SOCIAL_OS_ENFORCE !== "off"): SocialGate {
  const lines = (f: { code: string; detail: string }[], soft = false) => f.map((x) => say(x.code, x.detail, soft))
  return {
    block: enforce && result.blockers.length ? Array.from(new Set(lines(result.blockers))).join(" ") : null,
    warnings: [...lines(result.warnings, true), ...(enforce ? [] : lines(result.blockers))],
    unchecked: result.unchecked.length,
    requiresHuman: result.requires_human_approval,
    codes: result.blockers.map((b) => b.code),
    result,
  }
}

/** A business type in the owner's words to the rulebook's vertical. undefined = unknown (the check stays unchecked). */
export function verticalOf(businessType: string | null | undefined): SocialConfig["regulated_vertical"] {
  const b = (businessType ?? "").toLowerCase().trim()
  if (!b) return undefined
  if (/clinic|dental|dentist|doctor|physio|chiropract|medical|health|therap|pharm|med ?spa|optometr|veterin/.test(b)) return "health"
  if (/law|legal|attorney|lawyer|notary/.test(b)) return "legal"
  if (/bank|lend|mortgage|insur|invest|financ|account|tax|crypto|securit/.test(b)) return "finance"
  if (/cannabis|vape|alcohol|liquor|brewer|winery|distill|tobacco|casino|gambl|firearm/.test(b)) return "age_restricted"
  return "none"
}

export type ConfigInput = { plan: string | null | undefined; planKeyOf: (p: string | null | undefined) => string; hasMarketing: boolean; accounts: SocialAccount[]; businessType?: string | null; autopilotSocial?: "ask" | "auto" | null }
export function socialConfig(i: ConfigInput): SocialConfig {
  const key = i.planKeyOf(i.plan)
  const active = i.accounts.filter((a) => a.status === "active")
  return {
    // The owner connecting an account and having a paid plan is their approval of the channel; each post still waits for its own OK.
    social_approved: i.hasMarketing && active.length > 0,
    platforms_connected: Array.from(new Set(active.map((a) => a.platform))),
    plan: key in PLAN_CADENCE ? key : undefined,
    regulated_vertical: verticalOf(i.businessType),
    autopilot_kinds: i.autopilotSocial === "auto" ? ["image_post", "carousel", "video"] : [],
    // No sister brands, no confirmed-numbers list: those checks stay unchecked (the creative checks own copy and numbers).
  }
}

export type PostCtx = {
  accounts: SocialAccount[]
  posts: SocialPost[]
  /** When it goes out (ISO). */
  at: string
  ownerOk: boolean
  autopilot: boolean
  /** Who started this step. Default: the owner when they wrote the post or approved it, else the agent. */
  initiator?: "agent" | "owner"
}
const when = (p: SocialPost) => (p.status === "published" || p.status === "partial" ? p.publishedAt : p.scheduledFor) ?? null

/** The core's item for one queued post. Only what Winnie really knows; the rest is left out so the check is "unchecked". */
export function postItem(post: SocialPost, c: PostCtx): SocialItem {
  const byId = new Map(c.accounts.map((a) => [a.id, a]))
  const mine = post.accountIds.map((id) => byId.get(id)).filter((a): a is SocialAccount => !!a)
  const recent = c.posts.filter((p) => p.id !== post.id && ["scheduled", "publishing", "published", "partial"].includes(p.status) && when(p)).flatMap((p) =>
    p.accountIds.filter((id) => byId.has(id)).map((id) => ({ id: p.id, account_id: id, platform: byId.get(id)!.platform, at: when(p)!, text: p.text, image_id: p.imageId ?? null })))
  const manual = post.source === "manual"
  const video = !!post.videoAssetId
  const texts = [post.text, ...Object.values(post.texts ?? {})].filter(Boolean).join("\n")
  return {
    id: post.id,
    kind: video ? "video" : "image_post",
    initiator: c.initiator ?? (manual || c.ownerOk ? "owner" : "agent"),
    owner_written: manual,
    accounts: mine.map((a) => ({ id: a.id, platform: a.platform })),
    at: c.at,
    text: texts,
    ...(manual ? {} : { headline: post.title ?? undefined }),
    image_count: video ? 0 : post.imageId ? 1 : 0,
    image_id: post.imageId ?? null,
    // Pictures made for a week run or Autopilot come from the one image path (lib/post-images.ts). Others (Canva, older posts) are not known.
    ...(["week", "autopilot", "free_check"].includes(post.source ?? "") && post.imageId ? { image_source: "generated" } : {}),
    recent_posts: recent,
    approval: { owner_ok: c.ownerOk, autopilot_on: c.autopilot },
    // The owner is a person: their OK is the read a regulated business needs. Autopilot alone is not.
    human_reviewed: c.ownerOk,
    // Library videos are the owner's own files: Winnie cannot see captions, an end card, AI use or a watermark in them. Those stay unchecked.
    ...(video ? { video: {} } : {}),
  }
}

/** Codes the creative checks already judged when they wrote the post (lib/creative/checks.ts): not repeated here. */
export const creativeSkips = (post: SocialPost): string[] => (post.creative ? ["ERR_SOCIAL_HEADLINE_WORDS", "ERR_SOCIAL_INVENTED_NUMBER"] : [])

export function gatePost(workflow: Extract<Workflow, "schedule" | "post_publish" | "video_publish">, post: SocialPost, config: SocialConfig, c: PostCtx, enforce?: boolean): SocialGate {
  const item = postItem(post, c)
  return summarise(gate(workflow, item, config, { skip: creativeSkips(post) }), enforce)
}

/**
 * The first time on or after `want` (and within 3 days of it) where a post on these accounts keeps the plan's weekly cap and the 36 hours.
 * null = the week is full: skip the post, never exceed the plan.
 */
export function firstFreeTime(want: Date, post: SocialPost, config: SocialConfig, c: Omit<PostCtx, "at">, enforce = true): Date | null {
  for (let h = 0; h <= 72; h += 6) {
    const at = new Date(want.getTime() + h * 3_600_000)
    const g = gate("schedule", postItem(post, { ...c, at: at.toISOString(), initiator: "agent" }), config, { skip: [] })
    if (!g.blockers.some((b) => b.code === "ERR_SOCIAL_CADENCE_EXCEEDED" || b.code === "ERR_SOCIAL_TOO_CLOSE")) return at
  }
  return enforce ? null : want
}
