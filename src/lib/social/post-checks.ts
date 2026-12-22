// Per-platform checks on a drafted social post, before the owner sees it. Pure.
// Reads: lib/creative/checks.ts (headline/fluff rules stay there), lib/social/types.ts.
// Output is a list of fixes (block) and tips (shown). Tests: scripts/test-marketing-checks.ts
import type { SocialPlatform } from "./types"
import { utmProblems } from "../utm"
import { SOCIAL_LIMIT } from "../guardrails"

export type PostIssue = { level: "fix" | "tip"; code: string; text: string }
export type PostDraft = { platform: SocialPlatform; text: string; headline?: string | null; hasImage?: boolean; hasVideo?: boolean; /** First-comment text if the writer made one. */ firstComment?: string | null; link?: string | null; isThreadPart?: boolean }

// The hashtag caps, headline length and first-line length match lib/creative/hooks.ts, which the writer follows.
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const hashtags = (s: string) => s.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []
const URL_RE = /https?:\/\/\S+|\b[a-z0-9-]+\.(?:com|ca|io|co|net|org|ai)\b\S*/gi
const CTA = /\b(book|call|visit|see|get|learn|read|send|message|dm|comment|reply|save|share|follow|tap|click|order|shop|try|join|sign up|ask)\b/i

export function checkPost(d: PostDraft): PostIssue[] {
  const out: PostIssue[] = []
  const add = (level: PostIssue["level"], code: string, text: string) => out.push({ level, code, text })
  const t = d.text.trim()
  const tags = hashtags(t).length
  const urls = t.match(URL_RE) ?? []
  const first = t.split(/\n/)[0] ?? ""
  if (!t) { add("fix", "empty", "The post has no text."); return out }
  if ([...t].length > SOCIAL_LIMIT[d.platform]) add("fix", "too_long", `Over the ${SOCIAL_LIMIT[d.platform]} character limit for this platform.`)
  if ([...first].length > 120) add("tip", "hook_long", "The first line is long. Keep it under 120 characters, so the point lands before the platform cuts the text off.")
  if (d.headline && (words(d.headline).length < 4 || words(d.headline).length > 5)) add("fix", "headline_words", "The image headline should be 4 to 5 words.")
  if (/[—–]/.test(t)) add("fix", "dash", "A dash is used as punctuation.")
  if (!CTA.test(t) && !d.isThreadPart) add("tip", "no_cta", "No next step. End with one thing for the reader to do.")
  switch (d.platform) {
    case "x":
      if (tags > 2) add("fix", "x_hashtags", "Use at most 2 hashtags on X.")
      break
    case "instagram":
      if (tags > 3) add("fix", "ig_hashtags", "Use at most 3 hashtags on Instagram.")
      else if (tags === 0) add("tip", "ig_no_hashtags", "A few specific hashtags help new people find this.")
      if (urls.length) add("tip", "ig_link", "Links in an Instagram caption are not clickable. Say “link in bio”.")
      if (!d.hasImage && !d.hasVideo) add("fix", "ig_media", "Instagram needs an image or a video.")
      break
    case "linkedin":
      if (tags > 3) add("fix", "li_hashtags", "Use at most 3 hashtags on LinkedIn.")
      if (urls.length) add("tip", "li_link", "LinkedIn shows posts with a link to fewer people. Put the link in the first comment.")
      break
    case "facebook":
      if (tags > 2) add("tip", "fb_hashtags", "Hashtags add little on Facebook. Use at most 2.")
      break
    case "tiktok":
      if (!d.hasVideo) add("fix", "tt_video", "TikTok needs a video.")
      break
  }
  if (d.link) for (const p of utmProblems(d.link)) add("tip", "utm", `Tracking link: ${p}.`)
  if (d.link && !/utm_/.test(d.link)) add("tip", "no_utm", "Add a tracking link so Winnie can tell which posts bring visits.")
  if (d.firstComment && d.firstComment.trim() && !(d.firstComment.match(URL_RE) ?? []).length && d.platform === "linkedin" && d.link) add("tip", "comment_no_link", "The link should be in the first comment.")
  return out
}

export const postFixes = (l: PostIssue[]) => l.filter((x) => x.level === "fix")

/** When a series of formats stops earning: the last `n` posts of a format all under the account's median, so Winnie stops using it. */
export function weakFormats(posts: { format: string; score: number }[], opts: { runs?: number } = {}): string[] {
  const runs = opts.runs ?? 3
  if (posts.length < runs * 2) return []
  const sorted = posts.map((p) => p.score).sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const byFormat = new Map<string, number[]>()
  for (const p of posts) byFormat.set(p.format, [...(byFormat.get(p.format) ?? []), p.score])
  return [...byFormat].filter(([, s]) => s.length >= runs && s.slice(-runs).every((x) => x < median)).map(([f]) => f)
}

/** Hooks that earned in the top quarter, kept for reuse: the first line of the post and its score. */
export function hookBank(posts: { text: string; score: number }[], keep = 10): { hook: string; score: number }[] {
  if (posts.length < 4) return []
  const sorted = [...posts].sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.floor(posts.length / 4)))
  return sorted.slice(0, keep).map((p) => ({ hook: (p.text.split(/\n/)[0] ?? "").trim().slice(0, 120), score: p.score })).filter((h) => h.hook)
}
