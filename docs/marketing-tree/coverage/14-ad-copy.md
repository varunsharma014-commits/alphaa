# Guide 14: Ad copy
Researched 2026-12-21. Inside: the ad body on each platform, frameworks, worked ads, offers, proof law, CTAs, policy, AI text, testing, US and Canada rules. Skipped: headlines (see `coverage/13-ad-headlines.md`), hooks (see `coverage/09-*`), ad visuals (see `coverage/12-*`), campaign setup (see `coverage/05-paid-ads.md`), general copywriting (see `coverage/03-*` section 2).

Labels: **[P]** platform or regulator says so. **[S]** study with a named sample (vendor studies show correlation, not cause). **[T]** practitioner or vendor claim. **[J]** our judgment. Numbers point to Sources. This is not legal advice.

## 1. The short version

- Meta recommends 50 to 150 characters of primary text for Facebook Feed image ads. Put the point and the offer in the first line. **[P4][J]**
- Ad length alone is not proven to matter. One look at 511 live Meta ads found almost no link between length and how long ads ran. **[T20]** Test short against long with your own money. **[J]**
- Google: 4 descriptions of 90. In a 2026 study, 61 to 70 characters did better than 81 to 90. Do not fill space. **[S43]**
- LinkedIn: 150 characters of intro before the cut. **[P8]** ChatGPT: description up to 100, 32 to 48 recommended. **[P16]**
- One ad, one buyer, one problem, one offer, one action. **[J]**
- Never tell or ask readers about their health, money, age, race, religion or similar on Meta. Write about the service or about "people who". **[P6]**
- Fake or AI-written reviews and testimonials are illegal in the US under a rule in force since October 21, 2024. **[P25]**
- The advertised price must include mandatory fees in Canada and in California (government taxes aside). **[P29][P30]**
- Quebec commercial ads must be in French; another language is allowed only if French is markedly predominant. **[P32][P33]**
- Let platform AI rewrite text only after you have chosen to. Several tools are on by default. **[P14][P17][T7]**
- Learn More is a safe default button. No rigorous current study proves a best button. **[T22][T23]**
- Change the angle between variants, not the adjectives. **[T40][J]**

## 2. Anatomy by platform

### 2.1 Limits and what shows

| Platform / slot | Limit or advice | What shows first | Source |
|---|---|---|---|
| Meta primary text (FB Feed image) | 50 to 150 characters recommended | first lines, then "See more" (about 125 is a practitioner figure) | [P4][T5] |
| Meta link description | no Feed limit on the guide page; often hidden on phones | often nothing | [P4][T5] |
| Google RSA description | 2 to 4, 90 each | description 1; description 2 may show | [P1] |
| Demand Gen description | 1 to 5, 90 | varies | [P2] |
| PMax description | 2 to 5, 90 | varies | [P3] |
| LinkedIn intro | 150 before cut, 3,000 max, up to 10 emojis; legal wording goes here | first 150 | [P8] |
| LinkedIn description | 100 before cut, 300 max, only in some placements | often not shown | [P8] |
| LinkedIn document ad intro | 150 | first 150 | [P11] |
| LinkedIn message ad | subject 60, body 1,500, up to 3 links, link text 70, button 20, terms 20,000 | subject, then body | [P9] |
| LinkedIn conversation ad | subject 60, button 25, up to 5 buttons; body figures conflict (8,000 or 500) | subject | [P10][T] |
| LinkedIn click-to-message intro | 600 | first lines | [P42] |
| LinkedIn lead form | offer headline 60, details 160; up to 12 fields, up to 3 custom questions, 5 consent boxes | form top | [P12][P13] |
| ChatGPT ad | description 100 (32 to 48 recommended) | all of it | [P16] |

YouTube video ads carry their words mainly in the video; script structure belongs to Guide 09 and Guide 12 (`coverage/12-ad-creatives.md`). Headline and description limits are in Guide 13.

### 2.2 Meta primary text: short, medium, long

| Length | Characters | Use when | Risk |
|---|---|---|---|
| Short | under 125 | known product, clear offer, retargeting, restaurant or store | too thin for a costly decision |
| Medium | 125 to 400 | local service, clinic, first contact with a new offer | second half unread |
| Long | 400 to 1,500 | high price, trust problem, B2B, story from the owner | slow start loses the reader |

The bands are **[J]**. Evidence is weak and mixed:

| Finding | Sample | Caution | Source |
|---|---|---|---|
| Length had almost no link with how long ads ran | 511 live ads | survival is not profit | [T20] |
| 68% of long-running ads went past 125 characters; median 198.5 | 262 ads | only survivors, vendor | [T21] |

The app's limit is under 125 (`lib/ad-strategy/playbook.ts`), and launch cuts at 300 (`lib/metaads/rules.ts`). Keep 125 as the default. Add a medium or long variant for clinics, B2B and costly services, and let results decide. **[J]** Whatever the length, the first 125 characters must work alone.

### 2.3 Line by line

**Meta, medium length**

| Line | Job | Size |
|---|---|---|
| 1 | Who or what, plus outcome or offer | under 125 characters |
| 2 | How it works or what is included | one sentence |
| 3 | Proof with a real number | one sentence |
| 4 | Remove the main worry | one sentence |
| 5 | Action and what happens next | one sentence, with the button name |

**Google description set**

| # | Job | Must hold |
|---|---|---|
| D1 | What and where | service, city, outcome |
| D2 | Proof | license, years or count |
| D3 | Objection | price, speed or contract |
| D4 | Offer and action | real offer, verb |

Each must work alone, because Google mixes them. **[P1]** Put a required legal line in D1 if you pin it; D2 may not show. **[P1]**

**LinkedIn intro**

| Line | Job |
|---|---|
| 1 | Name the role or industry and the outcome |
| 2 | One specific problem with a number |
| 3 | What they get |
| 4 | Action |

**LinkedIn lead form**

| Part | Rule |
|---|---|
| Offer headline (60) | name the thing they receive |
| Details (160) | what is in it, how long it takes |
| Fields | 3 to 5, email required (the app's `leadFormCheck`) |
| Privacy link and consent | plain words, unticked boxes |
| Thank-you | say what happens and when |

**Message and conversation ads**

| Line | Job |
|---|---|
| Subject (60) | the offer in plain words |
| 1 | why you are writing to this role |
| 2 to 3 | what they get, one proof |
| Button (20 to 25) | the action, for example "Get the checklist" |

Keep message bodies under about 500 characters. **[J]** Check that LinkedIn offers message ads to your targeted region before planning on them; we did not research that.

**Demand Gen and YouTube**: the description supports the video or image. Write one benefit, one proof, one action within 90. **[J]**

**ChatGPT**: one plain sentence that states what the thing is and who it is for. OpenAI asks for specific, plain language and warns against catchy lines. **[P16]**

## 3. Copy frameworks

All skeletons are **[J]**. Replace every [ ] before use. The app's checks reject leftover brackets on Google.

| Framework | Order | Use when | Fails when |
|---|---|---|---|
| AIDA | attention, interest, desire, action | new product, visual offer | too long for a one-line ad; "attention" turns into clickbait |
| PAS | problem, agitate, solve | urgent or painful problem | agitation scares people or names a personal condition |
| BAB | before, after, bridge | clear change (tidy, fixed, faster) | implies body before/after, which platforms reject |
| FAB | feature, advantage, benefit | store and software | reads like a spec sheet |
| 4Ps | promise, picture, proof, push | costly service with real proof | you have no proof |
| StoryBrand | customer is hero, you are guide, plan, action | landing page and long primary text | short ads cannot hold it |
| JTBD | "When [situation], [job], so [result]" | software and services bought at a moment of need | you have not asked customers why they buy |
| Objection, answer, proof | worry, answer, evidence | retargeting, price doubts | cold audiences who have no objection yet |

### Filled skeletons

**AIDA (store)**
> New: [product] in [material]. [One concrete use]. Picture [small real moment]. [Real offer]. Shop [product].

**PAS (local service)**
> Water under the sink? It spreads into the cabinet fast. [Brand] finds the leak, shows you the price, then fixes it. Book online.

"Water under the sink?" is about a thing, not the person, so it avoids the personal attribute problem. **[J]**

**BAB (cleaning)**
> Before: weekends lost to scrubbing. After: a clean home waiting. [Brand] sends the same team every [week]. Get your price.

**FAB (software)**
> [Feature]: texts customers when the crew is on the way. So fewer people miss the visit. Your day stays full. Start a trial.

**4Ps (renovation)**
> A kitchen quoted line by line. See the layout in 3D before any demolition. [number] kitchens finished since [year]. Book a design visit.

**StoryBrand (B2B, long)**
> Your crews are good. The schedule is the problem. We have watched [role] lose hours to it. Three steps: import your jobs, drag them onto the week, send the texts. Book a 15-minute demo.

**JTBD (clinic)**
> When a sore shoulder stops your swim, you want a plan, not guesses. First visit: assessment, plan, first treatment. Book [clinic].

**Objection, answer, proof (retargeting)**
> "Is it really [price]?" Yes, for [scope]. Extra work is quoted first. [rating] stars from [number] reviews on Google. Book.

A framework is a draft tool. It does not make weak facts strong. **[J]**

## 4. Awareness stage and temperature

### 4.1 Awareness

| Stage | Reader knows | Lead with | Offer | Button |
|---|---|---|---|---|
| Unaware | nothing | a situation they recognize | guide, short video | Learn More |
| Problem aware | the problem | the problem and a fix | free check, checklist | Learn More |
| Solution aware | the type of fix | why your method | comparison, demo | Learn More, Book |
| Product aware | you | proof and difference | trial, quote | Book, Get Quote |
| Most aware | wants it | offer and deadline if real | price, bonus | Shop, Book |

Google search is mostly solution aware and later. Meta is mostly earlier. **[J]** The app does not detect stage today (`coverage/03` section 2).

### 4.2 Temperature

| Audience | Who | Say | Do not say | Proof |
|---|---|---|---|---|
| Cold | never heard of you | outcome, plain offer | "Come back" | one strong fact |
| Warm | visited, watched | answer the main doubt | "We saw you" or anything that reveals tracking | reviews with source |
| Hot | cart, form started | offer, what happens next | fake scarcity | guarantee terms |
| Customer | bought | next product, referral, upkeep | acquisition offer they missed | service record |

Meta's personal attribute rule also covers implying knowledge of a person's finances or other private traits. **[P6]** Keep retargeting copy general. **[J]**

## 5. Worked ads by business type

Each has two ads. Placeholders: [city], [brand], [price], [number], [year], [rating]. Recount after filling. **[J]**

### 5.1 Local service (plumbing, cleaning, roofing)

**A. Meta, cold, short**
- Primary: "Clogged drain in [city]? Clear price before we start. Book online in a minute."
- Headline: "Drain cleaning from [price]"
- Image words: "Drain cleared, price first"
- Button: Book Now or Learn More

**B. Meta, warm, medium**
> Still thinking about that roof quote?
> We photograph the damage, explain it in plain words and price each line.
> [number] roofs done in [city] since [year]. Licensed and insured.
> No deposit until you approve the plan.
> Book a free inspection and pick your time online.

Headline: "See the damage first". Button: Book Now.
"No deposit until you approve" must be true.

**Google descriptions**
- D1 "Plumbers in [city]. We show you the price first, then fix it."
- D2 "Licensed and insured. [number] jobs since [year]."
- D3 "No surprise fees. You approve every charge."
- D4 "[Offer] for new customers. Book online today."

### 5.2 Clinic (dental, physio, med spa)

**A. Meta, cold, medium**
> Physiotherapy in [city] with one physiotherapist from first visit to last.
> Your first visit covers an assessment, a written plan and first treatment.
> Evening times available.
> Book online and choose your physiotherapist.

Headline: "One physio, every visit". Button: Book Now.

**B. Meta, warm, objection**
> Do you need a referral? Usually not in [province or state], but check your insurer.
> We send receipts your plan can use.
> First assessment [price].

Headline: "First visit: what to expect". Button: Learn More.

**Google descriptions**
- D1 "Physiotherapy in [city]. Assessment and plan on your first visit."
- D2 "Registered physiotherapists. Evening and Saturday times."
- D3 "Direct billing for many insurers. Ask us about yours."
- D4 "Book your first visit online."

Clinic cautions **[J]**: no cure or result promises; no before/after body images or wording; patient testimonials are restricted by many professional colleges and boards, so check yours first; med spa and weight products carry extra platform rules.

### 5.3 Restaurant or shop

**A. Meta, local cold, short**
- Primary: "Fresh pasta made daily on [street]. Lunch sets from [price], weekdays 11 to 2."
- Headline: "Lunch sets from [price]"
- Button: Get Directions or Learn More

**B. Meta, warm, event**
> Our [season] menu starts [date].
> [Dish], [dish] and a dessert made in house.
> Tables for up to [number].
> Reserve online.

Headline: "[Season] menu, [date]". Button: Book Now.

**Google descriptions**
- D1 "Italian restaurant on [street] in [city]. Pasta made daily."
- D2 "Lunch, dinner and takeout. Gluten-free options."
- D3 "Private room for groups of up to [number]."
- D4 "Reserve a table online."

### 5.4 Online store

**A. Meta, cold, short**
- Primary: "Linen sheets that get softer with each wash. Fits mattresses up to [number] inches. Free returns for [number] nights."
- Headline: "Washed linen from [price]"
- Image words: "Cool sleep, softer washes"
- Button: Shop Now

**B. Meta, hot (cart), objection**
> Not sure about color?
> Order the set, sleep on it, send it back within [number] nights if it is wrong.
> Return shipping is free. Terms on our site.

Headline: "Try it at home". Button: Shop Now.
"Return shipping is free" must match the policy.

**Google descriptions**
- D1 "Washed linen sheet sets in [number] colors. Shipped from [country]."
- D2 "OEKO-TEX certified linen. See the certificate on our site."
- D3 "Free shipping over [price]. [number]-night returns."
- D4 "Shop queen and king sets today."

### 5.5 B2B or software

**A. LinkedIn single image, cold**
> Plumbing and HVAC owners: stop rebuilding the week by hand.
> [Brand] puts jobs, crews and customer texts on one screen.
> Used by [number] crews.
> See a 15-minute demo.

Headline: "Plan the week in minutes". Button: Request Demo.
Say "in minutes" only if users do. **[J]**

**B. LinkedIn lead form (document offer)**
- Intro: "Office managers: a one-page checklist for filling gaps in the weekly schedule."
- Offer headline: "Schedule gap checklist"
- Details: "One page. [number] checks used by trade offices. Takes 5 minutes."
- Fields: first name, work email, company, team size
- Thank-you: "Your checklist is on its way to your email."

**Google descriptions**
- D1 "Job scheduling software for trades. Jobs and crews on one screen."
- D2 "Used by [number] crews. Syncs with [tool]."
- D3 "No long contract. Cancel monthly."
- D4 "Start a free trial or book a 15-minute demo."

## 6. Offers

### 6.1 Types, strongest first for a cold audience

This ranking is **[J]**. It is not from a study. Test it.

| Rank | Offer | Example | Watch |
|---|---|---|---|
| 1 | Free useful thing with low effort | "Free roof photo report" | must be real and free |
| 2 | Fixed price entry | "Drain clearing [price]" | include mandatory fees |
| 3 | Risk reversal | "Redo it free if it leaks within [number] days" | publish terms |
| 4 | Free trial | "[number]-day trial, no card" | say what happens after |
| 5 | Amount off | "[price] off first visit" | real regular price |
| 6 | Bonus | "Free [item] with [service]" | state conditions |
| 7 | Consultation | "Free 15-minute call" | many read it as a sales call |
| 8 | Newsletter | "Join our list" | weak for paid ads |

### 6.2 Wording

| Topic | Do | Do not |
|---|---|---|
| Guarantee | "If it leaks within 30 days, we fix it free. Terms online." | "100% guaranteed results" |
| Guarantee on Google | state the specific term; the app blocks the word "guarantee" | promise an outcome you do not control |
| Price | "From [price]" and show that price on the page | "From" a price almost nobody pays |
| Discount | "[number]% off until [date]" | a "was" price you never charged |
| Free | say what is free and any condition in the same line | "free" with a hidden required purchase |
| Urgency | "Book by Friday for [month] install" when true | "Only 2 left" when untrue; restarting timers |

Canada: an "ordinary price" claim must pass a volume test (more than half of sales at that price within about a year) or a time test. **[P31]** A US rule of thumb is the same spirit: the regular price must be real. **[J]**

### 6.3 Honest urgency sources

Real season (frost, tax date), real capacity ("[number] install slots in June"), real end date, real price change date. Nothing else. **[J]**

## 7. Proof and what you must be able to back up

### 7.1 Proof types

| Proof | Wording | Keep on file |
|---|---|---|
| Count | "[number] jobs since [year]" | job records |
| Rating | "[rating] stars from [number] Google reviews, [month year]" | screenshot with date |
| Quote | exact words, first name, permission | signed consent |
| License | "Licensed [trade], #[number]" | license |
| Certification | name the standard | certificate |
| Time | "Most visits booked within [number] days" | booking data |
| Comparison | against a named fact you can show | dated source |

No proof yet? Say what you do, not how good you are. **[J]**

### 7.2 United States (FTC)

| Rule | What it means for an ad | Source |
|---|---|---|
| Fake reviews rule, 16 CFR 465, from Oct 21, 2024 | no fake or AI-generated fake reviews or testimonials; no buying reviews tied to sentiment; insiders must disclose; no suppressing or faking social proof | [P25] |
| Reviews used in ads | count as testimonials; liability if you knew or should have known they were false | [P25] |
| Incentives | allowed only if not conditioned on a positive or negative view | [P25] |
| Penalty | up to $53,088 per violation as stated in December 2025; no 2026 figure confirmed | [P26] |
| Endorsements | must reflect real experience; if results are not typical and you lack proof, disclose what is typical | [P27] |
| Paid, free or family links | disclose clearly, early, next to the endorsement; "#partner" alone or a platform tag alone may not be enough | [P27] |

The FTC has sent warning letters to businesses over the review rule. **[P26]**

### 7.3 Canada (Competition Act)

| Topic | What it means | Source |
|---|---|---|
| Drip pricing | mandatory non-government fees must be in the shown price | [P30] |
| Enforcement | cases against DoorDash (June 2025) and Canada's Wonderland (May 2025) were pending; Cineplex lost at the Federal Court of Appeal in January 2026 | [P30] |
| Ordinary selling price | volume or time test | [P31] |
| Testimonials | usually not enough proof of a performance claim; must be authentic | Bureau guidance, search summary |
| Green claims | guidance finalized June 2025; the law was amended again, reported in force March 2026, and guidance is being updated | search summary, not confirmed |

Green claims rule **[J]**: avoid "eco-friendly", "green" and "carbon neutral" unless you can show what was tested and how.

### 7.4 Fees and price shown

| Place | Rule | Source |
|---|---|---|
| US federal fees rule | total price required only for live-event tickets and short-term lodging, from May 12, 2025 | [P28] |
| California (SB 478) | advertised price includes all mandatory charges except government taxes and fees and reasonable shipping for goods; handling must be included; from July 2024 | [P29] |
| Canada | see drip pricing above | [P30] |

Other states have their own fee laws that we did not research. Safe habit: show the full price. **[J]**

## 8. Calls to action

### 8.1 Buttons

| Goal | Button | Phrase in copy |
|---|---|---|
| Booking | Book Now | "Pick a time online" |
| Quote | Get Quote | "Get your price in [number] minutes" (only if true) |
| Lead | Sign Up, Download | "Get the checklist" |
| Store | Shop Now | "Shop [product]" |
| Info | Learn More | "See how it works" |
| Call | Call Now or call asset | "Call today" |
| Message | Send Message | "Send us a photo" |
| Demo | Request Demo | "See a 15-minute demo" |

Button names vary by platform and objective; we did not verify a current official list. **[J]** Google sets the CTA on Demand Gen automatically. **[P2]** ChatGPT multi-image ads allow only "Learn more". **[P16]**

### 8.2 Evidence on buttons

| Finding | Sample | What it really shows | Source |
|---|---|---|---|
| Learn More and Shop Now were 56.5% of buttons; Sign Up about 4% | about 14 million Meta buttons | popularity, not results | [T22] |
| 30-day survival: Learn More 16.7%, Sign Up 13.2%, Shop Now 1.1% | 13,933 ads | longevity, mixed with other causes | [T23] |

So: pick the button that matches what the landing page asks for. Do not expect a button change to save a weak offer. **[J]**

The app sends only Sign Up (leads) or Learn More (`lib/metaads/graph.ts`). Stores and booking businesses should get Shop Now and Book Now. **[J]**

### 8.3 CTA phrase rules

- Verb first, then the thing: "Book your inspection".
- Say the effort: "2-minute form", if true.
- One action per ad.
- No "click here" or "act now"; the app blocks both on Google.

## 9. Personal attributes (Meta)

Meta bans asserting or implying a personal attribute such as health, finances, age, race, religion or name. "You" is fine when not tied to such a trait. **[P6]**

| Meta's examples: allowed | Meta's examples: not allowed |
|---|---|
| "Depression counseling" | "Depression getting you down? Get help now." |
| "Meet seniors"; "A service for teens" | "Are you 18 years old?" |
| "Have a driver's license?" | "Do you have diabetes?" |
| "Date Christian singles!" | "Meet other Buddhists" |
| generic "with your name" | "Are you bankrupt?" style questions |

Rewrites **[J]**:

| Rejected shape | Safer rewrite |
|---|---|
| "Struggling with back pain?" | "Back pain physiotherapy in [city]" |
| "Are you in debt?" | "Debt advice from a licensed [role]" |
| "Over 50 and losing hearing?" | "Hearing tests and hearing aids in [city]" |
| "Your diabetes needs care" | "Diabetes foot care clinic" |
| "Anxious? We can help." | "Counseling for anxiety, online and in person" |
| "Unemployed? Apply now" | "Now hiring: [role] in [city]" |

Code gap: `lib/ad-strategy/concepts.ts` line 54 only catches "you are" or "are you" with a short word list. It misses "do you have", "struggling with" and name-the-condition questions.

Google also restricts targeting and copy in sensitive areas; see section 10.

## 10. Special categories

| Category | Google | Meta | ChatGPT | What the copy needs |
|---|---|---|---|---|
| Credit and loans | US and Canada consumer finance: no age, gender, marital, parental or ZIP targeting; US personal loans at 36% APR or more banned [P36] | special ad category (the app sets FINANCIAL_PRODUCTS_SERVICES) | approval only, mostly US; credit repair and debt settlement banned [P18] | rate, terms, lender, no "approval guaranteed" |
| Housing | same targeting limits [P36] | special ad category | individual listings banned [P18] | equal-opportunity wording, no preference for a group |
| Employment | same targeting limits [P36] | special ad category | individual job listings banned [P18] | role, pay where law requires, no age or gender words |
| Health | restrictions on claims and targeting | personal attribute rule [P6] | approval only, mostly US; no unproven health claims [P18] | licensed provider, no cure claims |
| Legal | state bar and law society rules | normal review | licensed US only [P18] | no outcome promises, required disclaimers |
| Financial and securities | verification and local licensing | special ad category where it applies | approval only [P18] | required risk and disclaimer text; no returns promised |

Rows marked without a source are **[J]**. Google pages on personalized ads also say the ad text and landing page are reviewed. **[P36]** LinkedIn's category rules were not researched. Securities offers need a lawyer before any ad. **[J]**

Disclaimers: `lib/guardrails.ts` adds them when they fit (300 characters on Meta, 600 on LinkedIn) and flags the ad when they do not. A required disclaimer that does not fit means the ad must not run. **[J]**

## 11. Style

| Item | Rule | Basis |
|---|---|---|
| Reading level | grade 5 to 7 | landing pages at that level converted at 11.1%, 56% above grade 8 to 9; financial services was an exception (41,000 pages, 2024) [S19]. Ads not tested |
| Sentence length | about 8 to 15 words | [J] |
| Word choice | short words | difficult words linked to lower conversion, -24.3% correlation [S19] |
| Person | "you" for the reader, "we" for the business | [J], within section 9 |
| Emoji | none in Google (policy); none by default elsewhere | [P39][J] |
| Line breaks | one idea per line on Meta and LinkedIn | [J] |
| Links | the button carries the link; do not paste raw URLs | [J] |
| Hashtags | none in ads | app rule |
| Capitals | sentence case; no ALL CAPS | [P37] |
| Exclamation | none | [P38][J] |

The app scores reading level for content but does not gate ads on it.

## 12. AI-written copy: tells and fixes

People notice. In a small US study (505 Gen Z and Millennial consumers, late 2025 to early 2026), 39% of Gen Z and 20% of Millennials felt negative about AI ads, while 82% of ad executives thought young consumers were positive. Most wanted disclosure for fully AI ads or AI imagery. **[S24]** It measured AI ads broadly, not copy alone.

| Tell | Example shape | Fix |
|---|---|---|
| Hype verbs | "Unlock", "elevate", "supercharge" | name the actual action |
| Empty openers | "In today's fast-paced world" | start with the service |
| "Are you tired of" | question stacked on question | state the problem or the fix |
| Three adjectives | "fast, reliable, seamless" | one fact with a number |
| "It's not X, it's Y" | contrast formula | say Y |
| Tidy triple fragments | "No stress. No mess. No fuss." | one plain sentence |
| Vague proof | "trusted by many" | real number or delete |
| Perfect symmetry across variants | same skeleton, new nouns | change the angle |
| Long dashes and emoji bullets | | periods |
| Words nobody says aloud | "embark", "tapestry" | read it aloud |

Edit pass **[J]**: (1) underline every claim and find its fact, (2) delete every word that would fit any business, (3) add one detail only this business has, (4) read aloud, (5) run the checks. The lists in `lib/creative/checks.ts` catch many of these.

## 13. Platform AI text features

| Feature | Default | What it changes | Our setting | Source |
|---|---|---|---|---|
| Google AI Max text customization | on when AI Max is on | writes headlines and descriptions from your site | off until there is a weekly review and term exclusions | [P14] |
| Google final URL expansion | on inside AI Max | changes landing page; ignores pins | off for regulated or single-offer ads | [P14] |
| Google automatically created assets upgrade | upgrade from September 2026 | moves into AI Max | check the account | [P15] |
| Meta Advantage+ text improvements | reported on by default | moves and combines primary text, headline, description | off for regulated; else review | [T7] |
| Meta text generation | opt in (reported) | up to 5 variations | use as drafts only | [T7] |
| ChatGPT creative enhancements | on by default since Oct 30, 2026 | new titles and descriptions, translation, URL changes | off when wording is approved | [P17] |

The app sets no Meta creative feature options in `lib/metaads`, so Meta's defaults apply. An owner who approved exact words may see different ones. Fix this before the other items in section 21. **[J]**

Translation by a platform is not safe for Quebec French without a human reader. **[J]**

## 14. Variants

| Platform | How many | Vary | Keep fixed | Source |
|---|---|---|---|---|
| Google RSA | 4 descriptions per ad; 2 ads per ad group when traffic allows | one angle per description | offer, page | [P1] |
| Meta | 3 to 4 concepts per ad set | angle, first line, image | audience, offer | app playbook, [T40] |
| LinkedIn | 2 to 3 | role named, proof | offer | [J] |
| ChatGPT | several with different angles | angle | page | [P16] |

Per audience **[J]**:

| Audience | Vary | Example |
|---|---|---|
| By role | the problem | owner: cash; dispatcher: gaps |
| By temperature | the proof | cold: count; warm: review |
| By area | city and landmark | real areas served only |
| By offer | entry price or free check | one per ad |

Practitioners say that under Meta's current delivery system, ads differing only in wording behave like one ad. Meta has not confirmed this. **[T40][T41]** Either way, different angles teach you more.

## 15. Message match

| Ad says | Page must |
|---|---|
| the offer | show the same offer and price on the first screen |
| the service | use the same words in the H1 |
| the proof | show it with its source |
| the action | have that button above the fold |
| the area | name it |

OpenAI and Google both require the ad to match the page or review the page. **[P18][P36]** The scoring rule is in Guide 13 section 12. `landingMatch` in `lib/ad-strategy/concepts.ts` also flags forms with more than 6 fields and more than 6 navigation links.

## 16. Testing and metrics

| Metric | Use | Note |
|---|---|---|
| ROAS or profit per sale | the decision metric (owner's number one) | needs value tracking |
| Cost per lead or booking | when there is no sale value | check lead quality |
| Conversion rate | page and offer fit | not an ad-only number |
| Link CTR | early signal | app marks 0.6% low and 1.0% good on Meta |
| Hook or hold rate | video | Guide 09 |

Plan **[J]**:

| Week | Test | Decide on |
|---|---|---|
| 1 to 2 | 3 angles (price, proof, speed) | dead ads: 1,500 impressions or $60 on Meta, $250 on LinkedIn (app thresholds) |
| 3 to 4 | best angle: short against medium text | cost per lead |
| 5 to 6 | offer test | cost per sale |
| 7+ | proof type or first line | ROAS |

Sample sizes and how to read small budgets are in Guide 13 section 13. Do not call a winner from a handful of conversions.

## 17. US and Canada

| Item | US | Canada (outside Quebec) | Quebec |
|---|---|---|---|
| Spelling | color, center | colour, centre | French first |
| Money | $ | $ or CA$ when both markets see it | 49,99 $ format |
| Words | "ZIP code", "take-out" | "postal code", "takeout" | local French, not France French |
| Price | state fee laws vary | all mandatory fees in | same, in French |
| Law on language | none federal | none for ads outside Quebec that we checked | Charter of the French Language |

Quebec **[P32][P33][P34]**: commercial advertising must be in French. Another language may appear if French is markedly predominant, meaning much greater visual impact. Websites and social media of businesses established in Quebec are covered. Whether a business with no Quebec establishment is bound for online ads was not confirmed; law firms also read the web rules differently. **[T35]** Get advice before targeting Quebec. Safe setup **[J]**: separate French campaign, French page, a fluent human review, no platform auto-translate.

## 18. What works, what doesn't, what's trending

### Works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Offer in the first line | seen before the cut | [P4][J] | first 125 characters |
| Specific numbers that are true | believable and checkable | [J] | pull from business facts |
| Plain words | easier to read | [S19] | grade 5 to 7 |
| One action | less choice | [J] | match button and page |
| Real customer words with consent | credible, legal | [P27] | quote exactly |
| Distinct angles | more to learn from | [T40] | 3 or more per test |

### Does not

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Personal attribute questions | rejected | [P6] | describe the service |
| Invented reviews or counts | illegal | [P25] | delete |
| Fees added at checkout | misleading in Canada and California | [P29][P30] | show total |
| Filling every character | no sign it helps on Google | [S43] | stop when said |
| Fake urgency | misleading; owner rule | [J] | real dates only |
| Hype words | reads as AI and distrust | [S24][J] | plain verbs |

### Trending (last six months)

| Item | What | Date | How long [J] |
|---|---|---|---|
| Platforms rewriting ad text | AI Max upgrades, ChatGPT enhancements, Meta text tools | Sept to Oct 2026 [P15][P17] | lasting; control it |
| Founder voice and longer static copy | practitioners report it | late 2026 [T40][T41] | 1 to 2 years |
| Concept variety over word tweaks | Andromeda-era advice | late 2026 [T40] | while Meta keeps this system |
| Review and price enforcement | FTC warning letters, Canada cases | 2025 to 2026 [P26][P30] | will tighten |
| Worn out | "game-changer", "unlock", "Are you tired of" | [J] | already stale |

## 19. Micro-task tree

- Inputs: buyer; stage; temperature; offer; proof with source; price with fees; area; language; category
- Framework: pick by stage; fill skeleton; delete empty words
- Meta: first 125 characters; 3 lengths; headline; description optional; button; image words
- Google: D1 what/where; D2 proof; D3 objection; D4 offer/action
- LinkedIn: role line; intro 150; headline; lead form fields; thank-you
- ChatGPT: title; description; page allows OpenAI bots
- Offer: type; terms page; end date; regular price proof
- Proof: record source; consent; disclosure
- Policy: personal attributes; special category; disclaimer; superlatives; capitals and punctuation
- Language: spelling; currency; French version if Quebec
- AI settings: set each platform; record choice
- Match: offer, H1, button, form length
- Test: angle set; thresholds; decide; log what was learned

## 20. What the app does today

Checked in `src/lib` on 2026-12-21.

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Meta primary text, headline, description | DONE with limits to fix | `metaads/plan.ts`, `ad-strategy/generate.ts` | `metaads/rules.ts` line 41 allows headline 60 and description 60 (targets 40 and 30); line 30 can cut mid-word |
| Google descriptions | PARTIAL | `gads/plan.ts`, `gads/rules.ts` | D1 to D4 roles; phone number check |
| LinkedIn intro | PARTIAL | `ad-strategy/generate.ts` under 150 | role in line 1; description; message ads; lead form creation |
| Frameworks and awareness stage | MISSING | `coverage/03` section 2 | all |
| Length variants | MISSING | under 125 only | medium and long |
| Offer and proof records | PARTIAL | `ad-strategy/rules.ts` `allowedNumbers` | consent, source date, terms link, fee check |
| Banned words and disclaimers | DONE | `guardrails.ts`, `gads/rules.ts`, `creative/checks.ts` | |
| Personal attributes | PARTIAL | `ad-strategy/concepts.ts` line 54 | wider patterns, all platforms |
| Special categories | PARTIAL | `metaads/plan.ts`, `metaads/rules.ts` `specialFor` | Google and ChatGPT limits |
| CTA buttons | PARTIAL | `metaads/graph.ts` Sign Up or Learn More | Book, Shop, Quote, Call |
| AI text settings | MISSING | `metaads/graph.ts`, `gads/api.ts` | set and record |
| Reading level | PARTIAL | content scoring only | ad gate or warning |
| Message match | PARTIAL | `concepts.ts` `landingMatch` | fetch and block at launch |
| Quebec French, US/Canada spelling | MISSING | none found in ad code | market flag, French path |
| Review of approvals and legal claims | HUMAN | owner approval | |

Playbook note: `lib/ad-strategy/playbook.ts` has a next review date of 2026-12-25. Use that review to add the findings here.

## 21. Top 10 to build first

1. Set Meta text and creative enhancement options on purpose so approved words are what run. `lib/metaads/graph.ts`. The field names are in Guide 12 section 12.
2. Fix Meta clamps to 40 and 30, cut on word boundaries, and reject rather than cut. `lib/metaads/rules.ts`.
3. Personal attribute checker for all Meta and LinkedIn lines. `lib/ad-strategy/concepts.ts`, shared through `lib/guardrails.ts`.
4. Claim checker: every rating, count, price, "free" and guarantee needs a stored source and terms. `lib/ad-strategy/rules.ts`.
5. CTA by business goal: Book, Shop, Quote, Call. `lib/metaads/plan.ts` and `graph.ts`.
6. Market and language flag: US or Canada spelling; stop Quebec targeting without French copy. `lib/guardrails.ts` and both plan files.
7. Description roles (what, proof, objection, offer). `lib/gads/plan.ts`.
8. Angle-based variants with a short and a medium length. `lib/ad-strategy/generate.ts`.
9. AI-tell and reading level warning on ad lines. `lib/creative/checks.ts`.
10. Block launch on failed message match. `lib/ad-strategy/concepts.ts`.

## 22. Ready-to-use checklist

Pass or fail.

1. The ad names one buyer, one offer, one action.
2. First 125 characters of Meta primary text make sense alone.
3. Meta headline is 40 characters or less, key words in the first 27.
4. Each Google description is 90 or less and works alone.
5. LinkedIn line 1 names the role or industry and fits in 150.
6. ChatGPT title is 50 or less, description 100 or less.
7. Every number has a stored source.
8. Every review or quote is real, current and used with consent.
9. Paid or free-product endorsements are disclosed next to the quote.
10. Shown price includes all mandatory non-government fees.
11. Any "was" or "regular" price is real.
12. Guarantee states its condition and links to terms.
13. Urgency has a real date or limit.
14. No personal attribute is asserted or asked.
15. Special category is set; targeting limits applied.
16. Required disclaimer is present, not cut.
17. No best, #1, guaranteed, emoji, ALL CAPS or "!".
18. No unfilled [ ] placeholder.
19. Button matches the landing page action.
20. Offer and service words appear on the first screen of the page.
21. Platform AI text settings were chosen and recorded.
22. Spelling and currency match the market; French is in place for Quebec.
23. A person approved the final words.

## 23. Could not verify

- An official current Meta "See more" cut-off. About 125 is a practitioner figure.
- Any rigorous 2026 study of CTA buttons or of Meta copy length against sales.
- LinkedIn conversation ad body limit (8,000 or 500).
- A current official list of CTA buttons per platform.
- Whether Meta text enhancements are on by default in every account.
- The FTC civil penalty figure for 2026.
- Canada green claim amendments and testimonial guidance (search summaries, pages not opened).
- A Competition Bureau page specifically on "free" claims.
- Whether Quebec language rules bind online ads from businesses with no Quebec establishment.
- LinkedIn's rules for special categories and message ad availability by region.
- Professional college and board rules on patient testimonials by province and state.
- The 49,99 $ price format and Quebec French wording notes are general knowledge, not checked against an official style source this session.

## 24. Sources

All read 2026-12-21. "Undated" means the page shows no date.

1. About responsive search ads. Google Ads Help. Undated. https://support.google.com/google-ads/answer/7684791
2. Demand Gen asset specs. Google Ads Help. Undated. https://support.google.com/google-ads/answer/17091672
3. Performance Max text assets. Google Ads Help. Undated. https://support.google.com/google-ads/answer/14528373
4. Meta Ads Guide, Facebook Feed image. Meta. Undated. https://www.facebook.com/business/ads-guide/update/image
5. Facebook ad specs. Buffer. 2026. https://buffer.com/resources/facebook-ad-specs
6. Privacy violations and personal attributes. Meta Transparency Center. Last dated change 2024-06-26, plus an undated later entry. https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
7. Advantage+ text features (third party). 2026. https://www.jonloomer.com/meta-ads-creative-enhancements/ ; https://adlio.ai/blog/advantage-plus-text-improvements ; https://commonthreadco.com/blogs/coachs-corner/meta-advantage-plus-creative-image-text-rewriting-ecommerce-2026
8. Single image ad specifications. LinkedIn Help. Undated. https://www.linkedin.com/help/lms/answer/a426534
9. Message ad specifications. LinkedIn Help. "2 months ago". https://www.linkedin.com/help/lms/answer/a427509
10. Conversation ads best practices guide. LinkedIn. Undated, search summary. https://business.linkedin.com/content/dam/lem/business/en/advertise/ads/sponsored-message/conversation-ads-best-practices-guide1.pdf
11. Document ads specs. LinkedIn. Undated, search summary. https://business.linkedin.com/advertise/ads/sponsored-content/document-ads/specs
12. Lead Gen Form fields. LinkedIn Help. Undated. https://www.linkedin.com/help/lms/answer/79852
13. Lead gen one-sheet. LinkedIn. Undated. https://business.linkedin.com/content/dam/me/business/en-us/marketing-solutions/resources/pdfs/lead-gen-onesheeter.pdf
14. About AI Max for Search. Google Ads Help. Undated. https://support.google.com/google-ads/answer/15910187
15. DSA upgrade to AI Max. Google. 2026-04-15, updated 2026-06-11. https://blog.google/products/ads-commerce/dsa-upgrade-to-ai-max-2026/
16. Create ads for ChatGPT. OpenAI Help Center. Undated. https://help.openai.com/en/articles/20001212-create-ads-for-chatgpt
17. Creative enhancements for ChatGPT ads. OpenAI Help Center. 2026. https://help.openai.com/en/articles/20001614-creative-enhancements-for-chatgpt-ads
18. Ad policies. OpenAI. Page shows 2026-12. https://openai.com/policies/ad-policies/
19. Conversion Benchmark Report. Unbounce. 2024 (41,000 landing pages). https://unbounce.com/conversion-benchmark-report/
20. Facebook ad copy length data, 511 ads. SocialFuel. 2026. https://socialfuel.io/blog/how-long-should-facebook-ad-copy-be-2026-data
21. Facebook ad copy examples, 262 ads. AdMakeAI. 2026. https://admakeai.com/blog/facebook-ad-copy-examples
22. Ad library CTA analysis. AdSpyder. Undated. https://adspyder.io/blog/how-to-use-ad-library/
23. Ad CTA study, 13,933 ads. TrackCreatives. Undated. https://trackcreatives.com/blog/ad-cta-study
24. The AI Ad Gap Widens. IAB with Sonata. Early 2026. https://www.iab.com/insights/the-ai-ad-gap-widens/
25. Consumer Reviews and Testimonials Rule, questions and answers. FTC. Undated (rule effective 2024-10-21). https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers
26. Warning letters to businesses on the review rule. FTC blog. 2025-12. https://www.ftc.gov/business-guidance/blog/2025/12/warning-letter-or-ten-businesses-comply-ftcs-consumer-review-rule
27. Endorsement Guides: What People Are Asking. FTC. Undated. https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking
28. Rule on Unfair or Deceptive Fees FAQ. FTC. 2025. https://www.ftc.gov/business-guidance/resources/rule-unfair-or-deceptive-fees-frequently-asked-questions
29. Hidden fees (SB 478). California Attorney General. In force 2024-07-01. https://oag.ca.gov/hiddenfees
30. Drip pricing. Competition Bureau Canada. Undated. https://competition-bureau.canada.ca/en/deceptive-marketing-practices/drip-pricing
31. Ordinary selling price. Competition Bureau Canada. Undated. https://competition-bureau.canada.ca/en/deceptive-marketing-practices/types-deceptive-marketing-practices/ordinary-selling-price
32. Charter of the French Language, C-11. LégisQuébec. https://www.legisquebec.gouv.qc.ca/en/document/cs/c-11
33. Regulation on the language of commerce and business. LégisQuébec. https://www.legisquebec.gouv.qc.ca/en/pdf/cr/C-11,%20R.%209.pdf
34. Language of commerce and business. OQLF. Undated. https://www.oqlf.gouv.qc.ca/francisation/droits_linguistiques/droits/langue-du-commerce-et-des-affaires.html
35. Quebec's language laws changed this week. DLA Piper. 2025-06. https://www.dlapiper.com/en-us/insights/publications/2025/06/quebecs-language-laws-changed-this-week
36. Personalized advertising policies. Google. Undated. https://support.google.com/adspolicy/answer/143465 and https://support.google.com/adspolicy/answer/9997418
37. Capitalization policy. Google. Undated. https://support.google.com/adspolicy/answer/14848295
38. Editorial policy. Google. Undated. https://support.google.com/adspolicy/answer/6021546
39. Punctuation and symbols policy. Google. Undated. https://support.google.com/adspolicy/answer/14847994
40. Meta ads creatives explained. Coby Agency. 2026-11-27. https://cobyagency.com/en/2026/11/27/meta-ads-creatives-explained/
41. Meta ads 2026. Performance Marketer. 2026. https://performancemarketer.com.au/meta-ads-2026-for-australian-businesses/
42. Click-to-message ad specs. LinkedIn. Undated. https://business.linkedin.com/advertise/ads/sponsored-content/click-to-message-ads/specs
43. RSA performance study, about 20,000 accounts. Optmyzr. 2026-04-06. https://www.optmyzr.com/blog/google-rsa-performance-study/
