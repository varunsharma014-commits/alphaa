// The social post writer on the creative pipeline: 5 headline + first-line options (5 different
// hook triggers, each with a picture direction) and ONE body PER PLATFORM the post goes to
// (Instagram, Facebook, LinkedIn: each platform-native), in one structured call; code checks, one
// AI review that scores and picks (lib/creative/review.ts), one rewrite if every option is under
// the bar. The brand's weekly trigger rotation (./rotation.ts) nudges the pick. lib/content.ts
// writeSocialFrom calls it and keeps its single-shot writer as the fallback (null here).
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { BODY_PLATFORMS, BODY_RULES, HOOK_KEYS, PATTERN_KEYS, VISUAL_LAYOUTS, VISUAL_RULE, businessKind, hookPlaybookText, isPattern, type BodyPlatform, type BusinessKind, type HookKey, type PatternKey, type PatternParts, type Visual } from "./hooks"
import { cardProblems, headlineProblems, headlineWords, hookProblems, numbersFrom, patternProblems, personalAttributeProblems, platformBodyProblems } from "./checks"
import { pickCreative } from "./review"
import { distinctTriggers, leastUsed, type TriggerCounts } from "./rotation"
import type { CreativeReview } from "./types"
import { bodiesText, composeTexts, defaultText, type PlatformTexts } from "./texts"
export type { PlatformTexts }

const anthropic = claudeFor("social")
const WRITER = "claude-sonnet-5-5"
export type WrittenSocial = {
  /** The default text (Facebook's when written, else the first platform's): what older paths and other platforms post. */
  text: string
  headline: string
  /** The full post per platform (first line + that platform's body). Absent = one text for all (single-shot writer). */
  texts?: PlatformTexts | null
  /** The AI review that picked the headline + first line. Null = written the old single-shot way. */
  creative?: CreativeReview | null
}

const NAME: Record<BodyPlatform, string> = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn" }
const WORDS: Record<BodyPlatform, string> = { instagram: "under 60 words", facebook: "under 90 words", linkedin: "60-140 words" }

const schemaFor = (platforms: BodyPlatform[]) => z.object({
  options: z.array(z.object({
    hookType: z.enum(HOOK_KEYS).describe("The trigger; all five options use different ones"),
    pattern: z.enum(PATTERN_KEYS).describe("The stop-scroll pattern of the image line; at least three different ones across the options"),
    headline: z.string().describe("The image headline: exactly 4 or 5 words, a complete phrase (2 to 5 for cross_out and before_after_split, which carry a second line in parts)"),
    parts: z.object({
      wrong: z.string().nullable().describe("cross_out only: the belief that gets crossed out, 1 to 4 words. Otherwise null"),
      from: z.string().nullable().describe("familiar_object only: the label on the notification (Missed call, New review, Reminder), 1 to 3 words. Otherwise null"),
      before: z.string().nullable().describe("before_after_split only: the state before, 1 to 4 words. Otherwise null"),
      after: z.string().nullable().describe("before_after_split only: the state after, 1 to 4 words. Otherwise null"),
    }),
    hook: z.string().describe("The post's first line, under 120 characters, the same idea as the headline"),
    visual: z.object({ layout: z.enum(VISUAL_LAYOUTS), direction: z.string().describe("One sentence: the one real thing the photo shows, close up, its state and the light; no people, no words") }),
  })).describe("5 options, each a different trigger"),
  bodies: z.object(Object.fromEntries(platforms.map((p) => [p, z.string().describe(`${BODY_RULES[p]} Length: ${WORDS[p]}. Everything after the first line.`)])) as Record<BodyPlatform, z.ZodString>),
})
type Opt = { o: { hookType: HookKey; headline: string; hook: string; visual: Visual & { pattern: PatternKey; parts: PatternParts } }; bodies: PlatformTexts }

/** The writer's prompt (printed in docs/creative-rules.md). */
export function socialPrompt(facts: string, topic: string, context: string | undefined, kind: BusinessKind, platforms: BodyPlatform[] = [...BODY_PLATFORMS], prefer: HookKey[] = [], avoidPattern: PatternKey | null = null): string {
  return `Write one social media post for this business about: "${topic}".${context ? `\nWhy now: ${context}` : ""}
It goes to: ${platforms.map((p) => NAME[p]).join(", ")}. No clarifying questions: write it now from the facts.

The post is an opening line (the hook) and a body, with one picture that carries a 4 or 5 word headline.
1. Write FIVE options. Each = a headline for the image (exactly 4 or 5 words, a complete phrase), its stop-scroll pattern, the matching first line of the post (under 120 characters) and a picture direction. Each option uses a DIFFERENT trigger and a DIFFERENT pattern. The words on the picture have one job: stop the scroll. The reader must "get it in 2 seconds".
2. Then write ONE body PER PLATFORM, native to it. Each body reads well after ANY of the five first lines (never repeat or refer back to the first line's exact words) and pays off what the hooks promise: the concrete answer, number or check, never generic advice.
${platforms.map((p) => `- ${BODY_RULES[p]} Length: ${WORDS[p]}.`).join("\n")}
3. ${VISUAL_RULE}
Use only the facts below; never invent prices, numbers, awards, results or guarantees. Never say "best", "#1" or "leading". Write in the same language as the facts and in the business's voice.

${hookPlaybookText(kind, { prefer, avoidPattern })}

${facts}`
}

const REWRITE = (notes: string) => `Your first set didn't pass review. What was wrong:\n${notes}\n\nWrite five NEW options that fix this (stronger hooks, five different triggers, concrete, exactly 4 or 5 words, only the facts), and new bodies if a body was the problem. Same format.`

const tidy = (v: string | null | undefined) => (v ? cleanHeadline(v).slice(0, 40) || null : null)
/** Only the extra words this pattern uses; the rest are dropped. */
const partsOf = (pattern: PatternKey, p: PatternParts): PatternParts =>
  pattern === "cross_out" ? { wrong: tidy(p.wrong) } : pattern === "familiar_object" ? { from: tidy(p.from) } : pattern === "before_after_split" ? { before: tidy(p.before), after: tidy(p.after) } : {}

const cleanHeadline = (h: string) => h.replace(/^["“«']\s*|\s*["”»']$/g, "").replace(/[.]+$/, "").replace(/\s+/g, " ").trim()

export async function writeSocialCreative(facts: string, topic: string, context: string | undefined, o: { brand?: string | null; type?: string | null; platforms?: BodyPlatform[] | null; counts?: TriggerCounts | null; /** The stop-scroll pattern of the brand's last post: not used twice in a row. */ lastPattern?: string | null } = {}): Promise<WrittenSocial | null> {
  const brandRaw = o.brand?.trim() || facts.match(/^Business:\s*(.+)$/m)?.[1]?.trim() || null
  const brand = brandRaw && brandRaw !== "unknown" ? brandRaw : null
  const typeRaw = o.type?.trim() || facts.match(/^Type:\s*(.+)$/m)?.[1]?.trim() || null
  const type = typeRaw && typeRaw !== "unknown" ? typeRaw : null
  const platforms = o.platforms?.length ? BODY_PLATFORMS.filter((p) => o.platforms!.includes(p)) : [...BODY_PLATFORMS]
  const ctx = { allowed: numbersFrom(facts, topic, context), brand, businessType: type }
  const prefer = o.counts && Object.keys(o.counts).length ? leastUsed(o.counts, 3) : []
  const last = isPattern(o.lastPattern) ? o.lastPattern : null
  const prompt = socialPrompt(facts, topic, context, businessKind(type), platforms, prefer, last)
  const Schema = schemaFor(platforms)
  let dupes = 0

  const write = async (notes?: string): Promise<Opt[]> => {
    const msg = await anthropic.messages.parse({
      model: WRITER,
      max_tokens: 8000,
      output_config: { effort: "medium", format: zodOutputFormat(Schema) },
      messages: [{ role: "user", content: notes ? `${prompt}\n\n${REWRITE(notes)}` : prompt }],
    })
    const d = msg.stop_reason === "refusal" ? null : msg.parsed_output
    if (!d) return []
    const bodies = Object.fromEntries(platforms.map((p) => [p, String((d.bodies as Record<string, string>)[p] ?? "").trim()]).filter(([, b]) => b)) as PlatformTexts
    const opts = d.options.slice(0, 6).map((x) => ({ o: { ...x, headline: cleanHeadline(x.headline), hook: x.hook.replace(/\s+/g, " ").trim(), visual: { layout: x.visual.layout, direction: x.visual.direction.replace(/\s+/g, " ").trim().slice(0, 240), pattern: x.pattern, parts: partsOf(x.pattern, x.parts) } }, bodies }))
    // Five options, five different triggers: a repeated trigger is dropped.
    const { kept, dropped } = distinctTriggers(opts, (x) => x.o.hookType)
    dupes += dropped
    // Never the same pattern two posts in a row, as long as other options are left.
    const fresh = last ? kept.filter((x) => x.o.visual.pattern !== last) : kept
    return fresh.length >= 2 ? fresh : kept
  }

  const bodyBad = (b: PlatformTexts) => (Object.entries(b) as [BodyPlatform, string][]).flatMap(([p, t]) => platformBodyProblems(p, t, ctx))
  const first = await write()
  if (!first.length) return null
  const picked = await pickCreative<Opt>({
    channel: "social",
    review: {
      platform: `social media post (${platforms.map((p) => NAME[p]).join(", ")}) with a picture that shows the headline`,
      platformNote: `the image headline is 4-5 words and readable on a phone in 2 seconds; the first line shows above the fold and must make the reader tap "more". Each platform's body must be native to it: ${platforms.map((p) => BODY_RULES[p]).join(" ")}`,
      business: [brand, type].filter(Boolean).join(", ") || "this business",
      facts,
    },
    bodyOf: (round) => (round[0] ? bodiesText(round[0].bodies) : null),
    first,
    view: (x) => ({ headline: x.o.headline, hook: x.o.hook, hookType: x.o.hookType }),
    // The shared bodies are judged once per round (sharedProblems) and block every option on them.
    problems: (x) => [...headlineProblems(x.o.headline, ctx, headlineWords(x.o.visual.pattern)), ...patternProblems(x.o.visual.pattern, x.o.visual.parts, x.o.headline, ctx), ...cardProblems({ headline: x.o.headline, wrong: x.o.visual.parts?.wrong, before: x.o.visual.parts?.before, after: x.o.visual.parts?.after, direction: x.o.visual.direction, pattern: x.o.visual.pattern }, ctx), ...personalAttributeProblems(x.o.hook), ...hookProblems(x.o.hook, ctx), ...(bodyBad(x.bodies).length ? ["a body breaks a rule"] : [])],
    sharedProblems: (round) => (round[0] ? bodyBad(round[0].bodies).map((p) => `Body ${p}`) : []),
    extraOf: (x) => ({ visual: x.o.visual, texts: x.bodies }),
    counts: o.counts,
    regenerate: write,
  })
  if (!picked) return null
  const w = picked.winner
  const texts = composeTexts(w.o.hook, w.bodies)
  const creative = picked.review ? { ...picked.review, rejected: picked.review.rejected + dupes } : null
  return { text: defaultText(texts), headline: w.o.headline, texts, creative }
}
