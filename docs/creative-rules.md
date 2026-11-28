# Creative rules: how Alphaa writes and picks headlines and hooks

Updated 2026-11-28. Applies to: social posts (the image headline and the first line), Google listing updates (the opening line), ad statics and ad copy in the ad plan (Meta image headline, primary text, headline; Google search headlines and descriptions) and the ad plan's video scripts (opening lines and hook swaps).

Your standing rules for all social content: 1 image, a 4-5 word headline on the image, a scroll-stopping hook, adds value, simple and short, "get it in 2 seconds".

Code: `src/lib/creative/` (`hooks.ts` playbook, `checks.ts` code checks, `review.ts` AI review + pipeline, `social-writer.ts`, `actions.ts`), `src/lib/gbp-poster.ts`, `src/lib/ad-strategy/creative.ts`. Tests: `npx tsx scripts/test-creative.ts`. Live samples: `scripts/creative-samples.ts`.

---

## 1. What changed, in one picture

**Before:** one AI call wrote the post and one headline. No hook framework, no second opinion. That is how "Does AI Have Your Hours Wrong?" got through.

**After:**

1. The writer writes **5 options** (headline + first line, each a different hook type) and one body, in one call.
2. **Code checks** throw out any option that breaks a hard rule (word count, banned words, claims, numbers not in your facts, clickbait, hype, vague yes/no questions).
3. A **separate AI review** (Claude Sonnet 5.5, one call for the whole batch) scores every option on 7 criteria.
4. Anything **under the bar is rejected**. If every option is under the bar, I write a new set **once** (with the reviewer's notes) and review again.
5. The winner is **checked by code again**, then saved with its scores, the one-line reason and up to 3 runner-ups.
6. You see "Why this works" and can tap **Try another headline** (swaps headline + first line, redraws the picture). On waiting posts, **Improve this post** writes a stronger version you can pick. Nothing is published by any of this.

Cost: the review is one extra Sonnet call per post (or per ad plan batch). It is metered like every AI call (feature `creative-review`, counted in the brand's AI cost and its AI ceiling). Typical time: 10-20 seconds per social post (was 2-3 seconds).

---

## 2. The rubric (the AI review)

Each option is scored 1 to 10 on:

| Criterion | Chip in the app | What it means |
|---|---|---|
| scrollStop | Stops the scroll | Would your customer, scrolling fast, stop? Generic = 3 or less. |
| clarity | Clear in 2 seconds | Understood by someone who has never heard of you. |
| specificity | Specific | A thing, place, time, price or named pain, not vague. |
| relevance | Fits your customers | Speaks to your actual customer and what they buy. |
| voice | Sounds like you | Your voice: plain, no hype, no agency speak. |
| truth | True to your facts | Every claim and number is in your facts. An invented number = 1. |
| platformFit | Fits the platform | Right for where it runs (image headline, Google listing, ad limits). |

**Total** = weighted average: scroll-stop 22%, clarity 20%, specificity 15%, relevance 15%, truth 10%, platform 10%, voice 8%.

**The bar:** total 7.0 or more, **and** truth 8 or more, **and** clarity 7 or more. "7 means a good agency would run it as is."

Calibration the reviewer is told: a vague yes/no question ("Does AI have your hours wrong?") scores at most 5 on scroll-stop and clarity; a label ("Our spring update") at most 3 on scroll-stop.

Ads: the best 4 Meta statics (of 6, each with 3 image headline options), the best 15 Google headlines (of 20) and the best 4 descriptions (of 6) are kept. If fewer than 2 statics, 8 headlines or 2 descriptions pass, that group is rewritten once. Scripts: openers and hook swaps are scored; scripts are ordered best first and the weakest are dropped (at least 4 stay).

---

## 3. Code checks (no AI, before and after the review)

- Image headline: **4 or 5 words**.
- The ads claims check (same as Google and Meta ads): no best, #1, leading, top-rated, guaranteed, cheapest, perfect, premier, award-winning; **every number must appear in your facts**; no emoji, placeholders, ALL CAPS, repeated characters; no "!" in headlines.
- **Your banned words** (Brand rules).
- No clickbait ("you won't believe", "this changes everything", "the secret to", "shocking"...).
- No hype words (unlock, elevate, supercharge, game changer, next level, seamless, revolutionise, ultimate...).
- No topic labels ("Our latest update", "Introducing", "Tips for", "Happy Monday").
- **No vague yes/no question headlines** (starting with Does/Is/Are/Can/Will...). A question that names the pain is fine ("Still losing calls after 5pm?").
- No two ideas in one headline (colons/semicolons), no hashtags in a headline.
- First line: one line, under 140 characters, no weak openers ("Looking for…", "Did you know…", "We're excited…", "How to…").
- The post body: claims and numbers checked the same way.

---

## 4. Hook playbook (8 types)

| Hook | How | Good | Bad |
|---|---|---|---|
| Pain or cost of waiting | Name what the customer is losing right now | Missed calls are booked elsewhere | Don't miss out on great service |
| A specific number from the facts | One real number (price, time, count) | Same-day fixes from $89 | Thousands of happy customers |
| Pattern interrupt | Short, unexpected, plain, concrete | Your website closes at night | Big news coming soon |
| Before / after | Their situation before and after | Leaking tap to dry floor | Transform your life today |
| Contrarian | Honest pushback on a category habit | Skip the yearly furnace upsell | Everything you know is wrong |
| Curiosity gap | Opens a question the post closes | What ChatGPT says about you | You won't believe this |
| Local proof | A real local detail or real proof | Glebe kitchens, finished by Friday | Trusted by locals everywhere |
| Question that names the reader | Only with the reader or their pain | Still losing calls after 5pm? | Does AI have your hours wrong? |

Examples per business type (local service, restaurant or shop, B2B or software, clinic, online store) are in `src/lib/creative/hooks.ts` (`EXAMPLES`). The writer gets the set that matches the business. Numbers in examples are shapes only: real numbers must come from the facts.

### Headline rules (given to the writer and the reviewer)

1. 4 or 5 words for an image headline. Count them.
2. Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label ("Our spring update", "Tips for homeowners").
3. Readable in 2 seconds by someone scrolling past. Plain words the customer uses. No jargon, no acronyms they wouldn't say.
4. A question only if it names the reader or a real cost to them ("Still losing calls after 5pm?"). Never a vague yes/no question ("Does AI have your hours wrong?").
5. No clickbait: nothing the post doesn't deliver ("You won't believe", "This changes everything", "The secret to").
6. No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.
7. No hype words (unlock, elevate, supercharge, game changer, next level, seamless, revolutionise).
8. No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.
9. It must make sense on its own, without the caption.

### First line rules

1. One line, under 120 characters, that makes the reader stop. It can carry more detail than the headline but says the same idea.
2. Never open with "Looking for…", "Are you looking for…", "Did you know…", "In today's…", "We're excited…", "Happy Monday", "How to…" or "Here are N…".
3. Speak to the customer (you/your), about their situation, not about the business's feelings.

---

## 5. BEFORE: the exact prompts until 2026-11-28

### Social post (lib/content.ts `writeSocialFrom`, Sonnet 5.5, one call)

```
Write one social media post (Facebook / Instagram / LinkedIn) for this business about: "${topic}".
Why now: ${context}            ← only when there is one
Hook in the first line, then 2-4 short lines that give the reader something useful, then one simple call to action. Under 90 words. At most 3 hashtags at the end, only if they fit. Use only the facts below; never invent prices, numbers, awards or guarantees. Never say "best", "#1" or "leading".
Then on a last line write "HEADLINE: " and a complete 4 to 6 word headline for the image (a full phrase, never cut off), in the same language, readable in two seconds.

${facts}
```

(This is still the fallback if the pipeline fails, with "4 or 5 words" and "Name a concrete thing or pain; never a vague yes/no question" added.)

### Google listing update (lib/gbp-poster.ts, Sonnet 4.6, one call; now only the fallback)

```
You are an SEO content writer helping a business owner write a Google Business Profile post.

Business: ${businessName}
Business type: ${businessType}
City: ${locality}        ← or "City: not provided — do NOT reference a city, location, or 'local area' in the post."
Post type: ${postType} — ${postTypeGuide}
Topic/focus: ${topic}    ← or "Choose a relevant topic for this business."

Write a compelling Google Business Profile post that is 150-200 words. Make it sound natural and warm. Mention the business naturally, and reference the city/location where it is relevant (e.g. a business that serves a local area) — but don't force a location reference if the business primarily serves customers online, nationally, or B2B. Include a clear call to action.

AEO (AI-engine optimization) hard rules — these are mandatory and apply even within the short word count. Do NOT add a multi-question FAQ section (it will not fit a short GBP post):
1. Open with a clear question that someone might ask an AI engine when looking for what this business offers, e.g. "Looking for a ${businessType} you can trust?" or "Where can I find a good ${businessType}?" — include the city only if the business serves a local area.
2. Answer that question directly in the first 1-2 sentences — AI engines favor direct, up-front answers. Lead with "${businessName}" as the answer (add "in ${locality}" if the business is location-based).
3. Include the business name (${businessName}) naturally in the first paragraph, and the city (${locality}) too if location is relevant.
4. End with a single short line stating the business name, city and website or phone IF you know them from the details above. NEVER invent an address or phone number, and NEVER write bracket placeholders like "[address]" or "[phone]" — if you don't know a fact, leave it out entirely.

${voice}
${brand rules}
Never call the business "the best", "#1", "top" or "leading", even if the topic uses those words.
Return ONLY valid JSON with this exact structure — no markdown, no explanation:
{
  "content": "<the full post text, 150-200 words>",
  "callToAction": "<a short CTA phrase like 'Call us today', 'Visit us this weekend', 'Book your appointment now'>"
}
```

Note rule 1: it told the writer to open with "Looking for a … you can trust?", the weakest kind of hook.

### Ad plan (lib/ad-strategy/generate.ts, Opus 5.5)

Same plan prompt as now (playbook brief, hard rules, facts, competitor ads) but asked for **4** Meta statics with **one** `imageHeadline` ("4-5 words drawn on the image"), 15 Google headlines and 4 descriptions. Lines only went through the claims check; nothing scored or compared them.

---

## 6. AFTER: the exact prompts now

`${…}` are filled in per business. The hook playbook block is the one in section 4, with the example set for the business type.

### Social post writer (Sonnet 5.5, structured output: 5 × {hookType, headline, hook} + body)

```
Write one social media post (Facebook / Instagram / LinkedIn) for this business about: "${topic}".
Why now: ${context}

The post is an opening line (the hook) and a body, with one picture that carries a 4 or 5 word headline.
1. Write FIVE options. Each = a headline for the image (exactly 4 or 5 words, a complete phrase) and the matching first line of the post (under 120 characters). Use a different hook type for each option. The reader must "get it in 2 seconds".
2. Then write ONE body that reads well after ANY of the five first lines (never repeat or refer back to the first line's exact words): 2-4 short lines that give the reader something useful, then one simple call to action. First line + body under 90 words. At most 3 hashtags at the end of the body, only if they fit.
Use only the facts below; never invent prices, numbers, awards, results or guarantees. Never say "best", "#1" or "leading". Write in the same language as the facts and in the business's voice.

HOOK TYPES (pick a different one for each option):
- pain (Pain or cost of waiting): … Good: "…". Bad: "…".
  (all 8 types, section 4)
EXAMPLES FOR A <BUSINESS TYPE> (image headlines; shapes only; any number must come from the facts):
- …
HEADLINE RULES:
1. … 9.   (section 4)
FIRST LINE RULES:
1. … 3.   (section 4)

${facts: business, type, location, website, their own words, voice + brand rules}
```

Rewrite (only when every option is under the bar), appended to the same prompt:

```
Your first set didn't pass review. What was wrong:
${the code-check failures and the reviewer's weaknesses, one per line}

Write five NEW options that fix this (stronger hooks, concrete, exactly 4 or 5 words, only the facts), and a new body if the body was the problem. Same format.
```

### Google listing update writer (Sonnet 5.5, structured output: 5 openers + body + call to action)

```
You are writing a Google Business Profile post for a business owner.

Business: ${businessName}
Business type: ${businessType}
City: ${locality}
Post type: ${postType} — ${postTypeGuide}
Topic/focus: ${topic}

1. Write FIVE different opening lines (each under 120 characters, a different hook type). The opening line is what a local searcher sees first: name their need, the cost of waiting, or one real fact. A question is fine only if it names the reader's specific need ("Furnace out before the weekend?"); never "Looking for a ${businessType} you can trust?".
2. Then write ONE body (120-180 words) that reads well after ANY of the five lines. Its first sentence answers directly, with "${businessName}" as the answer (add "in ${locality}" if the business is location-based): AI assistants quote direct, up-front answers. Mention the business name naturally, and the city where it is relevant. Warm, natural, plain. End with one short line with the business name, city and website or phone ONLY if known from the details above. Never invent an address, phone, price, number or result, and never write [bracket placeholders]. No FAQ section.
3. A short call to action phrase.

HOOK TYPES … EXAMPLES … (section 4)
OPENING LINE RULES (rules 2-9 of the headline rules apply too, without the word count):
- … (headline rules 2-9)
1. … 3. (first line rules)

${voice}
${brand rules}
Never call the business "the best", "#1", "top" or "leading", even if the topic uses those words.
```

### Ad plan

The plan prompt now also carries the hook playbook ("CREATIVE PLAYBOOK (image headlines, primary text first lines, Google headlines)") and asks for **6** Meta statics with **3** `imageHeadlines` each, **20** Google headlines and **6** descriptions. After the claims check, one review call scores every image headline option and Google line (rules: "Rule 1 (4-5 words) applies only to image headlines. Ad headlines and descriptions follow their own character limits."). A weak group is rewritten once with this prompt (Sonnet 5.5):

```
Rewrite ad copy for ${business}. The first set was too weak. What was wrong:
${reviewer notes}

Write ${n} Facebook/Instagram static ads (primary text under 125 characters, headline under 40 characters, 3 image headline options of 4-5 words each), ${n} Google search headlines (each under 30 characters) and ${n} Google descriptions (each under 90 characters). Empty lists for anything asked as 0.
Use only the facts: any number must appear in them. Never best, #1, leading, guaranteed, cheapest. No emoji, no hashtags, no exclamation marks in headlines.

${hook playbook}

FACTS
${facts}
```

Scripts: one more review call scores each script's opening line and its 3 hook swaps (rules: one opening line each).

### The reviewer (Sonnet 5.5, structured output: per option 7 scores + why + weakness, plus overall)

```
You are a strict creative director. Review these ${platform} options for ${business}. Score EACH option from 1 to 10 on:
- scrollStop: would this business's customer, scrolling fast, stop for it? A real pain, a real number, a surprising plain statement score high. Generic or vague scores 3 or less.
- clarity: is it understood in 2 seconds by someone who has never heard of the business? Jargon, puns, double meanings and stacked ideas score low.
- specificity: concrete (a thing, a place, a time, a price, a named pain) versus vague.
- relevance: does it speak to THIS business's actual customer and what they buy?
- voice: does it sound like the business (VOICE below): plain, no hype, no agency speak?
- truth: is every claim and number supported by the FACTS? A number not in the facts = 1. A promised result the facts don't support = 4 or less. Clickbait the post doesn't deliver = 3 or less.
- platformFit: ${platform note}

Calibrate: 7 means a good agency would run it as is. 9 or 10 is rare. A vague yes/no question ("Does AI have your hours wrong?") scores at most 5 on scrollStop and clarity. A label instead of a hook ("Our spring update") scores at most 3 on scrollStop.
The options were written to these rules; break any and it scores lower:
1. … 9. (headline rules)
First line: (first line rules)
(for Google updates and video openers: "Each option here is ONE opening line, not an image headline: rule 1 (4-5 words) does not apply; judge it as a line.")

Return every option id exactly once, with "why" (max 16 words, plain, e.g. "Names the cost of a missed call in five words.") and "weakness" (max 12 words, or "none"), plus "overall".

FACTS (the only true things)
${facts}

VOICE
${voice}

THE POST EVERY OPTION OPENS (shared body)
${body}

OPTIONS
[a1] headline: "…" | first line: "…" | hook type: pain
…
```

Platform notes used: social = "the image headline is 4-5 words and readable on a phone in 2 seconds; the first line shows above the fold and must make the reader tap "more"."; Google update = "it shows on the business's Google listing to people searching nearby; the opening line is all they see before "more", so it must name their need plainly. No hashtags."; ads = "Meta image headline: 4-5 words that read on a phone feed in 2 seconds, with the primary text's first line working muted. Google headline: under 30 characters, says what they get. Google description: under 90 characters, one concrete reason plus the next step."; video = "the on-screen text in the first 2 seconds of a muted Reels/Facebook/YouTube Shorts ad: it must stop the thumb and say what this is."

---

## 7. Where you see it

- **Social Studio → a post's preview:** "Why this works" (score, 3 chips, "Why I picked this headline: …"), "Try another headline" (runner-ups; one tap swaps the headline and first line and redraws the picture), and on waiting posts "Improve this post" → "A stronger version is ready" → "Use this version". A scheduled post keeps its text until you pick the new version, so Autopilot never posts a version you didn't choose. Published posts can't change.
- **Ads → Your first ads:** the same "Why this works" per ad, and "Try another headline" (Meta: new image headline + picture; Google: a new first headline).
- Everything goes through Brand rules (banned words, always-say, hashtags, disclaimers) as before.
