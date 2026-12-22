# Guide 13: Ad headlines
Researched 2026-12-21. Inside: every ad headline slot, limits, counts, a 15-headline recipe, pins, insertion, policy rejections, testing, checks. Skipped: hooks and first lines (see `coverage/09-*`), ad visuals (see `coverage/12-*`), ad body copy (see `coverage/14-ad-copy.md`), campaign setup and bidding (see `coverage/05-paid-ads.md`).

Labels: **[P]** platform says so. **[S]** study with a named sample (vendor studies show correlation, not cause). **[T]** practitioner or vendor claim. **[J]** our judgment. Numbers in brackets point to Sources.

## 1. The short version

- Google Search takes 3 to 15 headlines of 30 characters and 2 to 4 descriptions of 90. Supply 15 and 4, but only if they say 15 different things. **[P1][J]**
- Only headline 1 and description 1 are sure to show. Each headline must make sense alone and next to any other. **[P1]**
- Pin only what must show (legal text, a required brand line). If you pin, put 2 or 3 options in that position. **[P1]**
- Ad Strength is a checklist score. Google says it does not change eligibility, Ad Rank, Quality Score or the auction. **[P2]** A 2026 study of about 20,000 accounts found no reliable link between it and cost per sale. **[S40]**
- Shorter headlines did better in two Optmyzr studies (under 20 characters in the 2026 one). Do not force it. Use the space when the facts need it. **[S40][S41][J]**
- Sentence case beat or matched title case on Google in both studies. The gap was large in a small 2026 subset and small in 2024. Default to sentence case. **[S40][S41]**
- AI Max and Meta, Google and ChatGPT text tools can now write or swap your headlines. With Google final URL expansion on, your pins are not respected. **[P6][P33][P12]**
- Meta's Facebook Feed guide says headline 27 characters. The app aims for 40. Write the key words in the first 27. **[P17][J]**
- LinkedIn single image: 70 characters before cut-off, 200 max. Text ads: 25. **[P19][P22]**
- ChatGPT ads: title up to 50 characters (16 to 24 recommended), description up to 100 (32 to 48). **[P11]**
- New Google call-only ads can no longer be created. Use a search ad plus a call asset. **[P13][P14]**
- Image headline stays 4 to 5 words. That is the owner's rule, and nothing we found argues against it. **[J]**

## 2. Every headline slot: limits, what shows, how many

"Hard" = the system refuses more. "Visible" = what a phone user is likely to see. "Supply" = our target. **[J]** for every Supply cell.

### 2.1 Google Ads

| Slot | Hard limit | Visible | Min / max | Supply | Source |
|---|---|---|---|---|---|
| RSA headline | 30 | H1 usually; H2, H3 may show or be cut with "..." | 3 / 15 | 15 | [P1] |
| RSA description | 90 | D1 usually; D2 may show | 2 / 4 | 4 | [P1] |
| RSA display path | 15 each | shown in URL line | 0 / 2 | 2 | [P1] |
| PMax headline | 30; at least one 15 or less | varies by placement | 3 / 15 (11+ advised) | 15 | [P15] |
| PMax long headline | 90 | varies | 1 / 5 (2+ advised) | 3 to 5 | [P15] |
| PMax description | 90 | varies | 2 / 5 (4+ advised) | 5 | [P15] |
| PMax business name | 25, no promo text | always as name | 1 | 1 | [P15] |
| Demand Gen headline | 40; at least one 30 or less | varies | 1 / 5 | 5 | [P16] |
| Demand Gen description | 90 | varies | 1 / 5 | 3 to 5 | [P16] |
| YouTube video headline | 30 to 40 (pages conflict) | short on mobile | varies | write to 30 | [P23][P24] |
| YouTube long headline | 90 | may replace headline | varies | 2 | [P23] |
| YouTube CTA label | 10 or 15 (pages conflict) | button | 1 | write to 10 | [P23] |
| Sitelink text | 25 (12 in double-width) | desktop up to 6, mobile up to 8 | 2 to show | 6+ (4 at account level) | [P25] |
| Callout | 25 | a few show | not fixed | 8 to 10 | [P26] |
| Structured snippet value | 25 | a few show | 3 min | 4 to 6 per header | [P26][T] |
| Ad on top of the call asset (was call-only) | RSA limits | call button | RSA rules | 1 RSA + call asset | [P13] |

Notes:
- Google can move a headline to the start of a description, use up to 2 unused headlines as link assets, or use a callout, site name or domain as a headline. **[P1]**
- Demand Gen: with no headline of 30 or less the ad is marked Incomplete and may not serve on Display. **[P16]** Another Google page we saw in search asked for at least 3 unique headlines. Treat 5 as the safe number. **[J]**
- The PMax page no longer lists a 60-character short description. Older guides that ask for one are out of date as of this reading. **[P15]**
- Both description lines of a sitelink should be filled, or the sitelink may show without them. **[P25]** The line limit was not on the page we read (see Could not verify).
- Call-only ads: no new ones since early 2026; existing ones stop serving in February 2027. Sources differ on January or February 2026 for the first date. **[P13][P14]**

### 2.2 AI Max, text customization, final URL expansion (status December 2026)

| Item | Status | What it does to your headlines | Source |
|---|---|---|---|
| AI Max for Search | Live, opt in per campaign | Turns on text customization and search term matching | [P6] |
| Text customization (was "automatically created assets") | Campaign level, on when AI Max is on | Writes new headlines and descriptions from your site and ads | [P6] |
| Final URL expansion | On by default inside AI Max, needs text customization | Picks a different landing page. **Pins are not respected** | [P6] |
| Text guidelines | Available | Term exclusions and messaging restrictions | [P6] |
| Automatically created assets and campaign broad match | Auto upgrade to AI Max from September 2026 | Old settings become AI Max features | [P7] |
| Dynamic Search Ads | Auto upgrade moved to February 2027 | Upgrade turns on all three AI Max features | [P7] |

Google reports 7% more conversions or value at similar cost for the full AI Max suite against search term matching alone (its own 2026 data, non-retail). **[P7]** It is the seller's number, so test it.

Our default for a small business **[J]**: leave text customization off until (a) conversion tracking works, (b) the owner has a term exclusion list, and (c) someone reads the new assets weekly. A business with legal or medical rules should keep it off, because it cannot be approved before it runs. If it is on, add exclusions for: best, #1, guarantee, cheapest, free (unless true), cure, and competitor names.

### 2.3 Meta

| Slot | Limit | Visible on mobile | Supply | Source |
|---|---|---|---|---|
| Headline (under image, Feed) | Meta's Feed guide recommends 27 | about 27 to 40 before cut | 3 to 5 options per ad set | [P17][T30] |
| Primary text | see Guide 14 | first lines, then "See more" | Guide 14 | [P17] |
| Link description | often hidden on phones | often not shown | 1, and never put a must-read fact in it | [T30] |
| Image headline (words on the picture) | no platform limit we found | the whole thing | 3 options, 4 to 5 words | owner rule |

- Put the offer or outcome in the first 27 characters of the headline. The rest is a bonus. **[J]**
- Meta can move your texts between primary text, headline and description, and can generate up to five variations (third-party descriptions of two separate switches). **[T33]** So each line must be true and readable in any slot. **[J]**
- From mid-2026 several guides report that Advantage+ creative can rewrite words inside your image. Check the toggle on each ad and turn it off for image headlines. **[T33][J]**

### 2.4 LinkedIn

| Format | Headline | Other text | Source |
|---|---|---|---|
| Single image | 70 before cut, 200 max | intro 150 / 3,000; description 100 / 300, shown only in some placements | [P19] |
| Document ad | 70 (200 max assumed) | intro 150 | [P21] |
| Message ad | subject 60 | body 1,500; button 20 | [P20] |
| Conversation ad | subject 60 | body figures conflict: 8,000 in LinkedIn's guide, 500 in an older deck; button 25, up to 5 | [P42][T] |
| Text ad | 25 | description 75; logo 100x100 | [P22] |
| Lead gen form | offer headline 60 | offer details 160 | [P34] |

LinkedIn has no description on most feed placements, so the headline and the first intro line carry the ad. **[P19]** For image ad on LinkedIn, write the headline to 60 and keep the role or industry in the intro. **[J]**

### 2.5 Microsoft Advertising

3 to 15 headlines of 30, 2 to 4 descriptions of 90. The third headline and second description may not show. **[P27]** Location insertion works there too. **[P28]** Import from Google, then check: pins carried over, no Google-only customizer left, spelling right for the market. **[J]**

### 2.6 Ads inside AI Overviews and AI Mode

- No separate headlines. Text and Shopping ads from Search, Shopping and PMax are eligible. **[T35][T36]**
- AI Overview ads are broadly live. New AI Mode formats were announced on May 20, 2026 and are in testing or limited release. In some, Gemini writes the explanation around your ad. **[T35][T37]**
- What to do: write headlines that answer a full question ("Same-day drain repair"), keep facts on the landing page so an AI summary has something true to use, and label claims with numbers. **[J]**
- Country coverage differs between sources. Check your account before promising it to anyone. **[J]**

### 2.7 ChatGPT ads

| Field | Limit | Recommended | Source |
|---|---|---|---|
| Title | 50 characters | 16 to 24 | [P11] |
| Description | 100 characters | 32 to 48 | [P11] |
| Image | 1:1, 1200x1200; multi-image 4 to 6 (open beta) | one clear subject | [P11][P12] |

- OpenAI asks for plain, specific titles, a different angle per variation, and no catchy lines or generic calls to action. **[P12]**
- Landing page must not block OAI-AdsBot or OAI-SearchBot. **[P12]**
- "Creative enhancements" are on by default from October 30, 2026 and can write new headlines, translate and change the landing URL. Turn them off if every word needs approval. **[P11][J]**
- Restricted: health, finance and legal are approval-only and mostly US. Alcohol, tobacco, gambling, dating, cannabis, job and housing listings and political ads are banned. **[P18]**

## 3. Words and characters that perform

| Finding | Numbers | Strength | Source |
|---|---|---|---|
| Short Google headlines | Under 20 characters: CPA $9.35 vs $18.27, CTR 11.77% vs 10.52%, conversion 10.39% vs 8.61% | Correlation, about 20,000 accounts, April 2026 | [S40] |
| Short headlines, earlier study | Shorter tended to win; maxing out the space did not help | Correlation, 22,000+ accounts, 1M+ ads, September 2024 | [S41] |
| Sentence case | CPA $7.46 vs $27.47 for title case (only 31 comparable accounts) | Weak, directional | [S40] |
| Sentence case, earlier | Slightly better on RSA and Demand Gen; small gap | Correlation | [S41] |
| Short landing page words | Difficult words linked to lower conversion (-24.3% correlation, 41,000 pages, 2024). Landing pages, not ads | Correlation, related evidence | [S29] |

Targets **[J]**:

| Slot | Words | Characters |
|---|---|---|
| Google headline | 3 to 5 | 15 to 30; keep at least 4 of 15 at 20 or less |
| Google description | 10 to 15 | 60 to 90 |
| Meta headline | 3 to 6 | up to 27, hard stop 40 |
| Image headline | 4 to 5 | under 32 so it stays large on a phone |
| LinkedIn headline | 5 to 9 | up to 60 |
| ChatGPT title | 3 to 5 | 16 to 24 |

## 4. The 15-headline recipe

| # | Type | Count | Job | Rule |
|---|---|---|---|---|
| 1 | Keyword | 4 | Match the search | At least one holds the top keyword whole [P2] |
| 2 | Benefit / outcome | 3 | What they get | Plain words, no hype |
| 3 | Offer | 2 | Why now or why here | Only real offers |
| 4 | Proof | 2 | Why believe | Real number, license, years, rating with source |
| 5 | Objection | 1 | Remove the worry | Price, speed, contract, pain |
| 6 | Location or delivery | 1 | "Near me" trust | City, area or shipping fact |
| 7 | Brand | 1 | Who you are | Exact business name |
| 8 | Call to action | 1 | Next step | Verb first |

Rules for the set **[J]**: no two headlines start with the same two words; no two say the same fact; any two must read well side by side; none depends on another to make sense; none ends with "!"; no number that is not in the business facts.

The sets below assume: [city] up to 10 characters, [brand] up to 14, [price] like $89, [number] up to 4 digits. Fill, then recount. The app's check rejects unfilled [ ] brackets.

### 4.1 Local service (plumber)

| Type | Headline |
|---|---|
| Keyword | Plumber in [city] |
| Keyword | Drain cleaning [city] |
| Keyword | Emergency plumber today |
| Keyword | Water heater repair |
| Benefit | Clog cleared, floor kept dry |
| Benefit | Hot water back fast |
| Benefit | Clear price before we start |
| Offer | Drain cleaning from [price] |
| Offer | No charge for quotes |
| Proof | Licensed and insured |
| Proof | [number] jobs since [year] |
| Objection | No surprise fees |
| Location | Serving all of [city] |
| Brand | [brand] Plumbing |
| CTA | Book a visit online |

### 4.2 Clinic (physiotherapy)

| Type | Headline |
|---|---|
| Keyword | Physiotherapy in [city] |
| Keyword | Sports physio [city] |
| Keyword | Back pain physiotherapy |
| Keyword | Knee rehab clinic |
| Benefit | A plan for your first visit |
| Benefit | Evening appointments |
| Benefit | One physio, every visit |
| Offer | First assessment [price] |
| Offer | Direct insurance billing |
| Proof | Registered physiotherapists |
| Proof | Rated [rating] on Google |
| Objection | No referral needed |
| Location | Near [landmark] |
| Brand | [brand] Physio |
| CTA | Book your assessment |

Check before use: "No referral needed" and "Direct insurance billing" depend on the province or state and the insurer. Do not say "cure" or "pain free". **[J]**

### 4.3 Restaurant or shop

| Type | Headline |
|---|---|
| Keyword | Italian food in [city] |
| Keyword | Family restaurant [city] |
| Keyword | Takeout and delivery |
| Keyword | Private dining room |
| Benefit | Fresh pasta made daily |
| Benefit | Dinner ready in 20 minutes |
| Benefit | Room for groups of [number] |
| Offer | Lunch sets from [price] |
| Offer | Free dessert on Tuesdays |
| Proof | Rated [rating] on Google |
| Proof | Family run since [year] |
| Objection | Gluten-free options |
| Location | On [street name] |
| Brand | [brand] Kitchen |
| CTA | Reserve a table |

Alcohol words in ads bring extra rules on every platform. Leave them out unless you have checked. **[J]**

### 4.4 Online store (bedding)

| Type | Headline |
|---|---|
| Keyword | Linen bedding online |
| Keyword | Linen sheet sets |
| Keyword | Queen size linen sheets |
| Keyword | Washed linen duvet cover |
| Benefit | Cool to sleep on |
| Benefit | Softer with every wash |
| Benefit | Fits deep mattresses |
| Offer | Free shipping over [price] |
| Offer | [number]% off first order |
| Proof | [number] five-star reviews |
| Proof | OEKO-TEX certified linen |
| Objection | [number]-night free returns |
| Location | Ships from Canada |
| Brand | [brand] Home |
| CTA | Shop linen sets |

Only use "certified", "free returns" or a review count if you can show the certificate, the policy and the reviews. **[J]**

### 4.5 B2B software (scheduling for trades)

| Type | Headline |
|---|---|
| Keyword | Field service software |
| Keyword | Job scheduling app |
| Keyword | Dispatch software |
| Keyword | Quoting and invoicing app |
| Benefit | Fill gaps in the day |
| Benefit | Invoice before you leave |
| Benefit | Fewer missed appointments |
| Offer | Free trial, no card |
| Offer | From [price] per user |
| Proof | Used by [number] crews |
| Proof | Syncs with QuickBooks |
| Objection | No long contract |
| Location | Built for US and Canada |
| Brand | [brand] |
| CTA | Book a 15-minute demo |

"Syncs with QuickBooks" uses another company's trademark. Keep it only if the integration is real and do not imply a partnership. See section 8.

### 4.6 Descriptions (4) that pair with any set

1. Say what they get and where. "[Service] in [city]. Clear price first. Book online in a minute."
2. Proof. "[Licensed/registered] team. [number] jobs since [year]. Read our reviews."
3. Objection. "No call-out surprises. You approve the price before any work starts."
4. Offer and CTA. "[Offer] for new customers. Terms on our site. Book today."

The fourth uses "today", which is fine only if booking today is possible. **[J]**

## 5. Pinning

| Question | Answer | Source |
|---|---|---|
| What pinning does | Forces an asset into headline 1, 2 or description 1. H3 and D2 are not guaranteed even when pinned | [P1] |
| Google's view | Generally not recommended; if you pin, give 2 to 3 distinct options per position | [P1] |
| Pin everything | Unpinned assets never show | [P1] |
| 2026 study, all accounts | Partial pinning: CPA $13.68, CTR 11.88%. Full: CPA $32.57, CTR 8.49% | [S40] |
| 2026 study, 268 comparable accounts | Partial and none about $26 CPA; full had best return on ad spend but CPA $61.11 | [S40] |
| 2024 study | Some pinning was best on CPA and return; none close behind; full pinning had slightly higher CTR but lower conversion | [S41] |
| With final URL expansion on | Pins are not respected | [P6] |

Our rule **[J]**:

| Case | Pin |
|---|---|
| Default | Nothing |
| Regulated line that must always show (license, "terms apply") | Pin to description 1 or H1; D2 and H3 are not safe |
| Keyword ad group where the message must match | Pin 3 keyword headlines to H1 |
| Brand campaign | Pin brand name options to H1 |
| Never | Pin one headline alone in all three positions |

The sources disagree on whether full pinning hurts (CTR up in one study, CPA up in the other view). Partial or none is safe in both. **[J]**

## 6. Ad Strength: what it does and does not tell you

| It measures | Source |
|---|---|
| Keyword in a headline (whole, inside one headline) | [P2] |
| Number of headlines and descriptions | [P2] |
| Variety | [P2] |
| 6+ sitelinks on account, campaign or ad group | [P2] |
| Pinning (lowers it) | [P2] |

- It does not change eligibility, Ad Rank, Quality Score or the auction. **[P2]**
- Google's own data (August 2025) links Poor to Excellent with about 15% more clicks and conversions. It also reports +6.6% conversions going from 1 to 2 RSAs and +3.7% from 2 to 3. **[P1]**
- Independent 2026 data: "Average" ads had CPA $12.43 and conversion 12.65%; "Excellent" had $28.68 and 4.97%; "Poor" had the best return on ad spend. Observational, so it does not prove Excellent hurts. **[S40]** The 2024 study found no real link with CTR. **[S41]**
- Do this **[J]**: fix "Incomplete" and "Poor". Do not chase "Excellent". Never add a weak or false headline to raise the score. Judge by cost per sale.
- Run 2 RSAs per ad group when the group has traffic. Google suggests at least two, each with its own final URL. **[P1]** For a tiny budget, one strong ad is fine. **[J]**

## 7. Keyword insertion, location insertion, countdown

### 7.1 Dynamic keyword insertion (DKI)

Syntax: `{keyword:Default text}`. It inserts the **ad group keyword** that matched, not the words the person typed. If the keyword is too long, the default shows. **[P3]**

| Tag | "dark chocolate" becomes | Source |
|---|---|---|
| `{keyword:...}` | dark chocolate | [P38] |
| `{Keyword:...}` | Dark chocolate (use this) | [P38] |
| `{KeyWord:...}` | Dark Chocolate | [P38] |

Other capital forms exist for acronyms. **[P38]**

Traps **[J]**: competitor or trademark keywords inserted into your ad; misspelled keywords shown to buyers; "free" or "cheap" keywords appearing when you offer neither; broad keywords that read oddly. Use DKI only in a tight ad group with keywords you would be happy to print.

### 7.2 Location insertion

Syntax: `{LOCATION(City):default}`. Levels come from your location targeting (city, region, country). Default text shows when it cannot insert. Keep 3+ headlines without it, or always give default text. Long place names may not fit. **[P4]**

Trap **[J]**: it names the area you target, which may not be where you work. A plumber who targets a wide radius must not imply an office in each town.

### 7.3 Countdown

Syntax: `{COUNTDOWN(yyyy-MM-dd HH:mm:ss,daysBefore)}` or `{GLOBAL_COUNTDOWN(...)}`. **[P5]**

| Item | Value |
|---|---|
| Default start | 5 days before the end |
| After the end | The ad with the countdown stops |
| Time zone | COUNTDOWN uses the searcher's; GLOBAL uses the account's |
| Output length | up to 8 characters |
| Safety | Include 3+ headlines without it, or set default text |
| Preview | static, so check the live ad |

Trap **[J]**: a countdown to a sale that restarts is fake urgency. It breaks the owner's rule and is likely misleading. Only use a real end date.

### 7.4 Check for code

`lib/gads/rules.ts` blocks `[ ]` placeholders but not `{ }`. A broken tag would go to Google. **[J]** Allow only the three exact patterns above, with default text, and count length using the default.

## 8. Policy rejections: exact rules

| Rule | Allowed | Not allowed | Source |
|---|---|---|---|
| Punctuation and symbols | common symbols such as 5* or an asterisk for conditions, with review | repeated punctuation, symbols or numbers in place of letters, superscripts, bullets, decorative asterisks, spaced gimmicks like F.L.O.W.E.R., emoji | [P8] |
| Exclamation mark | none in Google headlines (long-standing rule; the punctuation page we read does not restate it) | "!" in a headline or callout | [P9][T] |
| Capitals | brand names, common abbreviations, coupon codes (review can be requested) | ALL CAPS words and odd mixed case | [P10] |
| Phone number in ad text | use a call asset | any phone number typed in a headline or description | [P9] |
| Trademarks (ad text) | reseller or information pages that clearly say so; ordinary descriptive use | a direct competitor using your mark, or use that confuses or misleads. Mark must be in the ad to be restricted | [P31] |
| Trademarks (keywords) | not restricted | n/a | [P31] |
| Personal attributes (Meta) | "Depression counseling"; "Meet seniors" | "Do you have diabetes?"; "Are you bankrupt?"; "Are you 18?" | [P32] |
| Superlatives (Google and all) | claims you can prove, with proof on the page | "best", "#1" without proof | [J] |
| ChatGPT | truthful, matches the page | exaggerated results, fake endorsements, "guaranteed returns" | [P18] |

Fix time **[P8]**: after an edit, re-review usually takes 24 to 48 hours; Google gives 7 days' warning before account suspension for this kind of issue.

Price in a headline **[J]**: use it only if the landing page shows the same price. Include mandatory fees. In California the advertised price must include them (from July 2024), and Canada treats added mandatory fees as misleading. Details in Guide 14 section 8.

## 9. Formulas by awareness and intent

| Intent / stage | Formula | Example | Do not |
|---|---|---|---|
| Emergency | [Service] + [time] + [area] | "Plumber today in [city]" | Promise a minute you cannot meet |
| Price shopper | [Service] from [price] | "Cleanings from [price]" | Hide fees |
| Comparison | [Thing] with [difference] | "Physio without a referral" | Name rivals |
| Brand search | [Brand] + [page] | "[brand] official site" | Waste the slot on slogans |
| Research | [Question answer] | "What a new roof costs" | Gate the answer |
| Unaware | [Situation] | "Slow drain getting worse?" (Meta: no personal condition) | Ask about health or money |
| Problem aware | [Problem], [fix] | "Leak under the sink? Fixed" | Scare |
| Solution aware | [Method] that [outcome] | "Online booking for trades" | Jargon |
| Product aware | [Brand] + proof | "[brand]: [number] jobs done" | Vague praise |
| Most aware | [Offer] + [deadline if real] | "[number]% off until [date]" | Fake deadlines |

The app's creative rules say avoid vague yes/no questions (`docs/creative-rules.md`). A concrete question like "What does a new roof cost?" is fine. **[J]**

## 10. Numbers, case, questions, punctuation

| Topic | Rule | Why |
|---|---|---|
| Numbers | Use digits, only from business facts | Facts-only rule |
| Price | "From $89", currency clear for both countries ("CA$" if you sell to both) | Avoid confusion **[J]** |
| Case | Sentence case | [S40][S41] |
| Questions | Sparingly, never on a personal attribute | [P32] |
| Colons | One idea only; avoid "X: Y" slogans | creative rules |
| Ampersand | "&" fine to save space | **[J]** |
| Exclamation | none | [P9] |
| Ellipsis | none; Google may add its own | [P1] |

We found no sound 2026 study on numbers or question marks in headlines. Do not quote percentage lifts for them.

## 11. Words that help and words that drag

Evidence for single words is weak. The table mixes policy, owner rules and judgment. Each item shows which.

| Help | Why | Label |
|---|---|---|
| The service name the buyer types | Matches the search | [P2] |
| City or neighborhood | Local trust | [J] |
| Real price or "from [price]" | Filters clicks | [J] |
| "Same day", "this week" (only if true) | Answers urgency | [J] |
| "Book", "Get", "See", "Shop" | Clear next step | [J] |

| Drag | Why | Label |
|---|---|---|
| Best, #1, leading, top-rated, cheapest, guaranteed | Unprovable; app blocks them | [J] |
| Unlock, elevate, supercharge, game-changer, seamless | Hype; app blocks in creative checks | [J] |
| Quality, professional, trusted (alone) | Say nothing anyone can check | [J] |
| Click here, act now | Wasted space; app blocks on Google | [J] |
| Long words | Linked to lower conversion on landing pages | [S29] |

## 12. Headline, keyword, landing page H1

| Layer | Must share | Example |
|---|---|---|
| Keyword | the words | emergency plumber |
| Headline | same words, any order | Emergency plumber today |
| Description | same promise | Same-day visits in [city] |
| Landing H1 | the headline's main words | Emergency plumbing in [city] |
| Button | the ad's action | Book a visit |

Pass rule **[J]**: at least half of the headline's content words appear in the H1 or the first screen, and the offer in the ad appears on the page. The app's `landingMatch` in `lib/ad-strategy/concepts.ts` already scores this but the launch is not blocked.

## 13. Testing

Test one thing at a time: angle (price, speed, proof, outcome), not word swaps. **[J]**

Sample sizes for a fair read, computed with the standard two-proportion formula at 95% confidence and 80% power **[J]**:

| You want to detect | Per version |
|---|---|
| CTR 5% to 6% (search) | about 8,100 impressions |
| CTR 1% to 1.3% (social) | about 19,800 impressions |
| Conversion 5% to 7% | about 2,200 clicks |

Most small budgets never reach the last line. So **[J]**:

| Budget | How to judge |
|---|---|
| Under about $1,000 a month | Keep the ad. Pause only headlines that break rules or clearly miss. Change angle monthly |
| $1,000 to $5,000 | 2 angles, judge CTR at sample size, conversions by 4-week trend |
| Over $5,000 | Use Google experiments or Meta A/B test; 30+ conversions per arm before calling a winner |

The app's playbook starts judging Meta ads at 1,500 impressions or $60 spend (`lib/ad-strategy/playbook.ts`). That is enough to spot a dead ad, not to rank two good ones. **[J]**

Do not rank headlines by the asset CTR alone. Google mixes them, so each shows next to different partners. **[J]**

## 14. What works, what doesn't, what's trending

### Works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Keyword in headlines | Relevance | [P1][P2] | 4 of 15 |
| Distinct angles | Gives the system real choices | [P1][T39] | Use the recipe |
| Short headlines in the mix | Lower CPA in studies | [S40][S41] | 4+ at 20 characters or less |
| Sentence case | Equal or better | [S40][S41] | Default |
| 6+ sitelinks with descriptions | Raises Ad Strength and space | [P2][P25] | Add to every campaign |
| Real proof number | Believable | [J] | From business facts |

### Does not

| Item | Why | Evidence | Do this |
|---|---|---|---|
| 15 near-duplicate headlines | No real variety | [T] research/paid-ads-creators.md item 66 | Enforce type counts |
| Full pinning | Higher CPA in most cuts | [S40][S41] | Partial or none |
| Chasing Excellent | No auction effect | [P2][S40] | Judge by cost per sale |
| Phone numbers in text | Rejected | [P9] | Call asset |
| Hype and superlatives | Rejection and distrust | [J] | Block in code |

### Trending (dated in the last six months)

| Item | What | Date | How long it lasts [J] |
|---|---|---|---|
| AI-written headlines on by default or by upgrade | Google AI Max upgrades, ChatGPT creative enhancements | Sept to Oct 2026 [P7][P11] | Permanent; control it |
| AI Mode ad formats | Gemini writes context around ads | May 2026 on [T35] | Will keep changing through 2027 |
| Variety of concept over wording on Meta | Practitioners say the delivery system treats copy-only changes as the same ad | late 2026 [T39] | 1 to 2 years; Meta has not confirmed it |
| Meta rewriting words inside images | Reported by several guides | mid-2026 [T33] | Check monthly |
| Worn out | "Unlock", "game-changer", "The secret to" | [J] | Already stale |

## 15. Micro-task tree

- Slot plan: platform; slot; hard limit; visible limit; count; placement
- Facts: keyword list; offer; price; proof numbers; license; city; brand spelling
- Draft Google RSA: 4 keyword; 3 benefit; 2 offer; 2 proof; 1 objection; 1 location; 1 brand; 1 CTA; 4 descriptions; 2 paths
- Assets: 6 sitelinks with 2 lines each; 8 callouts; 1 or 2 snippet headers with 4+ values; call asset with hours
- Meta: 3 headlines at 27 to 40; 3 image headlines at 4 to 5 words
- LinkedIn: 2 headlines at 60; document and message variants
- ChatGPT: 3 titles at 16 to 24; 3 descriptions at 32 to 48
- Insertion: decide DKI, location, countdown; add default; preview
- Pins: decide; 2 to 3 options per pinned spot
- Policy: punctuation; capitals; phone; trademark; personal attribute; superlative; number check
- Match: keyword to headline; headline to H1; offer to page
- Launch: 2 RSAs per ad group when traffic allows; AI text settings chosen on purpose
- Test: pick angle; size sample; read; keep or replace

## 16. What the app does today

Checked in code under `src/lib` on 2026-12-21.

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| RSA headlines and descriptions | PARTIAL | `gads/plan.ts` asks 15 (30) and 4 (90); `gads/rules.ts` `copyProblem` | type recipe; an ad group passes with only 3 headlines and 2 descriptions; keyword-in-headline check |
| Pins | MISSING | `gads/api.ts` `buildCampaignOps` sends text only | pin field |
| Ads per ad group | PARTIAL | one RSA per group in `gads/api.ts` | second ad when traffic allows |
| Sitelinks, callouts, snippets, call asset | MISSING | no asset operations in `gads/api.ts` | all |
| AI Max settings | MISSING | campaign create sets none | deliberate on/off, term exclusions |
| DKI, location, countdown | MISSING | none found; `{ }` not checked | syntax validator |
| PMax, Demand Gen, YouTube, Microsoft, ChatGPT ads | MISSING | see `coverage/05-paid-ads.md` | headline slots |
| Meta headline | PARTIAL | `metaads/plan.ts` asks under 40; `metaads/rules.ts` line 41 clips at 60 and can cut mid-word | clamp at 40 on word boundary |
| Image headline 4 to 5 words | PARTIAL | `creative/checks.ts` `headlineProblems`; `metaads/rules.ts` only clips at 40 characters | run the word check in Meta launch |
| LinkedIn headline | PARTIAL | `ad-strategy/generate.ts` under 70 | message, document, text ad slots |
| Policy words | DONE | `guardrails.ts`, `gads/rules.ts`, `creative/checks.ts` | capitals under 6 letters, phone numbers, trademark list |
| Personal attributes | PARTIAL | `ad-strategy/concepts.ts` line 54 catches only "you are/are you" + 6 words, Meta only | "do you have", "struggling with", age, money |
| Landing match | PARTIAL | `concepts.ts` `landingMatch` | block launch below 0.5 |
| Testing | PARTIAL | `ad-strategy/playbook.ts` thresholds | sample-size guard before naming a winner |

## 17. Top 10 to build first

1. Recipe validator for 15 headlines (type tag per headline, counts, no duplicate starts). Extend `lib/gads/plan.ts` schema and `lib/gads/rules.ts`.
2. Raise the pass bar: at least 10 distinct headlines and 4 descriptions, else regenerate. `lib/gads/plan.ts`.
3. Fix Meta clipping: 40-character headline cap on a word boundary, and run `headlineProblems` on image headlines. `lib/metaads/rules.ts`.
4. Wider personal attribute check, on all Meta lines. `lib/ad-strategy/concepts.ts`.
5. Sitelinks, callouts and snippets in the campaign build. `lib/gads/api.ts`.
6. Phone number, repeated punctuation and `{ }` syntax checks. `lib/gads/rules.ts`.
7. Block launch when the landing page does not match. `lib/ad-strategy/concepts.ts` plus the launch route.
8. Optional pin field with 2 to 3 options. `lib/gads/plan.ts`, `lib/gads/api.ts`.
9. AI text settings: record the choice and default off; push term exclusions when on. `lib/gads/api.ts`.
10. ChatGPT title and description checker (50 and 100; warn outside 16 to 24 and 32 to 48). New rules beside `lib/gads/rules.ts`.

## 18. Ready-to-use checklist

Pass or fail. A person or code can run each line.

1. 15 headlines, each 30 characters or less.
2. 4 descriptions, each 90 or less.
3. Type counts match the recipe.
4. At least one headline holds the main keyword whole.
5. At least 4 headlines are 20 characters or less.
6. No two headlines share the first two words.
7. Sentence case.
8. No "!" and no repeated punctuation.
9. No emoji, no ALL CAPS words except real abbreviations.
10. No phone number in any text.
11. No best, #1, guaranteed, cheapest, or other unprovable claim.
12. Every number and price is in the business facts and on the landing page.
13. No unfilled [ ] and no broken { } tag.
14. Any DKI, location or countdown tag has default text.
15. No competitor name or trademark without a right to use it.
16. No Meta line asks or implies a personal attribute.
17. Image headline is 4 to 5 words.
18. Meta headline's key words fit in 27 characters.
19. 6 sitelinks, 8 callouts, call asset if the business takes calls.
20. Headline words appear in the landing page H1 or first screen.
21. Each pinned position has 2 or more options.
22. AI text features are set on purpose, not left to default.

## 19. Could not verify

- Sitelink description line limit (commonly cited as 35) was not on the page read.
- YouTube headline (30 or 40), description (60 or 90) and CTA (10 or 15) limits differ between Google pages.
- Current LinkedIn conversation ad body limit; text ad limits come from a search summary of LinkedIn's page, not a direct read.
- LinkedIn thought leader ad text limits.
- ChatGPT recommended lengths: seen in a search summary of OpenAI Help; the create-ads article we opened did not state numbers.
- Meta's current official mobile cut-off point for headlines. Only the Feed guide's "27 characters" was read.
- Whether Meta treats copy-only changes as the same ad. Practitioner claim only.
- Any 2026 study on numbers, prices or questions in headlines.
- The exclamation mark rule for headlines was confirmed by a community thread and the callout policy, not by the current punctuation page.

## 20. Sources

All read 2026-12-21. "Undated" means the page shows no date.

1. About responsive search ads. Google Ads Help. Undated (cites August 2025 data). https://support.google.com/google-ads/answer/7684791
2. About Ad Strength. Google Ads Help. Undated. https://support.google.com/google-ads/answer/9921843
3. Keyword insertion. Google Ads Help. Undated. https://support.google.com/google-ads/answer/2454041
4. Location insertion. Google Ads Help. Undated. https://support.google.com/google-ads/answer/9773001
5. Countdown. Google Ads Help. Undated. https://support.google.com/google-ads/answer/6193743
6. About AI Max for Search. Google Ads Help. Undated. https://support.google.com/google-ads/answer/15910187
7. DSA upgrade to AI Max. Google Ads blog. 2026-04-15, updated 2026-06-11. https://blog.google/products/ads-commerce/dsa-upgrade-to-ai-max-2026/
8. Punctuation and symbols. Google Advertising Policies Help. Undated. https://support.google.com/adspolicy/answer/14847994
9. Editorial policy. Google Advertising Policies Help. Undated. https://support.google.com/adspolicy/answer/6021546 (with https://support.google.com/adspolicy/answer/6084196 for callouts)
10. Capitalization. Google Advertising Policies Help. Undated. https://support.google.com/adspolicy/answer/14848295
11. Creating ads and creative enhancements. OpenAI Help Center. 2026. https://help.openai.com/en/articles/20001212 and https://help.openai.com/en/articles/20001614-creative-enhancements-for-chatgpt-ads
12. Create ads for ChatGPT. OpenAI Help Center. Undated. https://help.openai.com/en/articles/20001212-create-ads-for-chatgpt
13. Call ads transition. Google Ads Help. 2026. https://support.google.com/google-ads/answer/16598240 and https://support.google.com/google-ads/answer/16619010
14. Deprecations. Google Ads API. 2026. https://developers.google.com/google-ads/api/docs/deprecations
15. Performance Max text assets. Google Ads Help. Undated. https://support.google.com/google-ads/answer/14528373
16. Demand Gen asset specs. Google Ads Help. Undated. https://support.google.com/google-ads/answer/17091672
17. Meta Ads Guide, Facebook Feed image. Meta. Undated. https://www.facebook.com/business/ads-guide/update/image
18. Ad policies. OpenAI. Page shows 2026-12 (a search result showed 2026-12-09). https://openai.com/policies/ad-policies/
19. Single image ads specifications. LinkedIn Help. Undated. https://www.linkedin.com/help/lms/answer/a426534
20. Message ads specifications. LinkedIn Help. "2 months ago". https://www.linkedin.com/help/lms/answer/a427509
21. Document ads specs. LinkedIn. Undated, search summary. https://business.linkedin.com/advertise/ads/sponsored-content/document-ads/specs
22. Text ads specs. LinkedIn. Undated, search summary. https://business.linkedin.com/advertise/ads/text-ads/specs
23. Video ad specs. Google Ads Help. Undated. https://support.google.com/google-ads/answer/17091270 and https://support.google.com/google-ads/answer/10581234
24. Shorts ads guide. Google Ads Help. Undated. https://support.google.com/google-ads/answer/16041697
25. About sitelink assets. Google Ads Help. Undated. https://support.google.com/google-ads/answer/2375416
26. About callout and structured snippet assets. Google Ads Help. Undated. https://support.google.com/google-ads/answer/6079510
27. Responsive search ads. Microsoft Advertising. Undated. https://learn.microsoft.com/en-us/advertising/guides/responsive-search-ads
28. Location insertion. Microsoft Advertising Help. Undated. https://help.ads.microsoft.com/apex/index/3/en/60099
29. Conversion Benchmark Report (41,000+ landing pages). Unbounce. 2024. https://unbounce.com/conversion-benchmark-report/
30. Facebook ad specs. Buffer. 2026. https://buffer.com/resources/facebook-ad-specs
31. Trademarks policy. Google Advertising Policies Help. Undated. https://support.google.com/adspolicy/answer/6118
32. Privacy violations and personal attributes. Meta Transparency Center. Last dated change 2024-06-26, plus an undated later entry. https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/
33. Advantage+ text and image enhancement guides (third party). 2026. https://adlio.ai/blog/advantage-plus-text-improvements and https://commonthreadco.com/blogs/coachs-corner/meta-advantage-plus-creative-image-text-rewriting-ecommerce-2026
34. Lead Gen Form fields and one-sheet. LinkedIn. Undated. https://www.linkedin.com/help/lms/answer/79852
35. Ads in AI Overviews. RankScope. November 2026. https://rankscope.ai/blog/ads-in-ai-overviews
36. AI Overview ads rollout. TechTimes. 2026-10-30. https://www.techtimes.com/articles/329731/20261030/google-begins-ai-overview-ads-rollout-more-countries-calls-these-sponsored-links.htm
37. AI Mode ad formats. AI Mode Ad Library. 2026. https://aimodeadlibrary.com/guides/ai-mode-ad-formats
38. Set up keyword insertion. Google Ads Help. Undated. https://support.google.com/google-ads/answer/6371157
39. Meta ads creatives explained. Coby Agency. 2026-11-27. https://cobyagency.com/en/2026/11/27/meta-ads-creatives-explained/
40. RSA performance study, about 20,000 accounts. Optmyzr. 2026-04-06. https://www.optmyzr.com/blog/google-rsa-performance-study/
41. Ad Strength and creative study, 22,000+ accounts. Optmyzr. 2024-09-09. https://www.optmyzr.com/blog/google-ad-strength-study/
42. Conversation ads best practices guide. LinkedIn. Undated, search summary. https://business.linkedin.com/content/dam/lem/business/en/advertise/ads/sponsored-message/conversation-ads-best-practices-guide1.pdf
