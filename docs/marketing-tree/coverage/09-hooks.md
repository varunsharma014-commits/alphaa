# Guide 09: Hooks

Researched 2026-12-21. Inside: hook anatomy, cut-off points, lengths, a type matrix beyond the 8 triggers, templates by business and format, grammar, visual hooks, bait rules, testing, AI tells, trends.

Skipped, read there instead: the 8 triggers, rubric, rotation and headline rules (`docs/creative-rules.md` sections 1 to 4); hook build/test status (`coverage/03` section 2.2); 30 organic, 30 ad and 24 SEO hook patterns (`research/social-content-creators.md`, `paid-ads-creators.md`, `seo-aeo-creators.md`, section 2 of each); Reels reach signals, sound-off and LinkedIn format data (`docs/marketing/research-hooks-outreach.md`).

Labels: **[P]** platform-stated. **[S]** study with a named sample (vendor studies show correlation, not cause). **[T]** practitioner or vendor claim. **[J]** our judgment. "(summary)" means we saw the source through a search summary, not the full page.

## 1. The short version

1. A hook is 3 things said at once: picture, on-screen words, first spoken or written line. All three carry one idea. [J, T1]
2. Put the key noun or number in the first 2 words. Scanners often read only those. [S2 summary]
3. Write to the shortest cut: 27 characters for a Facebook Feed ad headline, 44 for Instagram Reels ad text, 125 for Instagram captions, 140 for LinkedIn. [P3, P4, T5, S6]
4. Short first lines do better on LinkedIn: 0 to 40 characters had the top median engagement, and each longer band did worse. [S7]
5. A first line with a question mark did worse on LinkedIn in two large samples. Default to a statement. [S7, S8]
6. A number in the first line did better on LinkedIn (35 vs 26 median likes). Use only real numbers. [S8]
7. Do not ask for likes, shares, comments or tags in a Facebook post. Meta demotes it. [P9]
8. Never say or hint that the reader has a health, money or identity trait in a Meta ad. "You" is fine. "Your diabetes" is not. [P10]
9. The body must deliver the hook. LinkedIn and YouTube both act against mismatch. [P11, P12]
10. Hook rate is not sales. In 88,329 Meta video ads, the category with the best hook rate ranked 12th of 14 on return on ad spend. [S13]
11. Test one thing at a time. A hook rate gap of 5 points needs about 1,250 impressions per version. A CTR gap of 1.0% vs 1.3% needs about 20,000. [J]
12. LinkedIn now lets readers flag "AI slop" and says views of it fell 40%. Generic hooks are a reach risk, not just a taste issue. [P14]
13. For clear, self-contained headlines, the owner's rules beat curiosity gaps. Negative words lifted clicks in news tests [S15], but keep them tied to a real problem. [J]

## 2. Anatomy of a hook

### 2.1 The seven parts

| Part | Job | Rule | Fails when |
|---|---|---|---|
| Visual | Stop the thumb | One subject, large, moving or high contrast | Logo card, slow pan, empty room |
| On-screen text | Say the promise with sound off | 3 to 7 words [T1]; image headline 4 to 5 (owner rule) | Full sentences, small type |
| Spoken line | Add the detail | 5 to 10 words [T1]; app allows 12 | Greeting, name, "today we" |
| Sound | Signal "a person is talking" | Speech from 0.0s when a person presents (data in `research-hooks-outreach.md` 1b) | Silent intro, long music build |
| First frame | Works as a still | Readable and understandable when paused | Black frame, fade-in, motion blur |
| First text line | Earn the "more" tap | Complete thought before the cut (section 3) | Cut mid-idea |
| Payoff | Keep the promise | Start delivering by second 3; finish before the CTA | Hook answers never arrive |

### 2.2 Short video, second by second [J, built from T1, P4, S16]

| Time | Picture | On-screen text | Voice | Check |
|---|---|---|---|---|
| 0.0s | Action already happening, or the result | Headline fully visible, no animate-in | First word starts | Pause here. Is it clear? |
| 0.0 to 1.0s | One movement or cut | Same headline | The problem, outcome or number | Many viewers decide in about 1s [T1] |
| 1.0 to 2.0s | New angle, zoom or prop | Hold | Finish the first sentence | One idea only |
| 2.0 to 3.0s | Show proof or the thing | May switch to line 2 | "Here is how" content, not "let me show you" | Skip rate is measured at 3s [S16] |
| 3.0 to 4.0s | Change shot | Caption style takes over | First concrete fact | Payoff has started |
| 4.0 to 5.0s | Brand visible in the scene (van, door sign, screen) | Business name if natural | Second fact | Brand present by 5s |

- Change the picture every 1 to 2 seconds in the first 5 (the app's ad playbook, `lib/ad-strategy/playbook.ts`; vendor-level evidence). [T]
- YouTube's A/B tool does not test Shorts. Test Shorts hooks as separate uploads or as ads. [P17]
- Keep text out of the top 14%, bottom 35% and 6% at each side on Reels placements. [P4] On 1080x1920 that is about y 270 to 1250, x 65 to 1015. [J]

### 2.3 Hook to payoff match

| Hook promises | Payoff must contain | Latest point |
|---|---|---|
| A number | That number and its source or basis | Video 5s; post first paragraph |
| A mistake | The mistake, then the fix | Video 8s |
| A list of N | Exactly N items | End of piece; item 1 by 5s |
| A before and after | Both, from your own real job | Video 3s for "after" |
| A price | The price or range, and what it includes | First screen |
| A question | A direct answer | First sentence |
| "How we did X" | Steps, not a pitch | Start by sentence 2 |

Fail test: cover the hook. Read the body. If you could not guess the hook's promise, rewrite one of them. [J]

## 3. Cut-off points by surface

No platform publishes most feed cut-offs. They move with device, font size, line breaks and emoji. Plan for the low number.

| Surface | Visible before cut | Hard limit | What must fit before the cut | Label |
|---|---|---|---|---|
| LinkedIn post | about 140 mobile, 210 desktop, about 3 lines | 3,000 | Full hook, ideally in 40 to 80 | S6, T18 |
| LinkedIn ad intro | 150 | 600 or 3,000 (two help pages differ) | Who and outcome | P19 (summary) |
| LinkedIn ad headline | 70 | 200 | Offer | P19 (summary) |
| Instagram feed caption | about 125 | 2,200 | Hook | T5 |
| Instagram Reels caption | about 55 to 60 | 2,200 | 6 to 9 key words | T5 |
| Instagram Reels image ad text | 44 recommended | n/a | One short sentence | P4 |
| Facebook organic post | no official figure; reports say 125, 240 or 477 | very long | Hook in 125 | T20 (summary) |
| Facebook Feed image ad primary text | 50 to 150 recommended | n/a | Hook in first 50, offer by 125 | P3 |
| Facebook Feed image ad headline | 27 recommended | n/a | Outcome or offer | P3 |
| YouTube title | no official figure; reports say 55 to 70; Shorts about 40 | 100 | Key words in first 40 | T21 (summary) |
| Google page title | no limit; cut to device width | none | Topic in first 30, brand last | P22 |
| Google Ads headline | shown whole if it serves | 30 (description 90) | A full idea; first 3 headlines work in any order | P23 |
| Email subject on phones | reports range 33 to 47 | n/a | Key point in first 35 | T24 |
| Email preview | varies | n/a | Adds to the subject, never repeats it | J |

Source conflicts:
- **Meta ad headline.** Meta's Ads Guide says 27 for Facebook Feed image ads [P3]. Third parties and `playbook.ts` use 40. Do: write 27, allow 40.
- **Email length.** Most sources point to about 40 to 45. One 6M-line study found 71+ characters did best, but it covers PR outreach, not customer email [S25 summary]. Do: keep about 45 for customer email.
- **Google titles.** An older 81,000-title study found 51 to 60 characters were rewritten least [S26 summary, 2022]. Google states no limit and lists other rewrite reasons: stale, vague, boilerplate, or not matching the main heading. [P22] Do: aim under 60 and match the H1.

## 4. Hook length in words

| Surface | Target words | Ceiling | Note |
|---|---|---|---|
| Image headline | 4 to 5 | 5 | Owner rule |
| Carousel slide 1 | 4 to 8 | 10 | Carousel is the exception [J] |
| Video on-screen hook | 3 to 7 | 8 | [T1] |
| Video spoken hook | 5 to 10 | 12 | [T1]; app limit is 12 |
| LinkedIn first line | 1 to 10 | 15 | 1 to 5 words had 30 median likes, 6 to 10 had 29, 11 to 15 had 25, 16+ had 28 [S8] |
| Instagram first line | 5 to 10 | 20 | Fit 125 characters [J] |
| Facebook first line | 6 to 12 | 20 | [J] |
| Email subject | 4 to 8 | 10 | About 45 characters [J] |
| Google ad headline | 3 to 5 | 30 characters | [P23] |
| Blog title | 6 to 10 | about 60 characters | [J] |
| Blog first sentence | 8 to 20 | 25 | Answer, not warm-up [J] |

## 5. Hook types beyond the 8 triggers

The 8 triggers say why someone stops. These say how the line is built. Combine one of each.

Stages: **U** unaware, **PB** problem aware, **SA** solution aware, **PR** product aware, **MA** ready to buy. All examples are invented shapes. Fill brackets only with true facts.

| Type | Use when | Stage | Template | Good | Bad | Risk |
|---|---|---|---|---|---|---|
| Direct answer | People search or ask it | SA, PR | [Thing] costs [price] to [price] | A crown costs [price] here | Let's talk about crowns | Price goes stale |
| Cost reveal | Price is hidden in your trade | SA | What [job] really costs in [city] | What a re-roof costs in [city] | Affordable quality roofing | Needs a real range |
| Price anchor | A dearer option is well known | SA, PR | [Alternative] [price]. Ours [price]. | New unit [price]. Repair [price]. | Cheapest in town | Unfair comparison |
| Newness | Something truly changed | PR, MA | Now [new thing] on [day] | Now open Sunday mornings | Big news!! | Fake newness |
| Demonstration | The work is visible | U, PB | Watch [thing] come [result] | Watch this stain lift | Our process is great | Staged footage |
| Result first | You have a finished job | PB, SA | [Result]. Here is the job. | Dry basement. Here's the fix. | Another happy customer | Needs consent |
| Mistake or warning | A common error costs money | PB | Stop [error] before [event] | Don't paint over that stain | You're doing it all wrong | Shaming |
| Myth vs fact | A false belief blocks sales | PB, SA | [Belief]? Not quite. | "Whitening harms enamel." Not quite. | Myths you must know!!! | Repeating the myth loudly |
| Confession | You can admit a real trade-off | SA, PR | We don't [thing]. Here's why. | We don't quote by phone | I failed. Then this happened. | Made-up drama |
| Reverse | A wrong-fit buyer exists | PR | Don't book [thing] if [case] | Skip us if you need same-hour | Do NOT buy this | Reads as a trick |
| Self-test | Reader can check in 10 seconds | U, PB | Check your [thing] for [sign] | Check this corner of your ceiling | Is your home safe? | Health or money traits |
| Specific number | You counted something | SA | [real number] [things] we found | [real number] leaks, same cause | Tons of customers agree | Untraceable number |
| Numbered list | Skimmable advice | SA | [N] checks before [action] | 3 checks before you sign | 27 insane tips | Listicle openers score low in one ad set [S27] |
| Story in motion | A real job had a turn | U, PB | [Time], [place], [problem] | 7am. No heat. Two kids home. | Let me tell you a story | Private details |
| Real deadline | A date truly matters | MA | [Action] by [date] or [result] | Book by [date] for spring start | Act now! | Fake urgency (banned) |
| Season or event | Timing creates need | PB | Before [event], do [thing] | Before the first frost, do this | Happy winter, friends | Stale after the date |
| Comparison | Buyer is choosing | SA, PR | [A] or [B]: pick by [factor] | Repair or replace: check age | Why we beat them | Naming rivals unfairly |
| Objection first | You hear one doubt often | PR, MA | "[Doubt]." Fair. Here's the math. | "Too expensive." Here's the math. | Still not convinced? | Sounds defensive |
| Review quote | A real customer said it | PR, MA | "[their words]" [first name, permission] | "They showed up when they said." | "Best ever!" (invented) | Fake testimonial (banned) |
| Behind the scenes | Trust is the barrier | U, SA | What happens before we [action] | What we check before drilling | Meet our amazing team | No point for reader |
| Qualifier | One group only | SA, PR | For [group] with [thing they own] | For owners of older brick homes | For people with bad credit | Meta personal attributes [P10] |

## 6. Templates by business type

Use with the 8 triggers. `{}` marks a real fact you must have. No fact, no template.

### 6.1 Local service (trades, cleaning, auto, salon)
1. {Problem}? We arrive by {time}.
2. {Job}: {price} to {price} in {city}.
3. Check your {part} before {season}.
4. We fixed this in {hours}. Watch.
5. Don't {DIY action}. Here's what breaks.
6. {Old thing} or new: check {one sign}.
7. Booking {month} jobs: {real number} slots left. (Only if true and updated.)
8. "{Customer words}" from a {neighborhood} job.

### 6.2 Clinic (dental, physio, optometry, wellness)
No outcome promises. No naming the reader's condition.
1. What happens at a first {service} visit.
2. {Service} costs {price}. Here's what's included.
3. {Plan} covers {thing}: check before {date}.
4. Open {day} until {time}.
5. Nervous about {procedure}? We explain each step. (Test against [P10]; safer: "Every {procedure} step, explained first.")
6. How long {treatment} takes, step by step.
7. {Myth} is not true. Here's why.
8. Questions people ask before {service}.

### 6.3 Restaurant and shop
1. {Dish} is back {day}.
2. {Meal} for {price}, {days} only.
3. Watch our {item} get made at {time}.
4. Gone by {time} most {days}. (Only if true.)
5. New this week: {item}.
6. Feeding {number} people? Order by {time}.
7. The {item} regulars order without looking.
8. {Occasion} is {date}. Order by {date}.

### 6.4 Online store
1. {Product}: {one measured fact}.
2. We tested {product} with {condition}.
3. {Product} or {alternative}? Pick by {factor}.
4. Ships to {region} in {days}.
5. Why this costs {price}: {material}.
6. Wrong size? {Real return rule}.
7. {Review count} reviews. Top complaint: {complaint}.
8. Order by {date} for {holiday}.

### 6.5 B2B and software
1. {Task} in {minutes}, shown live.
2. {Role}: stop {manual task} on {day}.
3. We audited {number} {things}. One pattern.
4. {Tool A} vs {tool B} for {job}.
5. The {report} your {boss} asks for.
6. What {price} buys, line by line.
7. Before renewing {category}, check this.
8. We were wrong about {belief}.

## 7. Hooks by format

| Format | The hook is | Do | Don't |
|---|---|---|---|
| Static image | Headline plus picture | 4 to 5 words, outcome first, one focal point | A second line of text |
| Carousel slide 1 | Cover promise | Say what they get by the last slide; show a swipe cue shape or cut-off edge [J] | Title page with logo |
| Reel or Short | Frame 1 plus first sentence | See 2.2 | Greeting or intro |
| LinkedIn text | Lines 1 and 2 | Line 1 is the claim under 80 characters; line 2 adds stakes | One word per line |
| Blog intro | Title plus first 2 sentences | Sentence 1 answers the title. Sentence 2 says who it is for or the key limit | "In this article" |
| Email | Sender, subject, preview | Treat all three as one hook; preview adds a new fact | Re: or Fwd: fakes |
| Ad | Visual, first 50 characters, headline | Offer and who by character 125; end with a CTA | Different promise from the landing page |
| Google Business post | First sentence | Name the event, offer or answer | Hashtags |

Email evidence: in 8,750 ecommerce campaigns from 37 brands, emoji made no difference and question subjects drew about 12% fewer clicks [S28 summary]. In cold email, emoji subjects had slightly fewer opens but a higher reply rate, 0.64% vs 0.48% [S29 summary]. Apple Mail privacy inflates opens, so judge subjects by clicks. [J]

## 8. Grammar rules

| Choice | Rule | Evidence |
|---|---|---|
| Person | "You" for ads and service posts. "We/I" for stories and proof. LinkedIn first-person openers got about 19 to 20% more reactions than the same creator's other posts. | S30 summary |
| Tense | Present or plain past. Avoid "will" (sounds like a promise). | J |
| Voice | Active. Passive is fine when it puts the key word first. | S2 summary |
| Numbers | Digits, not words. Exact beats round, only when true. | S2, S8 |
| Questions | Default off. If used, ask about a visible sign, not yes/no, and answer in line 2. One within-creator study of 3,417 hooks found a much smaller gap (0.93x the creator's average). | S7, S8, T31 |
| Negatives | One negative word tied to a real problem is fine. News tests: each added negative word +2.3% CTR, positive words -1.0%, in roughly 15-word headlines from 2013 to 2015. Do not stack them or use fear about health or money. | S15 summary |
| Concreteness | Name the thing, place, price or time. A meta-analysis of 8,977 headline tests found more concrete helps when the headline is vague and can hurt when already very concrete. So do not cram every detail in. | S32 summary |
| Punctuation | No "!" in Google Ads headlines, no repeated marks. No "...". One idea, so avoid colons except "POV:". | T33 summary; J |
| Capitals | Sentence case. Google disallows gimmicky capitals. | P34 summary |
| Emoji | None on images and subjects. 0 to 2 in bodies. Never as the first character. | J, S28 |
| Hedges | Cut "might", "maybe", "some tips". | J |

### Word lists
Use when true: exact nouns (crack, leak, invoice, booking), prices, days, times, city names, "before", "after", "check", "stop", "costs", "takes", "included", "same day" (if real), "new" (if real). [J]

Worn out or risky: unlock, elevate, supercharge, game-changer, secret, hack, "nobody tells you", "you won't believe", "this changes everything", "here's the thing", "let that sink in", "read that again", "stop scrolling", "I'm going to be honest", "unpopular opinion" (when the view is popular), ultimate, seamless, journey, "in today's world". [J; platform bait rules P11, P9]

## 9. Visual hooks

| Device | How | Evidence | Limit |
|---|---|---|---|
| Real face | Owner or staff, looking at camera, then at the thing | Faces drew more attention in banner tests and gaze direction steered viewers [S35 summary, 2017]; faces drew gaze in a 35-person food feed study [S36 summary] | Attention is not sales. Consent needed. No AI people |
| Motion at frame 1 | Hands doing the job, pour, peel, open | T1, J | No shaky or fast flashing |
| Contrast | Dark text on light block or the reverse; 4.5:1 or better | J (accessibility standard) | Stays inside safe zone |
| Prop | The broken part, the receipt, the tool | J | Real items only |
| Before and after | Same angle, same light, label both | J; ad playbook lists a wipe | Restricted for health and weight ads [J, see `ad-strategy/concepts.ts`] |
| Pattern break | Handwritten note, close-up texture, odd but real angle | T (playbook `VISUAL_HOOKS`) | Must relate to the offer |
| Screen recording | Real screen, cursor on the key button | T (playbook) | Hide personal data |
| Scale cue | Hand or coin beside small damage | J | None |

First-frame test: screenshot frame 1, shrink to phone thumbnail, show for 2 seconds. The viewer should say what it is about. [J]

Owner rules stay: no stock or web images, no AI people.

## 10. How platforms treat bait

| Platform | What is penalized | Effect | Since | Source |
|---|---|---|---|---|
| Meta (Facebook) | Posts that ask for votes, shares, comments, tags, likes or reactions. Exceptions: missing people or property, fundraisers, petitions | Demoted | 2017, current | P9 |
| Meta | Headlines that hold back key facts or exaggerate | Less reach | 2017 | P37 |
| Meta | Spammy captions and engagement farming | Less reach and no monetization | 2025 | T38 |
| Meta ads | Asserting or implying race, religion, age, health, disability, money trouble, criminal record, name and more | Ad rejected | current | P10 |
| LinkedIn | Engagement bait such as "comment to agree", recycled click-driven posts, video that does not match its text, comment automation and pods | Less distribution | Mar 2026 | P11 |
| LinkedIn | Low-effort, likely-AI content with no clear point of view; readers can flag it | Views of such content down 40% | button Aug 2026, stated 15 Sep 2026 | P14 |
| YouTube | Titles or thumbnails that promise what the video does not deliver | Removal under spam rules | enforcement stepped up Dec 2024 (India first) | P12 (summary) |

Meta personal attributes, safe rewrites [P10 rule; rewrites J]:

| Rejected shape | Safer shape |
|---|---|
| Do you have [condition]? | [Service] for [condition]: what to expect |
| Struggling with debt? | How [service] payment plans work |
| Meet other seniors | Meet seniors |
| Your [body problem] is showing | How we treat [problem] |

Engagement bait line: "Save this checklist" or "Send this to your landlord" asks for a save or send. Instagram rewards sends, but Meta's Facebook definition includes asking for shares. Do: let the content earn the send on Facebook. Make the object shareable ("Checklist for your landlord") and drop the command. Never use "comment YES" or "tag a friend". [J from P9]

## 11. Fatigue and rotation

- Meta flags creative fatigue when cost per result may exceed past ads because people have seen the image or video too often. [P39 summary] Meta publishes no frequency number in what we read.
- Vendor rules of thumb: frequency above 2.5 to 3, falling CTR, rising cost. [T40]
- The app already flags: frequency above 3 with link CTR down 30% or more from week 1, or cost per result up 40% or more (`lib/metaads/rules.ts`).
- Refresh order: new first 3 seconds or new image, same offer and body. Then new angle. Then new offer. [J]
- Organic: do not repeat the same trigger plus type pair within 14 days, or the same opening 3 words within 30 days. [J]
- Retire a template after 3 uses in a row below your median. [J]
- Do not repost near-identical copy. LinkedIn lists recycled posts as less wanted. [P11]

## 12. Testing hooks

### 12.1 Metrics

| Metric | Formula | Tells you | Not for |
|---|---|---|---|
| Hook rate | 3-second views / impressions | Did the opening stop them | Sales |
| Skip rate (Reels) | Share swiping away in first 3s [P41 summary] | Same, organic | Ads vs organic comparison |
| Hold rate | 15s views / 3s views (app) or ThruPlays / 3s views (others) | Did the body keep them | Comparing across definitions |
| Viewed vs swiped away (Shorts) | Studio metric | Opening strength | Titles |
| Link CTR | Link clicks / impressions | Did it earn a click | Lead quality |
| "See more" rate | Not exposed to most accounts | Use saves, comments, dwell proxies | n/a |
| Email click rate | Clicks / delivered | Subject plus body | Opens |
| Title CTR | Search Console clicks / impressions, same position | Title strength | Different queries |

### 12.2 Benchmarks (all vendor data; no official Meta figure found)

| Source | Sample | Figure |
|---|---|---|
| Billo [S13] | 88,329 Meta sales video ads, Jan to Jun 2026 | Average hook rate 25.44% (24.42% prior half) |
| Biddyco [S42 summary] | 479 ads, 17 US accounts, Jun to Aug 2026 | Median hook 20.9%, middle half 14.2 to 30.4% |
| MHI [S43 summary] | 60 consumer brands, Jan to Sep 2026 | Median 30.5% |
| Socialinsider [S16] | 9.77M organic Reels, Jan to Jun 2026 | Skip rate 65.5% at 1K to 5K followers, 60.5% at 100K+ |
| Galloway via vidIQ [T1] | not stated | Best Shorts keep 70 to 90% viewed |

Medians differ from 21% to 31%. Compare with your own last 10 ads first. The app's kill line (under 20%) sits below most medians, and the scale line is 30%. Keep them. [J]

### 12.3 How big a test must be [J: standard two-proportion math, 80% power, 95% confidence]

| Metric | Gap to detect | Impressions per version |
|---|---|---|
| Hook rate | 20% to 30% | about 300 |
| Hook rate | 25% to 30% | about 1,250 |
| Link CTR | 1.0% to 1.5% | about 7,800 |
| Link CTR | 1.0% to 1.3% | about 20,000 |
| Link CTR | 0.5% to 1.0% | about 4,700 |

So the app's 1,500-impression checkpoint can judge hook rate. It cannot separate small CTR gaps. Real feeds are noisier than this math.

### 12.4 Rules
1. Change one thing: the first 3 seconds, or the image, or line 1. Same body, offer, audience, budget.
2. 2 to 4 versions. More versions starve each one. [J]
3. Meta A/B test: run at least 7 days (another Meta page says 2 to 4 weeks), aim for 80% estimated power. [P44 summary]
4. Meta's help pages give two confidence bars, 65% and 75%. Use 75%. [P44 summary]
5. Plain ad sets are not split tests: delivery favors early leaders. Read them as hints. [J]
6. YouTube title or thumbnail test: up to 3 versions, winner by watch time share, not CTR, usually within 2 weeks, long videos only. [P17]
7. Kill early only for large misses (hook rate under 20% after 1,500 impressions; CTR under 0.6% on Meta; thresholds from the app's playbook). Keep a winner only if cost per lead or ROAS also holds. ROAS decides.
8. Small accounts: organic posts rarely reach test size. Pool by hook type across 10 or more posts, compare medians, and call it a hint. [J]
9. Log every test: line, trigger, type, format, date, impressions, result, keep or kill.

## 13. Hooks readers now read as AI

LinkedIn defines slop by missing point of view [P14]. Wikipedia's editors list recurring AI patterns, and warn these signs alone prove nothing [T45]. We found no study of which hook phrases readers spot. The list below is [J].

| Pattern | Example shape | Fix |
|---|---|---|
| Not X, it's Y | It's not a roof. It's peace of mind. | State Y with a fact |
| Three abstract nouns | Faster. Smarter. Better. | One concrete result |
| Fake reveal | Here's what nobody tells you | Say the thing |
| Drumroll fragment | The result? | Give the result |
| Profound opener | In a world where... | Start with the object |
| Fake candor | Let's be honest. | Delete |
| Stacked one-liners | I quit. Then everything changed. | Full sentence with a detail |
| Em dash pivot | Great coffee [dash] without the wait | Two short sentences |
| Verb puffery | Unlock, elevate, leverage, foster | Plain verb |
| Universal claim | Every business owner knows | Name who and when |
| Emoji bullet hook | rocket, fire, pointing hand | Remove |

Specificity test: could a rival post this line unchanged? If yes, add a fact only you have. [J]

## 14. What works, what doesn't, what's trending

### Works
| Item | Why | Evidence | Do this |
|---|---|---|---|
| Short first line | Read before the cut | S7, S8 | 40 characters when possible |
| Statement with a number | Concrete | S8 | Real digits only |
| Story or contrarian opener | Top two LinkedIn medians (2.60%, 2.31% vs 2.16% question) | S7 (309,614 posts, Dec 2025 to May 2026) | One real moment |
| Key words first | Scanning | S2 | Noun or number in words 1 and 2 |
| Person on screen, talking early | Retention | `research-hooks-outreach.md` 1b | Owner on camera |
| Text plus picture plus voice, same idea | Works muted | T1 | Write all three together |
| Hook-only refresh | Cheap, isolates cause | J, app playbook | New first 3s, same body |

### Doesn't work
| Item | Why | Evidence | Do this |
|---|---|---|---|
| Question first line (LinkedIn) | Fewer likes: 19 vs 29 median | S8 (1.18M posts) | Turn into a statement |
| Long first line | Lower engagement each band | S7 | Cut |
| Asking for engagement | Demoted | P9, P11 | Make it useful |
| Implying a personal trait | Ad rejected | P10 | Describe the service |
| Promise without payoff | Penalized | P11, P12 | Match hook and body |
| Judging by hook rate alone | Weak link to sales | S13 | Judge on cost and ROAS |
| Generic AI phrasing | Flagged, reach loss | P14 | Section 13 |

### Trending (dated June to December 2026)
| Item | Why it is happening | Evidence | How long [J] | Do this |
|---|---|---|---|---|
| AI-slop flagging on LinkedIn | Readers tired of generic posts | P14, 15 Sep 2026 | Years; likely spreads | Human detail in line 1 |
| Skip rate as the Reels hook number | Instagram reports it; in the API since Dec 2025 | P41, S16 | Until the next metric change | Track it per post |
| Stacked hook in about 1 second | Feed swipe speed | T1 | 1 to 2 years | Frame 1 carries the promise |
| Hook rates rose while return fell | More ads tuned to stop, not sell | S13, H1 2026 | Watch each half | Pair with ROAS |
| POV and "stop doing X" openers | Common in vendor pattern lists; reports disagree on which platform POV suits | T46, T47 (summary) | 6 to 12 months before fatigue | Use sparingly, only if true |
| Shorter claimed hook deadlines | Vendors quote about 1s for Reels and 2s for Shorts, but disagree | T47 (summary) | Ongoing debate | Do not design to a single number; make frame 1 clear |

TikTok: parked. If used later, the same anatomy applies; keep text clear of side buttons and test separately.

No dated report on new hook formats for October to December 2026 was found.

## 15. Micro-task tree

- Hook brief: pick platform and placement; set character cap; set awareness stage; pick trigger; pick type; list usable facts; name the payoff
- Write: 5 options; 5 triggers; key word first; under visible cut; digits; no question by default
- Visual: choose device; write frame-1 description; write on-screen text; check safe zone; thumbnail 2-second test
- Video: spoken line at 0.0s; picture change by 1s; payoff starts by 3s; brand in scene by 5s; captions; CTA end card
- Policy check: engagement bait; personal attributes; clickbait; unsupported numbers; fake urgency; trademark
- AI check: not-X-but-Y; triplets; fake reveal; dashes; rival-could-say-it test
- Payoff check: promise extracted; found in body; found early enough; landing page matches
- Store: line, trigger, type, format, platform, date; block repeats
- Measure: pull 3s views, ThruPlays, skip rate, saves, shares, clicks, leads, revenue
- Test: one variable; size estimate; minimum days; decide; log
- Refresh: detect fatigue; new hook on same body; retire losers
- Report: winners by business type, type and platform, in plain words to the owner

## 16. What the app does today

Paths are under `src/`. Read-only check on 2026-12-21.

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Triggers and rotation | DONE | lib/creative/hooks.ts, rotation.ts, recent.ts | Rotation counts use, not results |
| Hook writing and review | DONE | lib/creative/social-writer.ts, review.ts; lib/gbp-poster.ts | Hook type beyond trigger; awareness stage |
| Ad hook types | PARTIAL | lib/ad-strategy/playbook.ts (8 types), concepts.ts (hookVariants) | Not shared with organic writer |
| Business-type examples | PARTIAL | lib/creative/hooks.ts `businessKind` | Wrong matching (below) |
| Length and cut-offs | PARTIAL | lib/creative/checks.ts (5 words, 140 chars); playbook.ts LIMITS; email-campaigns/qa.ts (45/52/60) | Per-surface cap; key-word-first check |
| Weak and bait openers | PARTIAL | checks.ts CLICKBAIT, HYPE, FLUFF, WEAK_OPENER, YESNO | Engagement bait; "not X, it's Y"; dashes in social copy |
| Personal attributes | PARTIAL | concepts.ts PLATFORM_BANNED (one "you are fat/..." pattern, ads only) | "Do you have", "struggling with", health and money nouns |
| Video hook | PARTIAL | lib/creative/reel.ts, repurpose.ts, checks.ts scriptProblems | Frame-1 spec; payoff-by-second check; rendering |
| Visual hooks | PARTIAL | creative/hooks.ts VISUAL_LAYOUTS; playbook VISUAL_HOOKS | Contrast and safe-zone check on output |
| Payoff match | PARTIAL | review.ts scores payoff (AI judgment) | Code check that promised number or count appears |
| Fatigue | DONE (Meta ads) | lib/metaads/fatigue.ts, rules.ts | Organic fatigue; auto draft of new hook |
| Hook rate and hold rate | MISSING | lib/metaads/graph.ts INSIGHT_FIELDS has no video fields; playbook.ts lists thresholds only | Pull video plays; compute; compare |
| Reels skip rate | MISSING | lib/social/meta-stats.ts IG_METRICS | Add metric after permission |
| Hook bank and winners | MISSING | none (gap noted in coverage/03) | Table of lines with results |
| A/B testing with size estimate | MISSING | none found for hooks | Size calculator; decision log |

### Errors and drift found
1. `lib/creative/hooks.ts` `businessKind` (lines 105 to 112): "online store", "ecommerce shop", "Shopify brand" and "dog food brand" return `food_retail`, because "store", "shop" and "food" match first. "Lawn care" returns `b2b_software`, because "law" matches inside "lawn". "Auto repair shop", "nail bar" and "public adjuster" return `food_retail`. Confirmed by running the function.
2. `docs/creative-rules.md` line 67 says first line under 140 characters; line 105 and `hooks.ts` line 129 say under 120. The code enforces 140.
3. `lib/ad-strategy/playbook.ts` lines 27 to 30: list says "priority order" but newness (11.37) sits below price anchor (10.89).
4. `playbook.ts` line 135 `metaHeadline: 40` is above Meta's 27 recommendation for Facebook Feed image ads [P3].
5. `playbook.ts` curiosity examples ("Nobody tells you this", "Watch what happens when") clash with our bait and AI-tell rules. Confession example ("You've been putting this off") is risky for health or money offers.
6. `hooks.ts` line 138 and the share example ask for sends and saves. Fine on Instagram; do not reuse on Facebook text [P9, J].

## 17. Top 10 to build first

| # | Build | Customer impact | Where |
|---|---|---|---|
| 1 | Fix business-type matching with word boundaries, store checks before food | Every affected owner gets wrong examples today | lib/creative/hooks.ts |
| 2 | Bait and trait checks (engagement bait, "do you have", "struggling with") for posts and ads | Avoids demotion and rejected ads | lib/creative/checks.ts; ad-strategy/concepts.ts |
| 3 | Per-surface cap table and "first idea before the cut" check | Hooks stop being cut off | new lib/creative/surfaces.ts; checks.ts |
| 4 | Pull video plays and show hook rate and hold rate | Makes the playbook thresholds real | lib/metaads/graph.ts, rules.ts |
| 5 | Hook bank with results by trigger and type | Learns what sells for this owner | new lib/creative/hook-bank.ts; recent.ts |
| 6 | AI-tell check | Protects reach and trust | checks.ts |
| 7 | "New hook, same body" draft when fatigue flags | Cuts wasted spend | lib/metaads/fatigue.ts; creative/review.ts |
| 8 | Add type matrix and stage to the writer | More variety than 8 triggers | lib/creative/hooks.ts; social-writer.ts |
| 9 | Payoff check: promised numbers and counts appear in body | Fewer broken promises | checks.ts |
| 10 | Test size helper and decision log | Stops false winners | new lib/creative/hook-tests.ts |

## 18. Ready-to-use checklist

Pass all or do not ship.

| # | Check | Pass when | Code? |
|---|---|---|---|
| 1 | One idea | Picture, text and voice say the same thing | No |
| 2 | Key word early | Noun or number in words 1 to 3 | Partly |
| 3 | Before the cut | Full thought fits the surface cap (section 3) | Yes |
| 4 | Image headline | 4 to 5 words | Yes |
| 5 | Video spoken hook | 12 words or fewer, starts at 0.0s, no greeting | Yes |
| 6 | Frame 1 | Clear when paused, text inside safe zone | Partly |
| 7 | Facts | Every number, date and price is in the owner's facts | Yes |
| 8 | No bait | No ask for like, share, comment or tag | Yes |
| 9 | No trait claim | No "you have / are you / your + condition or money state" | Yes |
| 10 | No clickbait or hype | Passes word lists | Yes |
| 11 | No AI tell | No "not X, it's Y", triplet slogan, dash pivot, fake reveal | Partly |
| 12 | No question opener | Unless it is a real searched question answered next | Partly |
| 13 | Stands alone | A stranger gets it in 2 seconds | No |
| 14 | Payoff | Delivered by the time in section 2.3 | Partly |
| 15 | Fresh | Trigger and type pair not used in 14 days | Yes |
| 16 | CTA (ads and video) | One, spoken and on screen for video | Yes |
| 17 | Landing match | Same offer and words as the hook | Partly |

## 19. Could not verify

- Any official feed cut-off for Facebook, Instagram, LinkedIn or YouTube.
- Any official Meta hook rate or hold rate benchmark, or a frequency limit.
- Studies on which hook phrases readers spot as AI.
- A dated October to December 2026 report on new hook styles.
- Recent eye-tracking or platform data on motion and contrast in the first second.
- Full text of the headline experiments (sites redirected or needed cookies); we relied on summaries.
- "See more" click-rate data by hook type.
- Meta safe-zone help article numbers (page did not load them; the Ads Guide did).
- CNN's LinkedIn article (blocked); LinkedIn's own page was used.

## 20. Sources

All read 2026-12-21. "Summary" = seen through search results only.

1. Viral video hooks for Shorts, vidIQ, undated, https://vidiq.com/blog/post/viral-video-hooks-youtube-shorts/
2. First 2 words, Nielsen Norman Group, older research, summary, https://www.nngroup.com/articles/first-2-words-a-signal-for-scanning/
3. Ads Guide, Facebook Feed image, Meta, current, https://www.facebook.com/business/ads-guide/update/image/facebook-feed/traffic
4. Ads Guide, Instagram Reels image, Meta, current, https://www.facebook.com/business/ads-guide/update/image/instagram-reels
5. Instagram character limits, Sendible and PostTruncate, summary, https://www.sendible.com/insights/instagram-character-limit and https://posttruncate.com/en/blog/instagram-reels-caption-character-limit-cutoff-explained/
6. LinkedIn character limit (372,126 posts), AuthoredUp, https://authoredup.com/blog/linkedin-character-limit (via `research-hooks-outreach.md`)
7. LinkedIn hook examples (309,614 posts), AuthoredUp, data Dec 2025 to May 2026, https://authoredup.com/blog/linkedin-hook-examples
8. LinkedIn hooks (1,179,958 posts), MagicPost, updated 5 Jun 2026, https://magicpost.in/blog/linkedin-hooks
9. Engagement bait, Meta Transparency Center, current, https://transparency.meta.com/features/approach-to-ranking/content-distribution-guidelines/engagement-bait/
10. Privacy violations and personal attributes, Meta, current, https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
11. How LinkedIn is improving the feed, 12 Mar 2026, https://news.linkedin.com/2026/ImprovingTheFeed
12. Enforcement against egregious clickbait, Google India, Dec 2024, summary, https://blog.google/intl/en-in/products/platforms/strengthening-enforcement-against-egregious-clickbait-on-youtube/
13. H1 2026 video ad benchmarks, Billo, https://billo.app/blog/h1-2026-video-ad-benchmarks/
14. How LinkedIn is continuing to tackle AI slop, 15 Sep 2026, https://news.linkedin.com/2026/how-linkedin-is-tackling-ai-slop
15. Negativity drives online news consumption, Robertson et al., Nature Human Behaviour 2023, summary, https://www.nature.com/articles/s41562-023-01538-4
16. Instagram Reels statistics (9.77M Reels), Socialinsider, Jun 2026, updated 3 Dec 2026, https://www.socialinsider.io/blog/instagram-reels-statistics/
17. A/B test titles and thumbnails, YouTube Help, https://support.google.com/youtube/answer/16391400
18. LinkedIn character limits, Eden, summary, https://eden.so/blog/linkedin-character-limits/
19. Single image ad specs, LinkedIn Help, summary, https://www.linkedin.com/help/lms/answer/a426534
20. Facebook post limits, assorted tool blogs, summary, https://adaptlypost.com/blog/facebook-post-character-limit
21. YouTube title limits, assorted tool blogs, summary, https://adaptlypost.com/blog/youtube-title-character-limit
22. Title links, Google Search Central, https://developers.google.com/search/docs/appearance/title-link
23. About responsive search ads, Google Ads Help, https://support.google.com/google-ads/answer/7684791
24. Subject length, Twilio, ActiveCampaign (2026), Prospeo, summary, https://twilio.com/en-us/blog/ideal-email-subject-length ; https://www.activecampaign.com/glossary/subject-line-length ; https://prospeo.io/s/subject-line-length
25. Subject line length (6M lines), BuzzStream, summary, https://www.buzzstream.com/blog/email-subject-line-length/
26. Title tag length (81,000 titles), Zyppy, 2022, summary, https://zyppy.com/title-tags/meta-title-tag-length/
27. Runneth 2026 ad hook rates, as recorded in `lib/ad-strategy/playbook.ts` (not re-read)
28. Ecommerce subject lines (8,750 campaigns), Everboost, summary, https://everboost.co.uk/insights/email-subject-lines-ecommerce/
29. Cold email statistics (10M+), Snov.io, summary, https://snov.io/blog/cold-email-statistics/
30. LinkedIn algorithm study data (116,000 posts), FlyPost, summary, https://www.flypost.io/learn/linkedin-algorithm-study-data
31. How to write LinkedIn hooks (3,417 hooks), consultant study, summary, https://melaniegoodmanlinkedinconsultant.substack.com/p/how-to-write-linkedin-hooks
32. When curiosity gaps backfire, Aubin Le Quéré and Matias, Scientific Reports 2025, summary, https://pmc.ncbi.nlm.nih.gov/articles/PMC11704130/
33. Exclamation marks in ads, Google Ads Community, summary, https://support.google.com/google-ads/thread/1469055/how-many-exclamation-marks-can-i-use-in-an-ad
34. Capitalization policy, Google Advertising Policies, summary, https://support.google.com/adspolicy/answer/14848295
35. Gaze cuing in banner ads, 2017, summary, https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5454066/
36. Visual attention to food content on social media, 2025, summary, https://www.mdpi.com/1995-8692/18/6/69
37. Reducing clickbait headlines, Meta, May 2017, summary, https://about.fb.com/news/2017/05/news-feed-fyi-new-updates-to-reduce-clickbait-headlines/
38. Facebook spam problem, Engadget, 2025, summary, https://www.engadget.com/social-media/meta-finally-acknowledges-that-facebook-has-a-major-spam-problem-175304372.html
39. Performance recommendations (CREATIVE_FATIGUE), Meta developers, summary, https://developers.facebook.com/documentation/ads-commerce/marketing-api/overview/performance-recommendations
40. Ad fatigue, Flighted and Unreal Mango, summary, https://www.flighted.co/blog/how-to-identify-and-fix-meta-ad-fatigue ; https://unrealmango.com/blog/ad-fatigue/
41. Instagram API updates (Reels skip rate), Meta developers, 3 Dec 2025, summary, https://developers.facebook.com/blog/post/2025/12/03/instragram-api-updates/
42. Hook rate benchmarks, Biddyco, 2026, summary, https://www.biddyco.com/blog-posts/hook-rate-benchmarks-meta
43. Meta funnel benchmarks, MHI, 2026, summary, https://mhigrowthengine.com/blog/meta-ads-funnel-benchmarks-2026/
44. A/B test best practices, confidence and power, Meta Business Help, summary, https://en-gb.facebook.com/business/help/290009911394576 ; https://www.facebook.com/business/help/239549606692303 ; https://www.facebook.com/business/help/539248850228923
45. Signs of AI writing, Wikipedia, https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
46. Hook pattern library (500 videos, Jan to Sep 2026), FluxNote, summary, https://fluxnote.io/blog/short-form-hook-library-500-viral-videos
47. Short-form video trends 2026, Revid and other vendor blogs, summary, https://www.revid.ai/blog/short-form-video-trends
