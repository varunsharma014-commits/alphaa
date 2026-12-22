// Social image sizes (client-safe, no Node imports). Every card style and the photo overlay can be
// drawn in each one (lib/social-card.ts, lib/photo-render.ts); lib/image-variants.ts makes the
// size each platform wants at posting time from the post's one picture.
//   square    1080×1080  1:1   the default picture of a post (Social Studio, Google, chat)
//   portrait  1080×1350  4:5   Instagram + Facebook feed
//   story     1080×1920  9:16  stories / reels covers; top 250px and bottom 340px stay clear of text
//   wide      1920×1080  16:9  YouTube-style and download
//   link      1200×675   16:9  LinkedIn / X link-style images (the 16:9 layout, drawn smaller)
export type ImageFormat = "square" | "portrait" | "story" | "wide" | "link"
export const IMAGE_FORMATS: ImageFormat[] = ["square", "portrait", "story", "wide", "link"]

/** The file each format is saved as. */
export const OUT_PX: Record<ImageFormat, { w: number; h: number }> = {
  square: { w: 1080, h: 1080 },
  portrait: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
  wide: { w: 1920, h: 1080 },
  link: { w: 1200, h: 675 },
}
/** The canvas a text card is laid out on (link = the 16:9 layout, scaled down when saved). */
export const DESIGN_PX: Record<ImageFormat, { w: number; h: number }> = { ...OUT_PX, link: { w: 1920, h: 1080 } }

/**
 * The two safe zones (coverage guide 11 §3, guide 12). One definition; playbook.ts, concepts.ts and
 * the renderers all read these.
 *  - storyOrganic: a story or reel posted from the page: profile row on top (250px), reply bar below (340px).
 *  - verticalAd: a 9:16 paid placement (Reels/Stories ads): top 14%, bottom 35%, sides 6%.
 *    At 1080x1920 that is x 65-1015, y 269-1248.
 */
export const SAFE_ZONES = {
  storyOrganic: { top: 250, bottom: 340, side: 0 },
  verticalAd: { top: 0.14, bottom: 0.35, side: 0.06 },
} as const
export type SafeBox = { x0: number; x1: number; y0: number; y1: number }
/** The box text may sit in on a canvas of this size for a 9:16 paid placement (1080x1920 -> x 65-1015, y 269-1248). */
export const verticalAdBox = (w = 1080, h = 1920): SafeBox => ({ x0: Math.round(w * SAFE_ZONES.verticalAd.side), x1: Math.round(w * (1 - SAFE_ZONES.verticalAd.side)), y0: Math.round(h * SAFE_ZONES.verticalAd.top), y1: Math.round(h * (1 - SAFE_ZONES.verticalAd.bottom)) })
/** Organic story box. */
export const storyOrganicBox = (w = 1080, h = 1920): SafeBox => ({ x0: 0, x1: w, y0: SAFE_ZONES.storyOrganic.top, y1: h - SAFE_ZONES.storyOrganic.bottom })
/** Kept for older callers: the organic story bands. */
export const STORY_SAFE = { top: SAFE_ZONES.storyOrganic.top, bottom: SAFE_ZONES.storyOrganic.bottom }
export const safeZone = (f: ImageFormat) => (f === "story" ? STORY_SAFE : { top: 0, bottom: 0 })

/** The four ad sizes one concept is drawn in (guide 12): feed 4:5, vertical 9:16, link 1.91:1, square 1:1. */
export const AD_SIZES = {
  square: { w: 1080, h: 1080, ratio: "1:1" },
  portrait: { w: 1080, h: 1350, ratio: "4:5" },
  story: { w: 1080, h: 1920, ratio: "9:16" },
  landscape: { w: 1200, h: 628, ratio: "1.91:1" },
} as const
export type AdSize = keyof typeof AD_SIZES

export const FORMAT_NAME: Record<ImageFormat, string> = { square: "Square 1:1", portrait: "Portrait 4:5", story: "Story 9:16", wide: "Wide 16:9", link: "Link image 16:9" }

/** Where a post can appear (Social Studio's size switcher; lib/social/publish.ts uses `feed`). */
export type Placement = "feed" | "story"
/** The size I post for each platform. Google listing updates carry no picture today. */
export function formatForPlatform(platform: string, placement: Placement = "feed"): ImageFormat {
  if (placement === "story" || platform === "tiktok") return "story"
  if (platform === "instagram" || platform === "facebook") return "portrait"
  if (platform === "linkedin" || platform === "x") return "link"
  return "square"
}

/** Social Studio preview frames: the size, and roughly where each app cuts the caption with "more". */
export type PreviewSpot = { key: string; platform: "instagram" | "facebook" | "linkedin"; placement: Placement; label: string; format: ImageFormat; cut: number | null; more: string }
export const PREVIEW_SPOTS: PreviewSpot[] = [
  { key: "ig-feed", platform: "instagram", placement: "feed", label: "Instagram feed", format: "portrait", cut: 125, more: "… more" },
  { key: "ig-story", platform: "instagram", placement: "story", label: "Instagram story", format: "story", cut: null, more: "" },
  { key: "fb-feed", platform: "facebook", placement: "feed", label: "Facebook feed", format: "portrait", cut: 140, more: "… See more" },
  { key: "li-feed", platform: "linkedin", placement: "feed", label: "LinkedIn", format: "link", cut: 210, more: "…more" },
]

/** The caption as the app shows it before "more": cut at a word, or the whole text when it fits. */
export function captionCut(text: string, cut: number | null): { shown: string; cut: boolean } {
  const t = text.trim()
  if (cut == null || t.length <= cut) return { shown: t, cut: false }
  const head = t.slice(0, cut)
  const at = head.lastIndexOf(" ")
  return { shown: (at > cut * 0.6 ? head.slice(0, at) : head).replace(/[\s,;:.]+$/, ""), cut: true }
}
