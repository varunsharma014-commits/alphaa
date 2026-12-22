# Creative rules: how Alphaa writes and picks headlines and hooks

Updated 2026-11-28 (v2: your "Universal Viral Hooks & Social Creatives" prompt merged in). Applies to: social posts (the image headline, the first line and a body per platform), Google listing updates (the opening line), ad statics and ad copy in the ad plan (Meta image headline, primary text, headline; Google search headlines and descriptions) and every short video script (the ad plan's scripts and Repurpose's script).

Your standing rules for all social content: 1 image, a 4-5 word headline on the image, a scroll-stopping hook, adds value, simple and short, "get it in 2 seconds". These stay. From your viral-hooks prompt I did NOT take the 6-10 word headline (4-5 stays) or the clarifying questions (everything here runs on its own).

Code: `src/lib/creative/` (`hooks.ts` triggers + rules, `checks.ts` code checks, `review.ts` AI review + pipeline, `rotation.ts` + `recent.ts` weekly trigger rotation, `texts.ts` per-platform texts, `social-writer.ts`, `actions.ts`, `view.ts`), `src/lib/gbp-poster.ts`, `src/lib/ad-strategy/creative.ts` + `generate.ts`, `src/lib/repurpose.ts`. Tests: `npx tsx scripts/test-creative.ts`. Live samples: `scripts/creative-samples.ts`.

---

## 1. What changed in v2, in one list

1. **Hook triggers**: your 6 psychological triggers are now the hook playbook, plus 2 of ours that don't overlap (before/after, local detail). The 5 options of a post use **5 different triggers** (code drops a repeat), and across a brand's week the triggers **rotate** (section 4).
2. **Review rubric**: two new scores, **share/save worthiness** and **payoff matches hook**. The two heaviest signals are now attention in the first 2 seconds and shares/saves. Truth is still a hard gate.
3. **Platform-native bodies**: one body per platform the post goes to (Instagram, Facebook, LinkedIn), saved on the post. Each account gets its own platform's text when it publishes; older posts with one text work as before.
4. **Short video scripts**: 40-70 spoken words, zero runway, start mid-tension, numbers written for speech, one call to action (ad plan scripts and Repurpose).
5. **Picture idea**: every option carries a one-sentence picture direction with a layout (big number, split screen, before/after, checklist, quote card, screen recording), shown in the preview as "Picture idea" for Canva or a photo of your own. The text card keeps the card style you picked (no new renderer).
6. **Banned phrases**: game-changer, unlock, elevate, "in today's fast-paced world", revolutionise, synergy, "Hey guys", "Are you tired of", one-word-per-line "bro-etry" and common AI fluff are refused by code.
7. **"Why this works"** now shows the trigger name and the share/save score.

The pipeline is the same: 5 options, code checks, one AI review, one rewrite if all are under the bar, the winner checked again in code.

---

## 2. The rubric (the AI review)

Each option is scored 1 to 10 on:

| Criterion | Chip in the app | What it means | Weight v2 (was) |
|---|---|---|---|
| scrollStop | Stops the scroll | Attention in the first 2 seconds: would your customer, scrolling fast, stop? | **22%** (22%) |
| shareSave | Worth saving or sending | Would someone save this, or DM it to a partner, boss or colleague? | **20%** (new) |
| clarity | Clear in 2 seconds | Understood by someone who has never heard of you. | 14% (20%) |
| payoff | Delivers on the hook | The body delivers what the hook promises, no generic advice after a strong hook. | 12% (new) |
| specificity | Specific | A thing, place, time, price or named pain, not vague. | 10% (15%) |
| relevance | Fits your customers | Speaks to your actual customer and what they buy. | 10% (15%) |
| truth | True to your facts | Every claim and number is in your facts. An invented number = 1. | 6% (10%), **and a hard gate** |
| platformFit | Fits the platform | Right for where it runs (image headline, each platform's body, Google listing, ad limits). | 3% (10%) |
| voice | Sounds like you | Your voice: plain, no hype, no agency speak. | 3% (8%) |

**The bar:** total 7.0 or more, **and** truth 8 or more (whatever the total), **and** clarity 7 or more, **and** payoff 6 or more. "7 means a good agency would run it as is."

Truth's weight went down because it no longer needs weight: anything under 8 is thrown out, so a high total can never carry an untrue line.

Calibration the reviewer is told: a vague yes/no question scores at most 5 on scroll-stop and clarity; a label ("Our spring update") at most 3 on scroll-stop; AI phrasing ("game-changer", "unlock", "in today's fast-paced world") at most 3 on voice and share/save; bro-etry at most 4 on platform fit; a strong hook followed by generic advice at most 4 on payoff; announcements and plain promotion at most 3 on share/save.

Reviews saved before v2 have no share/save or payoff score: their totals stay as they were and the app shows no share chip for them.

Ads: unchanged selection (best 4 Meta statics of 6, best 15 Google headlines of 20, best 4 descriptions of 6, a weak group rewritten once), scored on the v2 rubric.

---

## 3. Code checks (no AI, before and after the review)

- Image headline: **4 or 5 words**.
- The ads claims check (same as Google and Meta ads): no best, #1, leading, top-rated, guaranteed, cheapest, perfect, premier, award-winning; **every number must appear in your facts**; no emoji, placeholders, ALL CAPS, repeated characters; no "!" in headlines.
- **Your banned words** (Brand rules).
- No clickbait ("you won't believe", "this changes everything", "the secret to", "shocking"...).
- No hype words: unlock, unleash, elevate, supercharge, game-changer, next level, seamless, revolutionise/revolutionize, cutting-edge, synergy, ultimate, skyrocket, empower...
- **New: no AI fluff**, in headlines, first lines, bodies AND ad lines: "in today's fast-paced / digital world", "Hey guys / everyone", "Are you tired of", delve into, tapestry, embark on, in the realm of, look no further, it's no secret, buckle up, let's dive in, ever-evolving, harness the, transformative, at the end of the day, "whether you're a", "take it to the next level".
- **New: no bro-etry**: a body with 3 or more lines of 1-2 words is refused (hashtag lines don't count).
- **New, per platform**: Instagram max 3 hashtags, Facebook max 2, LinkedIn max 3; every body says something (12+ words).
- **New: 5 different triggers**: a second option with the same trigger is dropped.
- No topic labels ("Our latest update", "Introducing", "Tips for", "Happy Monday").
- **No vague yes/no question headlines** (starting with Does/Is/Are/Can/Will...). A question that names the pain is fine ("Still losing calls after 5pm?").
- No two ideas in one headline (colons/semicolons; a "POV:" callout is fine), no hashtags in a headline.
- First line: one line, under 120 characters, no runway openers ("Looking for…", "Are you tired of…", "Did you know…", "Hey guys", "We're excited…", "How to…").
- **New, video scripts**: 40-70 spoken words; no runway opener (hey, hi, welcome, "so,", "today I", "in this video", "let me", "my name is"); numbers written as words are read back as numbers ("eighty-nine" = 89) and must be in your facts (one to twelve are fine as ordinary words). Ad plan: scripts that break these are dropped while 4 stay. Repurpose: one retry.

---

## 4. Hook triggers (one set, 8)

| Trigger | Key | How | Good | Bad |
|---|---|---|---|---|
| Curiosity & open loop | curiosity | A specific gap the reader wants closed; the post closes it. Never vague clickbait. | What ChatGPT says about you | You won't believe this |
| Loss aversion & warning | loss_aversion | What they're losing now, or a costly mistake to stop. | Missed calls are booked elsewhere | Don't miss out on great service |
| Contrarian & pattern interrupt | contrarian | Challenge a common belief, or a plain unexpected statement. | Skip the yearly furnace upsell | Everything you know is wrong |
| Proof or result first | proof | Lead with one real number or result from the facts. | Same-day fixes from $89 | Thousands of happy customers |
| Relatable pain & identity callout | identity | "POV: …", "For the [role] who…": who they are, the moment they're in. | POV: furnace quits on Friday | Does AI have your hours wrong? |
| Share / DM-send trigger | share | A check or warning worth forwarding to a partner, boss or colleague. | Send this to your manager | Tag a friend who needs this |
| Before / after (ours) | before_after | Their situation before and after; only results the facts support. | Leaking tap to dry floor | Transform your life today |
| Local detail (ours) | local_proof | A real street, neighbourhood, landmark or season, or real proof. | Glebe kitchens, finished by Friday | Trusted by locals everywhere |

Merged from v1: "Pain or cost of waiting" became Loss aversion; "A specific number" became Proof; "Pattern interrupt" joined Contrarian; "A question that names the reader" became the identity callout. Older posts that carry the v1 keys are shown with the new names.

Examples per business type (local service, restaurant or shop, B2B or software, clinic, online store; 4 each now, one of them a share trigger) are in `src/lib/creative/hooks.ts` (`EXAMPLES`). Numbers in examples are shapes only.

**Weekly rotation** (`rotation.ts`, `recent.ts`): I count which trigger won each of the brand's social posts and Google updates in the last 7 days. (1) The writer is told to include the 3 least-used triggers among its 5 options. (2) When the review is close, the least-used trigger wins: a passing option within **0.5 points** of the best one, with a trigger used less this week, is picked instead (the review notes it as `rotated`). A clearly better option always wins; a failing one never does.

### Headline rules (given to the writer and the reviewer)

1. 4 or 5 words for an image headline. Count them.
2. Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label.
3. Readable in 2 seconds by someone scrolling past. Plain words the customer uses.
4. A question only if it names the reader or a real cost to them. Never a vague yes/no question.
5. No clickbait: nothing the post doesn't deliver. The post must pay off what the headline promises.
6. No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.
7. No hype or AI-fluff words (unlock, elevate, game-changer, revolutionise, synergy, supercharge, next level, seamless, "in today's fast-paced world", "Are you tired of").
8. No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.
9. It must make sense on its own, without the caption, and read as one natural phrase a person would say out loud ("Blank screen at 11pm?"). Never two pieces stuck together with a comma ("No more blank screen, 11pm").

### First line rules

1. One line, under 120 characters, that makes the reader stop. Same idea as the headline.
2. Zero runway: never open with "Looking for…", "Are you looking for…", "Are you tired of…", "Did you know…", "In today's…", "Hey guys", "We're excited…", "Happy Monday", "How to…" or "Here are N…".
3. Speak to the customer (you/your), about their situation.

### Platform-native bodies

The writer writes a body for each platform the post goes to (the brand's connected Instagram, Facebook and LinkedIn accounts; all three when none is connected, so the preview shows them):

- **Instagram:** visual-first. 2-4 punchy lines that make the picture make sense, one useful takeaway, then a Save or DM-share call to action. Max 3 hashtags at the very end. Under 60 words.
- **Facebook:** direct response. Hook, the pain or what it costs (numbers only from the facts), what the business does about it, one clear call to action. At most 2 hashtags. Under 90 words.
- **LinkedIn:** peer to peer. One concrete insight in 2-3 short paragraphs of full sentences, one plain call to action. No bro-etry, no emoji walls, at most 3 hashtags. 60-140 words.

Every post = the chosen first line + that platform's body. Stored on the social post as `texts` (`instagram`, `facebook`, `linkedin`) next to the default `text` (the Facebook version). Publishing (`lib/social/publish.ts`) sends each account its own platform's text, then adds your Brand rules hashtags/disclaimer per platform as before; X, TikTok and every post written before v2 use `text`. "Try another headline" puts the new first line on every platform version; "Use this version" replaces them all.

### Short video scripts

1. 40-70 spoken words in total (about 15-30 seconds).
2. Zero runway: no "Hey guys", no intro, no "In this video". Start mid-tension at 0.0s, on the problem or the result.
3. Numbers written the way they're said ("eighty-nine dollars", "two hours"), still only numbers from the facts.
4. One call to action, at the end.

Used in the ad plan's 12 scripts (all 15-30 seconds now; the 5-10 second cuts are gone) and Repurpose's script (was 30-45 seconds).

### Picture idea

Each option carries `visual { layout, direction, object }`: one sentence on what the image shows, the object drawn on the card (`lib/card-art.ts`), and a layout from big number, split screen, before/after, checklist, quote card, screen recording. Real things only (their place, work, product, screen), never just words on a color, never AI people or stock. The text card renderer has styles, not layouts, so the card is drawn as before and the idea is shown under "Why this works" as **Picture idea (Big number): …** for Canva or a photo of your own.

---

### Stop-scroll patterns (added 2026-12-22)

The words on the picture have one job: stop the scroll. Every option now also names a **pattern** (`PATTERNS` in `src/lib/creative/hooks.ts`), so a business with no number in its facts still gets a picture that stops a thumb.

The ladder, in order: 1) a real number from the facts; 2) a number that is not a claim (a time, a day, a count of things in the post); 3) one of the no-number patterns. A number is never invented.

| Pattern | What the picture says | Drawn by |
| --- | --- | --- |
| number | The number, said the way a person says it | bigStat and the other number layouts |
| cross_out | The wrong idea struck through, the right one below | `crossOut` |
| familiar_object | The message inside a phone notice | `notification` |
| call_out | Names exactly who it is for | any words layout |
| avoided_question | The question the reader avoids | any words layout |
| their_words | What customers say out loud. Speech, never a review, never a name | `saidCard` |
| fill_blank | A sentence the reader finishes | `fillBlank` |
| flat_contrarian | A flat claim against the usual advice | any words layout |
| before_after_split | Before and after, two short labels | `beforeAfter` |
| odd_object | One object that does not belong | photo or object layouts |

Rules the writer gets and the code checks (`patternProblems` in `checks.ts`): one idea; 7 words or fewer on the picture; true without proof; passes "whose ad is this?"; never a description of the business, a category name, "Introducing", "We help", a slogan or a pun; no long dash. The 5 options must use at least three different patterns, and the newest post's pattern is not used again (`lastPattern` in `recent.ts`).

Sample pictures: `scripts/stop-scroll-samples.ts`.

## 5. BEFORE: the exact prompts until v2 (v1, morning of 2026-11-28)

(The single-shot prompts from before the pipeline are in git history, commit 35a149e, docs/creative-rules.md section 5.)

#### Social post writer (v1) (Sonnet 5.5, structured output: 5 × {hookType, headline, hook} + body)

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

#### The reviewer (v1) (Sonnet 5.5, structured output: per option 7 scores + why + weakness, plus overall)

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

---

## 6. AFTER: the exact prompts now (v2)

`${…}` are filled in per business. The example below is a local service going to all three platforms, in a week where share, curiosity and contrarian were used least.

### Social post writer (Sonnet 5.5, structured output: 5 × {hookType, headline, hook, visual {layout, direction}} + bodies {instagram, facebook, linkedin})

```
Write one social media post for this business about: "${topic}".
Why now: ${context}
It goes to: Instagram, Facebook, LinkedIn. No clarifying questions: write it now from the facts.

The post is an opening line (the hook) and a body, with one picture that carries a 4 or 5 word headline.
1. Write FIVE options. Each = a headline for the image (exactly 4 or 5 words, a complete phrase), the matching first line of the post (under 120 characters) and a picture direction. Each option uses a DIFFERENT trigger. The reader must "get it in 2 seconds".
2. Then write ONE body PER PLATFORM, native to it. Each body reads well after ANY of the five first lines (never repeat or refer back to the first line's exact words) and pays off what the hooks promise: the concrete answer, number or check, never generic advice.
- Instagram: visual-first. 2-4 punchy lines that make the picture make sense, one useful takeaway, then a Save or DM-share call to action ("Save this for…", "Send this to…"). Max 3 hashtags, at the very end. Length: under 60 words.
- Facebook: direct response. Hook, then the pain or what it costs (only numbers from the facts; never label it "the maths"), then what the business does about it, then one clear call to action (call, book, visit). At most 2 hashtags, usually none. Length: under 90 words.
- LinkedIn: peer to peer, a professional talking to another. One concrete insight in 2-3 short paragraphs of full sentences, then one plain call to action. No one-word-per-line "bro-etry", no emoji walls, at most 3 hashtags at the end. Length: 60-140 words.
3. For each option also give a one-sentence picture direction and its layout (big_number, split_screen, before_after, checklist, quote_card, screen_recording): one real thing or place that shows what the headline says, so it lands in 2 seconds even without reading (a laptop with an empty page for "Blank screen at 11pm?"). Never people, never words in the picture, never stock, never just text on a colour. Then pick the object that shows it best (blank_screen, clock, calendar, phone_post, missed_call, search, chat, review, map_pin, envelope, checklist, chart, storefront, house, tools, cup, food, car, receipt, camera, scissors, plant, package, document): match the headline itself, not the business type. Use null only if none fits.
Use only the facts below; never invent prices, numbers, awards, results or guarantees. Never say "best", "#1" or "leading". Write in the same language as the facts and in the business's voice.

HOOK TRIGGERS (each option uses a DIFFERENT trigger; give its key as hookType):
- curiosity (Curiosity & open loop): Open a SPECIFIC gap the reader wants closed, and the post closes it. Name the thing; never vague clickbait. Good: "What ChatGPT says about you". Bad: "You won't believe this".
- loss_aversion (Loss aversion & warning): What they are losing right now (money, calls, time), or a costly mistake to stop making, in their own words. Good: "Missed calls are booked elsewhere". Bad: "Don't miss out on great service".
- contrarian (Contrarian & pattern interrupt): Challenge a common belief or habit in the category, honestly, or say something plain and unexpected that breaks the scroll. Not a pun. Good: "Skip the yearly furnace upsell". Bad: "Everything you know is wrong".
- proof (Proof or result first): Lead with one real number, result or small experiment from the facts. Never a number you made up or rounded up. Good: "Same-day fixes from $89". Bad: "Thousands of happy customers".
- identity (Relatable pain & identity callout): Call out who the reader is or the exact moment they are in ("POV: …", "For the [role] who…"). Only a real pain they would say out loud. Never a vague yes/no question. Good: "POV: furnace quits on Friday". Bad: "Does AI have your hours wrong?".
- share (Share / DM-send trigger): Something worth forwarding: a check, a rule of thumb or a warning the reader would send to a partner, boss or colleague ("Send this to whoever books your…"). Good: "Send this to your manager". Bad: "Tag a friend who needs this".
- before_after (Before / after): The customer's situation before and after, in a few words. Only results the facts support. Good: "Leaking tap to dry floor". Bad: "Transform your life today".
- local_proof (Local detail): A real local detail (street, neighbourhood, landmark, season) or real proof from the facts. Good: "Glebe kitchens, finished by Friday". Bad: "Trusted by locals everywhere".
This brand used other triggers most this week: include share, curiosity, contrarian among your options.
EXAMPLES FOR A LOCAL SERVICE (PLUMBER, CLEANER, ELECTRICIAN, SALON) (image headlines; shapes only; any number must come from the facts):
- loss_aversion: good "Burst pipe? We pick up" / bad "Quality plumbing you can trust"
- proof: good "Booked within 2 hours" / bad "Fast, friendly, affordable service"
- local_proof: good "Westboro furnaces fixed today" / bad "Serving the community proudly"
- share: good "Send this to your landlord" / bad "Share this with everyone you know"
HEADLINE RULES:
1. 4 or 5 words for an image headline. Count them.
2. Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label ("Our spring update", "Tips for homeowners").
3. Readable in 2 seconds by someone scrolling past. Plain words the customer uses. No jargon, no acronyms they wouldn't say.
4. A question only if it names the reader or a real cost to them ("Still losing calls after 5pm?"). Never a vague yes/no question ("Does AI have your hours wrong?").
5. No clickbait: nothing the post doesn't deliver ("You won't believe", "This changes everything", "The secret to"). The post must pay off what the headline promises.
6. No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.
7. No hype or AI-fluff words (unlock, elevate, game-changer, revolutionise, synergy, supercharge, next level, seamless, "in today's fast-paced world", "Are you tired of").
8. No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.
9. It must make sense on its own, without the caption, and read as one natural phrase a person would say out loud ("Blank screen at 11pm?"). Never two pieces stuck together with a comma ("No more blank screen, 11pm").
FIRST LINE RULES:
1. One line, under 120 characters, that makes the reader stop. It can carry more detail than the headline but says the same idea.
2. Zero runway: never open with "Looking for…", "Are you looking for…", "Are you tired of…", "Did you know…", "In today's…", "Hey guys", "We're excited…", "Happy Monday", "How to…" or "Here are N…".
3. Speak to the customer (you/your), about their situation, not about the business's feelings.

${facts}
```

Rewrite (only when every option is under the bar), appended to the same prompt:

```
Your first set didn't pass review. What was wrong:
${the code-check failures and the reviewer's weaknesses, one per line}

Write five NEW options that fix this (stronger hooks, five different triggers, concrete, exactly 4 or 5 words, only the facts), and new bodies if a body was the problem. Same format.
```

### The reviewer (Sonnet 5.5, structured output: per option 9 scores + why + weakness, plus overall)

```
You are a strict creative director. Review these ${platform} options for ${business}. Score EACH option from 1 to 10 on:
- scrollStop: attention in the first 2 seconds. Would this business's customer, scrolling fast, stop for it? A real pain, a real number, a surprising plain statement score high. Generic or vague scores 3 or less.
- shareSave: would someone SAVE this to come back to, or DM it to a partner, boss or colleague? Useful checks, rules of thumb, warnings and real numbers score high; announcements and plain promotion score 3 or less.
- clarity: is it understood in 2 seconds by someone who has never heard of the business? Jargon, puns, double meanings and stacked ideas score low.
- payoff: does the post (the body) deliver exactly what this hook promises? A strong hook followed by generic advice or a sales pitch that ignores it scores 4 or less.
- specificity: concrete (a thing, a place, a time, a price, a named pain) versus vague.
- relevance: does it speak to THIS business's actual customer and what they buy?
- voice: does it sound like the business (VOICE below): plain, no hype, no agency speak?
- truth: is every claim and number supported by the FACTS? A number not in the facts = 1. A promised result the facts don't support = 4 or less. Clickbait the post doesn't deliver = 3 or less.
- platformFit: ${platform note}

Calibrate: 7 means a good agency would run it as is. 9 or 10 is rare. A vague yes/no question ("Does AI have your hours wrong?") scores at most 5 on scrollStop and clarity. A label instead of a hook ("Our spring update") scores at most 3 on scrollStop. Generic AI phrasing ("game-changer", "unlock", "elevate", "in today's fast-paced world", "Are you tired of") scores at most 3 on voice and shareSave. One-word-per-line "bro-etry" scores at most 4 on platformFit.
The options were written to these rules; break any and it scores lower:
1. 4 or 5 words for an image headline. Count them.
2. Concrete: a thing, a time, a place, a price or a pain the customer recognises. Not a topic label ("Our spring update", "Tips for homeowners").
3. Readable in 2 seconds by someone scrolling past. Plain words the customer uses. No jargon, no acronyms they wouldn't say.
4. A question only if it names the reader or a real cost to them ("Still losing calls after 5pm?"). Never a vague yes/no question ("Does AI have your hours wrong?").
5. No clickbait: nothing the post doesn't deliver ("You won't believe", "This changes everything", "The secret to"). The post must pay off what the headline promises.
6. No claims beyond the facts. Any number must appear in the facts. Never best, #1, leading, top-rated, guaranteed, cheapest or perfect.
7. No hype or AI-fluff words (unlock, elevate, game-changer, revolutionise, synergy, supercharge, next level, seamless, "in today's fast-paced world", "Are you tired of").
8. No emoji, no hashtags, no ALL CAPS, no exclamation marks in a headline.
9. It must make sense on its own, without the caption, and read as one natural phrase a person would say out loud ("Blank screen at 11pm?"). Never two pieces stuck together with a comma ("No more blank screen, 11pm").
First line: One line, under 120 characters, that makes the reader stop. It can carry more detail than the headline but says the same idea. Zero runway: never open with "Looking for…", "Are you looking for…", "Are you tired of…", "Did you know…", "In today's…", "Hey guys", "We're excited…", "Happy Monday", "How to…" or "Here are N…". Speak to the customer (you/your), about their situation, not about the business's feelings.


Return every option id exactly once, with "why" (max 16 words, plain, e.g. "Names the cost of a missed call in five words.") and "weakness" (max 12 words, or "none"), plus "overall".

FACTS (the only true things)
${facts}

VOICE
${voice}

THE POST EVERY OPTION OPENS (shared body, one per platform)
[Instagram]
${instagram body}

[Facebook]
${facebook body}

[LinkedIn]
${linkedin body}

OPTIONS
[a1] headline: "…" | first line: "…" | trigger: loss_aversion
```

### Google listing update writer

Same as v1 with: "No clarifying questions: write it now from the details below.", "each a DIFFERENT trigger", the v2 trigger list, the "include the least-used triggers" line, and the rotation pick. The body is still one Google body (120-180 words, answer first).

### Ad plan

Copy: as v1, scored on the v2 rubric; the rewrite prompt carries the v2 trigger list. Scripts prompt now starts with:

```
Write 12 short video ad scripts for ${who}, scene by scene, following the playbook. Every script is 15-30 seconds with 40-70 spoken words. Mix formats, favouring kinetic text, notes/letters, POV one-liners and behind-the-scenes footage the owner can film on a phone. …

SCRIPT RULES (the spoken words = every voice-over line; with no voice-over, the on-screen text):
1. 40-70 spoken words in total (about 15-30 seconds). Count them.
2. Zero runway: no "Hey guys", no intro, no "In this video", no name-and-welcome. Start mid-tension at 0.0s, on the problem or the result.
3. Write numbers the way they are said out loud ("eighty-nine dollars", "two hours", "eight p.m."), still only numbers from the facts.
4. One call to action, at the end. Never two asks.
```

The ad plan's own hook types (price anchor, newness, confession…, ranked by measured hit rates in `ad-strategy/playbook.ts`) stay for ad hooks and scripts; the image headlines and Google lines use the v2 triggers.

### Repurpose (video script + LinkedIn post)

Video: "Write a vertical short-video script (Reels / Shorts) … No clarifying questions." + the 4 script rules above; scenes 3-5, 15-30 seconds; one retry when the code checks fail. LinkedIn: the LinkedIn body rule is added to its prompt; a bro-etry draft is rewritten once.

---

## 7. Where you see it

- **Social Studio → a post's preview:** each platform's frame (Instagram, Facebook, LinkedIn) shows that platform's own caption, and under the picture each platform's full text is listed ("Instagram caption", "Facebook caption", "LinkedIn post"). "Why this works" shows the score, the **trigger** chip (e.g. "Loss aversion & warning"), **Worth saving or sending N**, the strongest other scores, "Why I picked this headline", and **Picture idea**. "Try another headline", "Improve this post" and "Use this version" work as before. A scheduled post keeps its text until you pick the new version. Published posts can't change.
- **Ads → Your first ads:** the same "Why this works" per ad, and "Try another headline".
- Everything goes through Brand rules (banned words, always-say, hashtags, disclaimers) as before, on every platform version.
