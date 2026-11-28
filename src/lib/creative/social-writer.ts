// The social post writer on the creative pipeline: 5 headline + first-line options and ONE body
// in one structured call, code checks, one AI review that scores and picks (lib/creative/review.ts),
// one rewrite if every option is under the bar. lib/content.ts writeSocialFrom calls it and keeps
// its single-shot writer as the fallback (null here).
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { HOOK_KEYS, businessKind, hookPlaybookText, type BusinessKind } from "./hooks"
import { bodyProblems, headlineProblems, hookProblems, numbersFrom } from "./checks"
import { pickCreative } from "./review"
import type { CreativeReview } from "./types"

const anthropic = claudeFor("social")
const WRITER = "claude-sonnet-5-5"

export type WrittenSocial = { text: string; headline: string; /** The AI review that picked the headline + first line. Null = written the old single-shot way. */ creative?: CreativeReview | null }

const Schema = z.object({
  options: z.array(z.object({
    hookType: z.enum(HOOK_KEYS),
    headline: z.string().describe("The image headline: exactly 4 or 5 words, a complete phrase"),
    hook: z.string().describe("The post's first line, under 120 characters, the same idea as the headline"),
  })).describe("5 options, each a different hook type"),
  body: z.string().describe("Everything after the first line: 2-4 short lines of real value, one simple call to action, at most 3 hashtags at the end"),
})
type Draft = z.infer<typeof Schema>
type Opt = { o: Draft["options"][number]; body: string }

/** The writer's prompt (printed in docs/creative-rules.md). */
export function socialPrompt(facts: string, topic: string, context: string | undefined, kind: BusinessKind): string {
  return `Write one social media post (Facebook / Instagram / LinkedIn) for this business about: "${topic}".${context ? `\nWhy now: ${context}` : ""}

The post is an opening line (the hook) and a body, with one picture that carries a 4 or 5 word headline.
1. Write FIVE options. Each = a headline for the image (exactly 4 or 5 words, a complete phrase) and the matching first line of the post (under 120 characters). Use a different hook type for each option. The reader must "get it in 2 seconds".
2. Then write ONE body that reads well after ANY of the five first lines (never repeat or refer back to the first line's exact words): 2-4 short lines that give the reader something useful, then one simple call to action. First line + body under 90 words. At most 3 hashtags at the end of the body, only if they fit.
Use only the facts below; never invent prices, numbers, awards, results or guarantees. Never say "best", "#1" or "leading". Write in the same language as the facts and in the business's voice.

${hookPlaybookText(kind)}

${facts}`
}

const REWRITE = (notes: string) => `Your first set didn't pass review. What was wrong:\n${notes}\n\nWrite five NEW options that fix this (stronger hooks, concrete, exactly 4 or 5 words, only the facts), and a new body if the body was the problem. Same format.`

const cleanHeadline = (h: string) => h.replace(/^["“«']\s*|\s*["”»']$/g, "").replace(/[.]+$/, "").replace(/\s+/g, " ").trim()

export async function writeSocialCreative(facts: string, topic: string, context: string | undefined, o: { brand?: string | null; type?: string | null } = {}): Promise<WrittenSocial | null> {
  const brandRaw = o.brand?.trim() || facts.match(/^Business:\s*(.+)$/m)?.[1]?.trim() || null
  const brand = brandRaw && brandRaw !== "unknown" ? brandRaw : null
  const typeRaw = o.type?.trim() || facts.match(/^Type:\s*(.+)$/m)?.[1]?.trim() || null
  const type = typeRaw && typeRaw !== "unknown" ? typeRaw : null
  const ctx = { allowed: numbersFrom(facts, topic, context), brand }
  const prompt = socialPrompt(facts, topic, context, businessKind(type))

  const write = async (notes?: string): Promise<Opt[]> => {
    const msg = await anthropic.messages.parse({
      model: WRITER,
      max_tokens: 6000,
      output_config: { effort: "medium", format: zodOutputFormat(Schema) },
      messages: [{ role: "user", content: notes ? `${prompt}\n\n${REWRITE(notes)}` : prompt }],
    })
    const d = msg.stop_reason === "refusal" ? null : msg.parsed_output
    if (!d) return []
    return d.options.slice(0, 6).map((x) => ({ o: { ...x, headline: cleanHeadline(x.headline), hook: x.hook.replace(/\s+/g, " ").trim() }, body: d.body.trim() }))
  }

  const first = await write()
  if (!first.length) return null
  const picked = await pickCreative<Opt>({
    channel: "social",
    review: {
      platform: "social media post (Facebook, Instagram, LinkedIn) with a text image",
      platformNote: "the image headline is 4-5 words and readable on a phone in 2 seconds; the first line shows above the fold and must make the reader tap \"more\".",
      business: [brand, type].filter(Boolean).join(", ") || "this business",
      facts,
    },
    bodyOf: (round) => round[0]?.body ?? null,
    first,
    view: (x) => ({ headline: x.o.headline, hook: x.o.hook, hookType: x.o.hookType }),
    // The shared body is judged once per round (sharedProblems) and blocks every option on it.
    problems: (x) => [...headlineProblems(x.o.headline, ctx), ...hookProblems(x.o.hook, ctx), ...(bodyProblems(x.body, ctx).length ? ["the body breaks a rule"] : [])],
    sharedProblems: (round) => (round[0] ? bodyProblems(round[0].body, ctx).map((p) => `Body: ${p}`) : []),
    regenerate: write,
  })
  if (!picked) return null
  const w = picked.winner
  return { text: `${w.o.hook}\n\n${w.body}`.trim(), headline: w.o.headline, creative: picked.review }
}
