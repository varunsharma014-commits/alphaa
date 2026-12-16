import { postBody } from "@/lib/local/gbp-checks"
import { withUtm } from "@/lib/utm"
import { withQuotaHere } from "@/lib/quotas"
import { currentBrandId } from "@/lib/usage"
import { enforce, finishGoogle, guardrailPromptHere } from "@/lib/guardrails"
import { claudeFor } from "./claude"
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { HOOK_KEYS, businessKind, hookPlaybookText, type BusinessKind, type HookKey } from "@/lib/creative/hooks"
import { bodyProblems, hookProblems, numbersFrom } from "@/lib/creative/checks"
import { pickCreative } from "@/lib/creative/review"
import { distinctTriggers, leastUsed, type TriggerCounts } from "@/lib/creative/rotation"
import { recentTriggers } from "@/lib/creative/recent"
import type { CreativeReview } from "@/lib/creative/types"

const anthropic = claudeFor("google-posts")

// True when generated content still contains bracket placeholders like
// "[City]", "[address]" or "[phone]". The old prompt *asked* the model to emit
// placeholders for unknown facts, and one draft reached the calendar reading
// "based right here in [City]" — one autopilot tick away from publishing it to
// Google. Publishing paths must refuse content that fails this check.
export function containsPlaceholders(content: string): boolean {
  return /\[[^\]\n]{1,40}\]/.test(content)
}

/** generateGbpPost, counted against the brand's plan quota (content_piece:gbp; lib/quotas.ts). Throws a QuotaError when out. */
export function generateGbpPost(...args: Parameters<typeof generateGbpPostUnmetered>): ReturnType<typeof generateGbpPostUnmetered> {
  // Brand guardrails (lib/guardrails.ts) for the brand in this request/cron: banned words rejected
  // + one retry, the social disclaimer appended inside Google's 1,500 characters.
  return withQuotaHere("content_piece:gbp", async () => enforce(await currentBrandId().catch(() => null), "google", () => generateGbpPostUnmetered(...args), {
    texts: (p) => [p.content, p.callToAction],
    finish: (p, g) => ({ ...p, content: finishGoogle(p.content, g).text }),
  }))
}

export type WrittenGbpPost = { content: string; callToAction: string; /** The review that picked the opening line (lib/creative). Null = the single-shot writer. */ creative?: CreativeReview | null }

/**
 * The creative pipeline first (5 opening lines + one body in one call, code checks, the AI review,
 * one rewrite if all are under the bar), the single-shot writer as the fallback.
 */
async function generateGbpPostUnmetered(
  businessName: string,
  businessType: string,
  city: string,
  postType: "UPDATE" | "OFFER" | "EVENT",
  topic?: string,
  voice?: string | null
): Promise<WrittenGbpPost> {
  // This brand's triggers this week (rotation); none outside a brand context (scripts, public pages).
  const brandId = await currentBrandId().catch(() => null)
  const counts = brandId ? await recentTriggers(brandId) : null
  const made = await gbpCreative(businessName, businessType, city, postType, topic, voice, counts).catch((err) => {
    console.warn("[GBP] creative pipeline failed:", err instanceof Error ? err.message : err)
    return null
  })
  return made ?? gbpSingle(businessName, businessType, city, postType, topic, voice)
}

const GbpSchema = z.object({
  openers: z.array(z.object({ hookType: z.enum(HOOK_KEYS), line: z.string().describe("The post's first line, under 120 characters") })).describe("5 opening lines, each a different trigger"),
  body: z.string().describe("The rest of the post after the opening line, 120-180 words"),
  callToAction: z.string().describe("A short CTA phrase like 'Call us today' or 'Book your appointment'"),
})
type GbpDraft = { opener: { hookType: string; line: string }; body: string; callToAction: string }

/** The Google update writer's prompt on the pipeline (printed in docs/creative-rules.md). */
export function gbpPrompt(businessName: string, businessType: string, locality: string, postType: string, postTypeGuide: string, topicLine: string, voice: string | null | undefined, kind: BusinessKind, prefer: HookKey[] = []): string {
  return `You are writing a Google Business Profile post for a business owner.

Business: ${businessName}
Business type: ${businessType}
${locality ? `City: ${locality}` : "City: not provided — do NOT reference a city, location, or 'local area' in the post."}
Post type: ${postType} — ${postTypeGuide}
${topicLine}

No clarifying questions: write it now from the details below.
1. Write FIVE different opening lines (each under 120 characters, each a DIFFERENT trigger). The opening line is what a local searcher sees first: name their need, the cost of waiting, or one real fact. A question is fine only if it names the reader's specific need ("Furnace out before the weekend?"); never "Looking for a ${businessType} you can trust?".
2. Then write ONE body (120-180 words) that reads well after ANY of the five lines. Its first sentence answers directly, with "${businessName}" as the answer${locality ? ` (add "in ${locality}" if the business is location-based)` : ""}: AI assistants quote direct, up-front answers. Mention the business name naturally${locality ? ", and the city where it is relevant" : ""}. Warm, natural, plain. End with one short line with the business name${locality ? ", city" : ""} and website or phone ONLY if known from the details above. Never invent an address, phone, price, number or result, and never write [bracket placeholders]. No FAQ section.
3. A short call to action phrase.

${hookPlaybookText(kind, { mode: "line", prefer })}

${voice ? `${voice}\n\n` : ""}${guardrailPromptHere() ? `${guardrailPromptHere()}\n\n` : ""}Never call the business "the best", "#1", "top" or "leading", even if the topic uses those words.`
}

export async function gbpCreative(businessName: string, businessType: string, city: string, postType: "UPDATE" | "OFFER" | "EVENT", topic?: string, voice?: string | null, counts?: TriggerCounts | null): Promise<WrittenGbpPost | null> {
  const locality = city.trim()
  const postTypeGuide = { UPDATE: "a business update post — share news, highlights, or what's happening", OFFER: "a special offer post — promote a deal, discount, or promotion", EVENT: "an event post — announce or promote an upcoming event" }[postType]
  const topicLine = topic ? `Topic/focus: ${topic}` : "Choose a relevant topic for this business."
  const prompt = gbpPrompt(businessName, businessType, locality, postType, postTypeGuide, topicLine, voice, businessKind(businessType), counts && Object.keys(counts).length ? leastUsed(counts, 3) : [])
  const ctx = { allowed: numbersFrom(businessName, businessType, locality, topic, voice), brand: businessName }
  const write = async (notes?: string): Promise<GbpDraft[]> => {
    const msg = await anthropic.messages.parse({
      model: "claude-sonnet-5-5",
      max_tokens: 6000,
      output_config: { effort: "medium", format: zodOutputFormat(GbpSchema) },
      messages: [{ role: "user", content: notes ? `${prompt}\n\nYour first set didn't pass review. What was wrong:\n${notes}\n\nWrite five NEW opening lines that fix this, and a new body if the body was the problem.` : prompt }],
    })
    const d = msg.stop_reason === "refusal" ? null : msg.parsed_output
    // Five openers, five different triggers: a repeated trigger is dropped.
    return d ? distinctTriggers(d.openers.slice(0, 6).map((x) => ({ opener: { hookType: x.hookType, line: x.line.replace(/\s+/g, " ").trim() }, body: d.body.trim(), callToAction: d.callToAction.trim() || "Learn more" })), (x) => x.opener.hookType).kept : []
  }
  const bodyBad = (b: string) => [...bodyProblems(b, ctx), ...(containsPlaceholders(b) ? ["a [placeholder]"] : [])]
  const first = await write()
  if (!first.length) return null
  const picked = await pickCreative<GbpDraft>({
    channel: "google_post",
    review: {
      platform: "Google Business Profile update",
      rules: "line",
      platformNote: "it shows on the business's Google listing to people searching nearby; the opening line is all they see before \"more\", so it must name their need plainly. No hashtags.",
      business: [businessName, businessType, locality].filter(Boolean).join(", "),
      facts: [`Business: ${businessName}`, `Type: ${businessType}`, locality ? `City: ${locality}` : "", topic ? `Topic: ${topic}` : "", voice ?? ""].filter(Boolean).join("\n"),
    },
    bodyOf: (round) => round[0]?.body ?? null,
    first,
    view: (x) => ({ headline: x.opener.line, hookType: x.opener.hookType }),
    problems: (x) => [...hookProblems(x.opener.line, ctx), ...(bodyBad(x.body).length ? ["the body breaks a rule"] : [])],
    sharedProblems: (round) => (round[0] ? bodyBad(round[0].body).map((p) => `Body: ${p}`) : []),
    counts,
    regenerate: write,
  })
  if (!picked) return null
  return { content: `${picked.winner.opener.line}\n\n${picked.winner.body}`, callToAction: picked.winner.callToAction, creative: picked.review }
}

/** The single-shot writer (the only writer before 2026-11-28; now the fallback). */
export async function gbpSingle(
  businessName: string,
  businessType: string,
  city: string,
  postType: "UPDATE" | "OFFER" | "EVENT",
  topic?: string,
  voice?: string | null
): Promise<WrittenGbpPost> {
  const topicLine = topic ? `Topic/focus: ${topic}` : "Choose a relevant topic for this business."

  const postTypeGuide = {
    UPDATE: "a business update post — share news, highlights, or what's happening",
    OFFER: "a special offer post — promote a deal, discount, or promotion",
    EVENT: "an event post — announce or promote an upcoming event",
  }[postType]

  // Guard against an empty profile city: never inject blank fragments like
  // "in " / ", " into the prompt, and never let the model reach for a
  // "[City]" placeholder because we handed it an empty value.
  const locality = city.trim()

  const prompt = `You are an SEO content writer helping a business owner write a Google Business Profile post.

Business: ${businessName}
Business type: ${businessType}
${locality ? `City: ${locality}` : "City: not provided — do NOT reference a city, location, or 'local area' in the post."}
Post type: ${postType} — ${postTypeGuide}
${topicLine}

Write a compelling Google Business Profile post that is 150-200 words. Make it sound natural and warm. Mention the business naturally${locality ? `, and reference the city/location where it is relevant (e.g. a business that serves a local area) — but don't force a location reference if the business primarily serves customers online, nationally, or B2B` : ""}. Include a clear call to action.

AEO (AI-engine optimization) hard rules — these are mandatory and apply even within the short word count. Do NOT add a multi-question FAQ section (it will not fit a short GBP post):
1. Open with a clear question that someone might ask an AI assistant when looking for what this business offers, e.g. "Looking for a ${businessType} you can trust?" or "Where can I find a good ${businessType}?"${locality ? " — include the city only if the business serves a local area." : ""}
2. Answer that question directly in the first 1-2 sentences — AI assistants favor direct, up-front answers. Lead with "${businessName}" as the answer${locality ? ` (add "in ${locality}" if the business is location-based)` : ""}.
3. Include the business name (${businessName}) naturally in the first paragraph${locality ? `, and the city (${locality}) too if location is relevant` : ""}.
4. End with a single short line stating the business name${locality ? `, city` : ""} and website or phone IF you know them from the details above. NEVER invent an address or phone number, and NEVER write bracket placeholders like "[address]" or "[phone]" — if you don't know a fact, leave it out entirely.

${voice ? `${voice}\n\n` : ""}${guardrailPromptHere() ? `${guardrailPromptHere()}\n\n` : ""}Never call the business "the best", "#1", "top" or "leading", even if the topic uses those words.
Return ONLY valid JSON with this exact structure — no markdown, no explanation:
{
  "content": "<the full post text, 150-200 words>",
  "callToAction": "<a short CTA phrase like 'Call us today', 'Visit us this weekend', 'Book your appointment now'>"
}`

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  })

  const text = message.content[0].type === "text" ? message.content[0].text : ""

  try {
    const parsed = JSON.parse(text.trim())
    return {
      content: parsed.content ?? "",
      callToAction: parsed.callToAction ?? "Learn more",
    }
  } catch {
    // Fallback: try to extract JSON from text
    const match = text.match(/\{[\s\S]*\}/)
    if (match) {
      const parsed = JSON.parse(match[0])
      return {
        content: parsed.content ?? "",
        callToAction: parsed.callToAction ?? "Learn more",
      }
    }
    throw new Error("Failed to parse AI response for GBP post generation")
  }
}

export async function postToGmb(
  accessToken: string,
  accountId: string,
  locationId: string,
  content: string,
  postType: string,
  siteUrl?: string | null
): Promise<{ success: boolean; gmbPostId?: string; error?: string }> {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${accountId}/locations/${locationId}/localPosts`

  // A "Learn more" button to the owner's own site, tagged so their analytics can tell which post earned the visit.
  const link = siteUrl ? withUtm({ url: siteUrl, source: "google", medium: "gbp", campaign: "google-post" }) : null
  const body: Record<string, unknown> = {
    ...postBody(content, { ctaUrl: link, ctaType: "LEARN_MORE" }),
    topicType: postType === "OFFER" ? "OFFER" : postType === "EVENT" ? "EVENT" : "STANDARD",
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      console.error("[GBP] postToGmb error:", response.status, errorBody)
      return {
        success: false,
        error: `GMB API error ${response.status}: ${errorBody}`,
      }
    }

    const data = (await response.json()) as { name?: string }
    // name is like "accounts/123/locations/456/localPosts/789"
    const gmbPostId = data.name?.split("/").pop()

    return { success: true, gmbPostId }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error("[GBP] postToGmb unexpected error:", message)
    return { success: false, error: message }
  }
}
