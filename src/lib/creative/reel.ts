// Reel / short-video structure on top of the script rules (hooks.ts VIDEO_RULES, checks.ts
// scriptProblems): the same hook is said and shown, a 4-5 word on-screen headline, the call to
// action both spoken and on screen, and a 4-5 second end card. Pure. Tests: scripts/test-social-gaps.ts
export const REEL_RULES = [
  "Give a headline of 4 or 5 words that says the hook's idea. It stays on screen from the first second. Count them.",
  "The hook is spoken at 0.0s and the same words (or the headline) show on screen. No logo intro, no backstory opener.",
  "Change the picture in the first second (a cut, a zoom or a new shot), and every 2-3 seconds after.",
  "The call to action is said out loud AND shown on screen in the same words, at the end. One ask only.",
  "End with a 4-5 second end card: the call to action and one way to reach the business (site address or phone, only from the facts). Nothing else.",
  "Captions are on throughout. Keep text clear of the bottom and right edges where the buttons sit.",
] as const

export const END_CARD_SECONDS = 4

export type ReelScript = {
  hook: string
  headline: string
  scenes: { seconds: number; onScreen: string; voiceover: string; shot: string }[]
  cta: string
  onScreenCta: string
  endCardLine: string
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()

/** Why a reel script is not ready. [] = ready. */
export function reelProblems(r: ReelScript): string[] {
  const out: string[] = []
  const n = words(r.headline).length
  if (n < 4 || n > 5) out.push(`headline is ${n} words, needs 4 or 5`)
  if (words(r.hook).length > 12) out.push("hook is longer than 12 words")
  const secs = r.scenes.reduce((a, s) => a + s.seconds, 0)
  if (secs < 12 || secs > 30) out.push(`${secs} seconds of scenes, needs 12 to 30 (the end card adds ${END_CARD_SECONDS})`)
  if (!r.scenes.length || !r.scenes[0].onScreen.trim()) out.push("the first scene has no on-screen text")
  const a = norm(r.onScreenCta), b = norm(r.cta)
  if (!a) out.push("the call to action is not shown on screen")
  else if (b && !(a === b || b.includes(a) || a.includes(b))) {
    const shared = a.split(" ").filter((w) => b.split(" ").includes(w)).length
    if (shared < Math.min(2, a.split(" ").length)) out.push("the spoken and on-screen call to action should match")
  }
  if (!r.endCardLine.trim()) out.push("the end card has no site address or phone")
  if (r.scenes.some((s) => words(s.onScreen).length > 8)) out.push("on-screen text over 8 words in a scene")
  return out
}

/** The script as the owner reads it: shot list, then the end card. */
export function reelText(r: ReelScript, caption: string): string {
  return [
    `Hook (0-2s): ${r.hook}`,
    `Headline on screen the whole time: ${r.headline}`,
    ...r.scenes.map((x, i) => `${i + 1}. (${x.seconds}s) Film: ${x.shot}\n   On screen: ${x.onScreen}\n   Say: ${x.voiceover}`),
    `Say at the end: ${r.cta}`,
    `End card (${END_CARD_SECONDS}s): ${r.onScreenCta} | ${r.endCardLine}`,
    `Caption: ${caption}`,
  ].join("\n")
}
