// The shared hook playbook + headline rules for every creative Alphaa writes: social posts (the
// image headline + the first line), Google listing updates (the opening line), ad statics and ad
// copy (Meta image headline / primary text / headline, Google search headlines + descriptions)
// and the ad plan's video scripts. Pure and client-safe: the prompts in lib/creative/review.ts,
// lib/content.ts, lib/gbp-poster.ts and lib/ad-strategy/generate.ts read it, and
// docs/creative-rules.md prints it for the owner.
//
// Owner rules for all social content (Varun): 1 image, a 4-5 word headline on the image, a
// scroll-stopping hook, add value, simple and short, "get it in 2 seconds".

export const HOOK_KEYS = ["pattern_interrupt", "number", "pain", "curiosity", "contrarian", "before_after", "local_proof", "reader_question"] as const
export type HookKey = (typeof HOOK_KEYS)[number]

export type Hook = { key: HookKey; name: string; how: string; good: string; bad: string }

/** The eight hook types, strongest general-purpose first. Example numbers are shapes only: real ones come from the facts. */
export const HOOKS: Hook[] = [
  { key: "pain", name: "Pain or cost of waiting", how: "Name the thing the customer is losing right now (money, calls, time, sleep) in their own words.", good: "Missed calls are booked elsewhere", bad: "Don't miss out on great service" },
  { key: "number", name: "A specific number from the facts", how: "One real number from the facts (a price, a time, a count). Never a number you made up or rounded up.", good: "Same-day fixes from $89", bad: "Thousands of happy customers" },
  { key: "pattern_interrupt", name: "Pattern interrupt", how: "A short, unexpected statement that breaks the scroll: plain, concrete, a little surprising. Not a pun.", good: "Your website closes at night", bad: "Big news coming soon" },
  { key: "before_after", name: "Before / after", how: "The customer's situation before and after, in a few words. Only results the facts support.", good: "Leaking tap to dry floor", bad: "Transform your life today" },
  { key: "contrarian", name: "Contrarian", how: "Push back, honestly, on common advice or habit in the category.", good: "Skip the yearly furnace upsell", bad: "Everything you know is wrong" },
  { key: "curiosity", name: "Curiosity gap", how: "Open a question the reader wants closed, and the post closes it. The headline still says what it is about.", good: "What ChatGPT says about you", bad: "You won't believe this" },
  { key: "local_proof", name: "Local proof", how: "A real local detail (street, neighbourhood, landmark, season) or real proof from the facts.", good: "Glebe kitchens, finished by Friday", bad: "Trusted by locals everywhere" },
  { key: "reader_question", name: "A question that names the reader", how: "Only when it names who the reader is or their specific pain. Never a vague yes/no question.", good: "Still losing calls after 5pm?", bad: "Does AI have your hours wrong?" },
]

export const HOOK_NAME: Record<HookKey, string> = Object.fromEntries(HOOKS.map((h) => [h.key, h.name])) as Record<HookKey, string>

/** Business types the examples are written for. */
export type BusinessKind = "local_service" | "food_retail" | "b2b_software" | "health_clinic" | "online_store"

/** Good vs bad headlines per business type (shapes only: numbers in them stand for real facts). */
export const EXAMPLES: Record<BusinessKind, { label: string; pairs: { hook: HookKey; good: string; bad: string }[] }> = {
  local_service: {
    label: "Local service (plumber, cleaner, electrician, salon)",
    pairs: [
      { hook: "pain", good: "Burst pipe? We pick up", bad: "Quality plumbing you can trust" },
      { hook: "number", good: "Booked within 2 hours", bad: "Fast, friendly, affordable service" },
      { hook: "local_proof", good: "Westboro furnaces fixed today", bad: "Serving the community proudly" },
    ],
  },
  food_retail: {
    label: "Restaurant, cafe or shop",
    pairs: [
      { hook: "pattern_interrupt", good: "Fresh bread gone by 11", bad: "Come visit us this weekend" },
      { hook: "before_after", good: "Lunch in 10 minutes flat", bad: "A dining experience like no other" },
      { hook: "local_proof", good: "Byward Market's late kitchen", bad: "The best food in town" },
    ],
  },
  b2b_software: {
    label: "B2B, agency or software",
    pairs: [
      { hook: "pain", good: "ChatGPT names your rival instead", bad: "Unlock your AI visibility potential" },
      { hook: "contrarian", good: "Stop paying for five agencies", bad: "The ultimate marketing solution" },
      { hook: "curiosity", good: "What AI says about you", bad: "Does AI have your hours wrong?" },
    ],
  },
  health_clinic: {
    label: "Clinic, dentist or health practice",
    pairs: [
      { hook: "reader_question", good: "Tooth pain over the weekend?", bad: "Are you looking for a dentist?" },
      { hook: "number", good: "Evening visits until 8pm", bad: "Care that changes lives" },
      { hook: "pain", good: "No more three-week waits", bad: "Struggling with your health?" },
    ],
  },
  online_store: {
    label: "Online store or product brand",
    pairs: [
      { hook: "before_after", good: "Cracked case to like new", bad: "Elevate your everyday carry" },
      { hook: "number", good: "Ships free over $50", bad: "Amazing deals you'll love" },
      { hook: "pattern_interrupt", good: "Our boxes are deliberately plain", bad: "Shop the hottest trends now" },
    ],
  },
}

/** Which example set fits this business best (a guess from its type words; fine to be rough). */
export function businessKind(type: string | null | undefined, b2b?: boolean): BusinessKind {
  const t = (type ?? "").toLowerCase()
  if (b2b || /software|saas|agency|consult|marketing|b2b|platform|app\b|it services|accounting|law|legal|recruit/.test(t)) return "b2b_software"
  if (/dent|clinic|physio|chiro|health|medical|doctor|therap|vet|optom|spa|wellness/.test(t)) return "health_clinic"
  if (/restaurant|cafe|café|coffee|bakery|bar\b|pub|pizza|food|shop|store|boutique|florist|salon|barber/.test(t)) return /salon|barber/.test(t) ? "local_service" : "food_retail"
  if (/e-?commerce|online store|shopify|brand|products?\b/.test(t)) return "online_store"
  return "local_service"
}

/** The headline rules, numbered (prompt + docs + the reviewer read the same list). */
export const HEADLINE_RULES = [
  "4 or 5 words for an image headline. Count them.",
  "Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label (\"Our spring update\", \"Tips for homeowners\").",
  "Readable in 2 seconds by someone scrolling past. Plain words the customer uses. No jargon, no acronyms they wouldn't say.",
  "A question only if it names the reader or a real cost to them (\"Still losing calls after 5pm?\"). Never a vague yes/no question (\"Does AI have your hours wrong?\").",
  "No clickbait: nothing the post doesn't deliver (\"You won't believe\", \"This changes everything\", \"The secret to\").",
  "No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.",
  "No hype words (unlock, elevate, supercharge, game changer, next level, seamless, revolutionise).",
  "No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.",
  "It must make sense on its own, without the caption.",
]

/** First-line rules (the hook the reader sees above the fold). */
export const HOOK_LINE_RULES = [
  "One line, under 120 characters, that makes the reader stop. It can carry more detail than the headline but says the same idea.",
  "Never open with \"Looking for…\", \"Are you looking for…\", \"Did you know…\", \"In today's…\", \"We're excited…\", \"Happy Monday\", \"How to…\" or \"Here are N…\".",
  "Speak to the customer (you/your), about their situation, not about the business's feelings.",
]

/** The whole playbook as prompt text, with the example set for this business up front. */
export function hookPlaybookText(kind: BusinessKind = "local_service", o: { headline?: string; /** "line" = no image headline here (Google updates): the rules apply to one opening line, without the 4-5 word count. */ mode?: "headline" | "line" } = {}): string {
  const ex = EXAMPLES[kind]
  return [
    "HOOK TYPES (pick a different one for each option):",
    ...HOOKS.map((h) => `- ${h.key} (${h.name}): ${h.how} Good: "${h.good}". Bad: "${h.bad}".`),
    `EXAMPLES FOR A ${ex.label.toUpperCase()} (image headlines; shapes only; any number must come from the facts):`,
    ...ex.pairs.map((p) => `- ${p.hook}: good "${p.good}" / bad "${p.bad}"`),
    ...(o.mode === "line" ? [] : [`${(o.headline ?? "HEADLINE").toUpperCase()} RULES:`, ...HEADLINE_RULES.map((r, i) => `${i + 1}. ${r}`)]),
    o.mode === "line" ? "OPENING LINE RULES (rules 2-9 of the headline rules apply too, without the word count):" : "FIRST LINE RULES:",
    ...(o.mode === "line" ? HEADLINE_RULES.slice(1).map((r) => `- ${r}`) : []),
    ...HOOK_LINE_RULES.map((r, i) => `${i + 1}. ${r}`),
  ].join("\n")
}
