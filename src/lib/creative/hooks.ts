// The shared hook playbook + headline rules for every creative Agent Winnie writes: social posts (the
// image headline + the first line + a body per platform), Google listing updates (the opening
// line), ad statics and ad copy (Meta image headline / primary text / headline, Google search
// headlines + descriptions) and video scripts (ad plan, Repurpose). Pure and client-safe: the
// prompts in lib/creative/review.ts, lib/creative/social-writer.ts, lib/gbp-poster.ts,
// lib/ad-strategy/* and lib/repurpose.ts read it, and docs/creative-rules.md prints it for the owner.
//
// Owner rules for all social content (Varun): 1 image, a 4-5 word headline on the image, a
// scroll-stopping hook, add value, simple and short, "get it in 2 seconds".
//
// v2 (2026-11-28): merged with Varun's "Universal Viral Hooks & Social Creatives" prompt: his six
// psychological triggers + the two of ours that don't overlap (before/after, local detail). The 5
// options of a post use 5 different triggers, and a brand's week rotates them (./rotation.ts).

export const HOOK_KEYS = ["curiosity", "loss_aversion", "contrarian", "proof", "identity", "share", "before_after", "local_proof"] as const
export type HookKey = (typeof HOOK_KEYS)[number]

export type Hook = { key: HookKey; name: string; how: string; good: string; bad: string }

/** The eight triggers. Example numbers are shapes only: real ones come from the facts. */
export const HOOKS: Hook[] = [
  { key: "curiosity", name: "Curiosity & open loop", how: "Open a SPECIFIC gap the reader wants closed, and the post closes it. Name the thing; never vague clickbait.", good: "What ChatGPT says about you", bad: "You won't believe this" },
  { key: "loss_aversion", name: "Loss aversion & warning", how: "What they are losing right now (money, calls, time), or a costly mistake to stop making, in their own words.", good: "Missed calls are booked elsewhere", bad: "Don't miss out on great service" },
  { key: "contrarian", name: "Contrarian & pattern interrupt", how: "Challenge a common belief or habit in the category, honestly, or say something plain and unexpected that breaks the scroll. Not a pun.", good: "Skip the yearly furnace upsell", bad: "Everything you know is wrong" },
  { key: "proof", name: "Proof or result first", how: "Lead with one real number, result or small experiment from the facts. Never a number you made up or rounded up. No number in the facts: use a time, a day or a count of things in the post, or one of the no-number patterns.", good: "Same-day fixes from $89", bad: "Thousands of happy customers" },
  { key: "identity", name: "Relatable pain & identity callout", how: "Call out who the reader is or the exact moment they are in (\"POV: …\", \"For the [role] who…\"). Only a real pain they would say out loud. Never a vague yes/no question.", good: "POV: furnace quits on Friday", bad: "Does AI have your hours wrong?" },
  { key: "share", name: "Share / DM-send trigger", how: "Something worth forwarding: a check, a rule of thumb or a warning the reader would send to a partner, boss or colleague (\"Send this to whoever books your…\").", good: "Send this to your manager", bad: "Tag a friend who needs this" },
  { key: "before_after", name: "Before / after", how: "The customer's situation before and after, in a few words. Only results the facts support.", good: "Leaking tap to dry floor", bad: "Transform your life today" },
  { key: "local_proof", name: "Local detail", how: "A real local detail (street, neighbourhood, landmark, season) or real proof from the facts.", good: "Glebe kitchens, finished by Friday", bad: "Trusted by locals everywhere" },
]

/** Trigger keys written before v2 (stored on older posts), read as their v2 trigger. */
export const LEGACY_HOOK: Record<string, HookKey> = { pain: "loss_aversion", number: "proof", pattern_interrupt: "contrarian", reader_question: "identity" }

export const HOOK_NAME: Record<HookKey, string> = Object.fromEntries(HOOKS.map((h) => [h.key, h.name])) as Record<HookKey, string>

/** A stored trigger key (v2 or legacy) as its v2 key, or null. */
export function triggerKey(k: string | null | undefined): HookKey | null {
  if (!k) return null
  if ((HOOK_KEYS as readonly string[]).includes(k)) return k as HookKey
  return LEGACY_HOOK[k] ?? null
}
/** Owner-facing trigger name ("Loss aversion & warning"), or null. */
export const triggerName = (k: string | null | undefined): string | null => { const t = triggerKey(k); return t ? HOOK_NAME[t] : null }

/** Visual direction layouts each option carries. Shown as "Picture idea" (Canva / manual); the text card keeps its own style. */
export const VISUAL_LAYOUTS = ["big_number", "split_screen", "before_after", "checklist", "quote_card", "screen_recording"] as const
export type VisualLayout = (typeof VISUAL_LAYOUTS)[number]
export const LAYOUT_NAME: Record<VisualLayout, string> = { big_number: "Big number", split_screen: "Split screen", before_after: "Before / after", checklist: "Checklist", quote_card: "Quote card", screen_recording: "Screen recording" }
/** `direction` = the photo to take or make for this headline (lib/post-photo.ts turns it into a shot). */
export type Visual = { layout: VisualLayout; direction: string; /** The stop-scroll pattern of the image line. */ pattern?: PatternKey | null; /** The extra words a two-part pattern needs. */ parts?: PatternParts | null }

// ── Stop-scroll patterns (2026-12-22) ────────────────────────────────────────
// The words on a picture have one job: stop the scroll. A real number does it best; most small
// businesses have none in their facts, so these are the shapes that work WITHOUT one. The writer
// names the pattern of every option; the image maker draws the two-part ones (lib/image-style).
export const PATTERN_KEYS = ["number", "cross_out", "familiar_object", "call_out", "avoided_question", "their_words", "fill_blank", "flat_contrarian", "before_after_split", "odd_object"] as const
export type PatternKey = (typeof PATTERN_KEYS)[number]
/** wrong = the crossed-out line; from = the label on the notification; before/after = the two halves. */
export type PatternParts = { wrong?: string | null; from?: string | null; before?: string | null; after?: string | null }
export const PATTERNS: { key: PatternKey; name: string; how: string; good: string }[] = [
  { key: "number", name: "A real number", how: "A number from the facts, set huge. Only when the facts hold one. Otherwise a number that claims nothing: a time, a day, a count of things in the post.", good: "Fixed by 9am Saturday" },
  { key: "cross_out", name: "Cross-out swap", how: "What people believe, crossed out, with the truth under it. The headline is the truth (2 to 5 words); parts.wrong is the crossed-out belief (1 to 4 words).", good: "wrong: Cheapest quote / headline: Fixed the first time" },
  { key: "familiar_object", name: "Familiar object", how: "The line shown as a phone notification the reader has had themselves: a missed call, a text, a new review, a calendar reminder. The headline is the message; parts.from is the label on it (1 to 3 words).", good: "from: Reminder / headline: Oil change, overdue again" },
  { key: "call_out", name: "Call-out", how: "Name exactly who this is for, by role or by the moment they are in.", good: "For dentists with empty Tuesdays" },
  { key: "avoided_question", name: "The question they avoid", how: "The uncomfortable question the reader already asks in private. Never a yes/no opener.", good: "Who answers your phone Sunday" },
  { key: "their_words", name: "Their own words", how: "Something the customer says out loud, as a quote. Never put a name on it.", good: "I'll book a cleaning next month" },
  { key: "fill_blank", name: "Fill in the blank", how: "A sentence that stops before its last word; the picture draws the blank. The headline is the sentence WITHOUT the last word.", good: "I skip the gym when" },
  { key: "flat_contrarian", name: "Flat contrarian", how: "One calm sentence against the usual advice. No hedge, no exclamation.", good: "Stop posting every single day" },
  { key: "before_after_split", name: "Before / after split", how: "Two halves of one picture. The headline names the change; parts.before and parts.after are the two states (1 to 4 words each).", good: "before: Dripping all night / after: Dry by breakfast" },
  { key: "odd_object", name: "One odd object", how: "One unexpected real thing, photographed close up, with a short line. The picture direction carries it.", good: "The $4 part plumbers hide" },
]
export const PATTERN_NAME = Object.fromEntries(PATTERNS.map((x) => [x.key, x.name])) as Record<PatternKey, string>
export const isPattern = (v: unknown): v is PatternKey => typeof v === "string" && (PATTERN_KEYS as readonly string[]).includes(v)
/** Patterns whose picture is the words themselves, drawn in code (no photo needed). */
export const DRAWN_PATTERNS: PatternKey[] = ["cross_out", "familiar_object", "their_words", "fill_blank", "before_after_split"]
export const STOP_SCROLL_RULES = [
  "The words on the picture have ONE job: stop the scroll. They do not describe the product, name the category or explain the post.",
  "Ladder: 1) a real number from the facts; 2) no such number: a number that claims nothing (a time, a day, a count of things in the post); 3) none fits: a no-number pattern. Never invent a number to get onto rung 1.",
  "One idea. 7 words or fewer on the picture in total. Read and understood in under one second.",
  "It must be true without proof: a belief, a moment, a question or a quote, never a result you cannot show.",
  "cover the logo and ask \"whose ad is this?\": if any business in the trade could run it, it is too generic. Name the trade's own moment or object.",
  "Never as the main line: a product description, the category name, \"Introducing\", \"We help\", a slogan or a pun.",
  "Use at least three different patterns across your options, and no pattern twice.",
  "Who speaks: this business. Who reads: ITS customers (a dentist's patients, a salon's clients), never a business owner. No marketing talk on the picture: no followers, posting, reach, leads, bookings, \"your customers\", \"your business\" (unless this business sells to business owners).",
  "Every line must make sense to a stranger with no caption: no line that starts or ends on it/this/that with nothing to point at (\"It got done.\", \"One meeting changes it\"), no bare \"Done.\"",
]

/** Business types the examples are written for. */
export type BusinessKind = "local_service" | "food_retail" | "b2b_software" | "health_clinic" | "online_store"

/** Good vs bad headlines per business type (shapes only: numbers in them stand for real facts). */
export const EXAMPLES: Record<BusinessKind, { label: string; pairs: { hook: HookKey; good: string; bad: string }[] }> = {
  local_service: {
    label: "Local service (plumber, cleaner, electrician, salon)",
    pairs: [
      { hook: "loss_aversion", good: "Burst pipe? We pick up", bad: "Quality plumbing you can trust" },
      { hook: "proof", good: "Booked within 2 hours", bad: "Fast, friendly, affordable service" },
      { hook: "local_proof", good: "Westboro furnaces fixed today", bad: "Serving the community proudly" },
      { hook: "share", good: "Send this to your landlord", bad: "Share this with everyone you know" },
    ],
  },
  food_retail: {
    label: "Restaurant, cafe or shop",
    pairs: [
      { hook: "contrarian", good: "Fresh bread gone by 11", bad: "Come visit us this weekend" },
      { hook: "before_after", good: "Lunch in 10 minutes flat", bad: "A dining experience like no other" },
      { hook: "local_proof", good: "Byward Market's late kitchen", bad: "The best food in town" },
      { hook: "identity", good: "POV: you forgot the cake", bad: "Are you hungry right now?" },
    ],
  },
  b2b_software: {
    label: "B2B, agency or software",
    pairs: [
      { hook: "loss_aversion", good: "ChatGPT names your competitor instead", bad: "Unlock your AI visibility potential" },
      { hook: "contrarian", good: "Stop paying for five agencies", bad: "The ultimate marketing solution" },
      { hook: "curiosity", good: "What AI says about you", bad: "Does AI have your hours wrong?" },
      { hook: "share", good: "Forward this to your marketer", bad: "Tag someone who needs this" },
    ],
  },
  health_clinic: {
    label: "Clinic, dentist or health practice",
    pairs: [
      { hook: "identity", good: "Tooth pain over the weekend?", bad: "Are you looking for a dentist?" },
      { hook: "proof", good: "Evening visits until 8pm", bad: "Care that changes lives" },
      { hook: "loss_aversion", good: "No more three-week waits", bad: "Struggling with your health?" },
      { hook: "share", good: "Send this to your partner", bad: "Share with your loved ones" },
    ],
  },
  online_store: {
    label: "Online store or product brand",
    pairs: [
      { hook: "before_after", good: "Cracked case to like new", bad: "Elevate your everyday carry" },
      { hook: "proof", good: "Ships free over $50", bad: "Amazing deals you'll love" },
      { hook: "contrarian", good: "Our boxes are deliberately plain", bad: "Shop the hottest trends now" },
      { hook: "curiosity", good: "Why cheap cases crack first", bad: "The secret nobody tells you" },
    ],
  },
}

/** Which example set fits this business best (a guess from its type words; fine to be rough). */
export function businessKind(type: string | null | undefined, b2b?: boolean): BusinessKind {
  const t = (type ?? "").toLowerCase()
  // Short words need word boundaries: "lawn care" is not a law firm, "space" is not a spa, "wrap" is not an app.
  if (b2b || /software|saas|agency|consult|marketing|b2b|platform|\bapps?\b|\bit services|accounting|\blaw\b|lawyer|legal|recruit/.test(t)) return "b2b_software"
  if (/dent|clinic|physio|chiro|health|medical|doctor|therap|\bvets?\b|veterinar|optom|\b(med|day)?spas?\b|wellness/.test(t)) return "health_clinic"
  if (/e-?commerce|online (store|shop)|shopify/.test(t)) return "online_store"
  if (/restaurant|cafe|café|coffee|bakery|\bbars?\b|\bpubs?\b|pizza|food|shop|store|boutique|florist|salon|barber/.test(t)) return /salon|barber/.test(t) ? "local_service" : "food_retail"
  if (/\bbrands?\b|products?\b/.test(t)) return "online_store"
  return "local_service"
}

/** The headline rules, numbered (prompt + docs + the reviewer read the same list). */
export const HEADLINE_RULES = [
  "4 or 5 words for an image headline. Count them.",
  "Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label (\"Our spring update\", \"Tips for homeowners\").",
  "Readable in 2 seconds by someone scrolling past. Plain words the customer uses. No jargon, no acronyms they wouldn't say.",
  "A question only if it names the reader or a real cost to them (\"Still losing calls after 5pm?\"). Never a vague yes/no question (\"Does AI have your hours wrong?\").",
  "No clickbait: nothing the post doesn't deliver (\"You won't believe\", \"This changes everything\", \"The secret to\"). The post must pay off what the headline promises.",
  "No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.",
  "No hype or AI-fluff words (unlock, elevate, game-changer, revolutionise, synergy, supercharge, next level, seamless, \"in today's fast-paced world\", \"Are you tired of\").",
  "No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.",
  "It must make sense on its own, without the caption, and read as one natural phrase a person would say out loud (\"Blank screen at 11pm?\"). Never two pieces stuck together with a comma (\"No more blank screen, 11pm\").",
]

/** First-line rules (the hook the reader sees above the fold). */
export const HOOK_LINE_RULES = [
  "One line, under 120 characters, that makes the reader stop. It can carry more detail than the headline but says the same idea.",
  "Zero runway: never open with \"Looking for…\", \"Are you looking for…\", \"Are you tired of…\", \"Did you know…\", \"In today's…\", \"Hey guys\", \"We're excited…\", \"Happy Monday\", \"How to…\" or \"Here are N…\".",
  "Speak to the customer (you/your), about their situation, not about the business's feelings.",
]

/** Platform-native bodies (each written for the account it goes to). */
export const BODY_PLATFORMS = ["instagram", "facebook", "linkedin"] as const
export type BodyPlatform = (typeof BODY_PLATFORMS)[number]
export const BODY_RULES: Record<BodyPlatform, string> = {
  instagram: "Instagram: visual-first. 2-4 punchy lines that make the picture make sense, one useful takeaway, then a Save or DM-share call to action (\"Save this for…\", \"Send this to…\"). Max 3 hashtags, at the very end.",
  facebook: "Facebook: direct response. Hook, then the pain or what it costs (only numbers from the facts; never label it \"the maths\"), then what the business does about it, then one clear call to action (call, book, visit). At most 2 hashtags, usually none.",
  linkedin: "LinkedIn: peer to peer, a professional talking to another. One concrete insight in 2-3 short paragraphs of full sentences, then one plain call to action. No one-word-per-line \"bro-etry\", no emoji walls, at most 3 hashtags at the end.",
}

/** Short video scripts (ad plan scripts, Repurpose, any Reels/Shorts script). */
export const VIDEO_RULES = [
  "40-70 spoken words in total (about 15-30 seconds). Count them.",
  "Zero runway: no \"Hey guys\", no intro, no \"In this video\", no name-and-welcome. Start mid-tension at 0.0s, on the problem or the result.",
  "Write numbers the way they are said out loud (\"eighty-nine dollars\", \"two hours\", \"eight p.m.\"), still only numbers from the facts.",
  "One call to action, at the end. Never two asks.",
]

/** The visual direction each option carries (one sentence + a layout). */
export const VISUAL_RULE = `For each option also give a one-sentence picture direction and its layout (${VISUAL_LAYOUTS.join(", ")}). The direction is one close-up photo of one real thing people would stop for: name the thing, what state it is in, and the light (worn toothbrush with bent bristles for "Brushing too hard?", dough risen over the edge of its bowl for "Fresh at 7am"). Pick something specific to the topic, that shows the feeling or the problem. Never people or hands, never words or screens in the picture, never the obvious prop everyone uses (light bulb, handshake, calculator, piggy bank, target, puzzle piece), never a drawing.`

/** The whole playbook as prompt text, with the example set for this business up front. `prefer` = triggers to lean on (least used this week). */
export function hookPlaybookText(kind: BusinessKind = "local_service", o: { headline?: string; /** "line" = no image headline here (Google posts): the rules apply to one opening line, without the 4-5 word count. */ mode?: "headline" | "line"; prefer?: HookKey[]; /** The stop-scroll pattern of the brand's last post (not used twice in a row). */ avoidPattern?: PatternKey | null } = {}): string {
  const ex = EXAMPLES[kind]
  return [
    "HOOK TRIGGERS (each option uses a DIFFERENT trigger; give its key as hookType):",
    ...HOOKS.map((h) => `- ${h.key} (${h.name}): ${h.how} Good: "${h.good}". Bad: "${h.bad}".`),
    ...(o.prefer?.length ? [`This brand used other triggers most this week: include ${o.prefer.map((k) => `${k}`).join(", ")} among your options.`] : []),
    `EXAMPLES FOR A ${ex.label.toUpperCase()} (image headlines; shapes only; any number must come from the facts):`,
    ...ex.pairs.map((p) => `- ${p.hook}: good "${p.good}" / bad "${p.bad}"`),
    ...(o.mode === "line" ? [] : [
      "STOP-SCROLL PATTERNS (the shape of the line on the picture; where the format has a pattern field, give the key):",
      ...PATTERNS.map((x) => `- ${x.key} (${x.name}): ${x.how} Example: ${x.good}.`),
      ...(o.avoidPattern ? [`The last post used ${o.avoidPattern}: do not use it this time.`] : []),
      ...STOP_SCROLL_RULES.map((r) => `- ${r.charAt(0).toUpperCase()}${r.slice(1)}`),
    ]),
    ...(o.mode === "line" ? [] : [`${(o.headline ?? "HEADLINE").toUpperCase()} RULES:`, ...HEADLINE_RULES.map((r, i) => `${i + 1}. ${r}`)]),
    o.mode === "line" ? "OPENING LINE RULES (rules 2-9 of the headline rules apply too, without the word count):" : "FIRST LINE RULES:",
    ...(o.mode === "line" ? HEADLINE_RULES.slice(1).map((r) => `- ${r}`) : []),
    ...HOOK_LINE_RULES.map((r, i) => `${i + 1}. ${r}`),
  ].join("\n")
}
