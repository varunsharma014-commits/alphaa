# Research: hooks that work now, cold outreach facts, lead data sources

Researched 2026-12-04 by web search. Every fact below carries the URL I read it on. Where I only found vendor blogs, or sources disagree, I say so. "Unverified" means I could not confirm it on a primary page.

**How to read this**

- "Official" = the platform's or regulator's own page. "Vendor" = a company that sells a tool in that space (their numbers are useful but self-interested).
- I could not open Instagram, LinkedIn or YouTube posts directly (they are not readable by a fetcher), so the "real examples" in Part 1 are lines quoted in published breakdowns, podcast and article titles, and creator studies. I did not verify view counts myself.
- **Price check needed before any of this is published:** the brief for this research says Alphaa is $299 and $599 a month with a 30-day money back. `CLAUDE.md` in this repo says Starter $99, Pro $499, Growth $799 and a different guarantee (`GUARANTEE_LINE`). None of the 60 hook lines mentions a price. One line mentions the 30-day money back and is flagged.
- This is not legal advice. The legal section quotes the law and regulator pages; have counsel confirm before sending at volume into Canada.

---

## Part 1. Hooks that are working right now

### 1a. The hook patterns that recur (15)

Sources used for the patterns: FluxNote's manual review of 500 short videos with 1M+ views from creators under 1M followers, Jan to Sep 2026 (https://fluxnote.io/blog/short-form-hook-library-500-viral-videos); OpusClip's 34,635 TikTok clips, Jan to Mar 2026 (https://www.opus.pro/blog/tiktok-hooks-that-go-viral-2026); a qualitative read of 16 top LinkedIn posts, 19 Apr to 19 May 2026 (https://dev.to/getchime/viral-linkedin-posts-patterns-april-may-2026-55df); vidIQ's Shorts hook list (https://vidiq.com/blog/post/viral-video-hooks-youtube-shorts/); and titles of pieces on AI search and local SEO that got picked up. All of these are vendor or creator analyses, not peer reviewed. An OSF preprint on 46,605 TikTok hooks concludes there is no single "magic phrase" and that tone and category norms matter (https://sciety.org/articles/activity/10.31235/osf.io/rj2mz_v1).

| # | Pattern | Real example seen (short quote + source) | Why it works | Fits our rules? |
|---|---|---|---|---|
| 1 | **"I asked the AI" test** | "I Asked ChatGPT About 47 Local Businesses" (podcast episode, 22 Oct 2026, https://podcast.ausha.co/local-seo-that-actually-works/i-asked-chatgpt-about-47-local-businesses-it-wouldn-t-recommend-19-of-them). vidIQ lists "I asked Google..." as a Shorts opener (vidiq URL above). | A small experiment the viewer can repeat on their own business. The payoff is on screen. | Yes. This is our strongest: we can show the real answer. |
| 2 | **Known but not named (the gap)** | Same episode: "It Wouldn't Recommend 19 of Them". Entrepreneur piece: visible in search "does not guarantee visibility in AI" (https://www.entrepreneur.com/building-a-business/marketing/i-studied-how-ai-recommends-local-businesses-heres-what-actually-drives-visibility). | Loss aversion with a specific, checkable gap. | Yes, if we show their own answer and never invent a count. |
| 3 | **Direct claim with a specific number** | "21 hacks to make the $20/month Claude plan enough" (3,063 reactions, dev.to/getchime URL above). FluxNote: 14% of its 500 viral openings, the largest group. | A number signals a finite, real payoff. | Only with numbers from real data. |
| 4 | **Contrarian statement** | "ChatGPT Sucks at Local SEO" (Whitespark, https://whitespark.ca/blog/chatgpt-sucks-at-local-seo). "Stop posting daily on TikTok." (FluxNote, 10%). | Breaks the expected line for the category. | Yes, when it is honest and the post proves it. |
| 5 | **"Unpopular opinion" / "Brutal truth" one-liner** | Steven Bartlett: "Unpopular opinion: Companies should ban..." (12,749 reactions, 1,156 comments, the most commented post in that set). Eric Partaker: "Brutal truth: Micromanagement is just..." (5,667). Both dev.to/getchime. | The first line creates tension and does not resolve it. | Use sparingly. No "brutal truth" label in our voice; the plain statement is enough. |
| 6 | **Admission or reversal** | "I was wrong to say AI can replace some agencies. I meant most agencies" (The Drum, 9 Jun 2026, https://www.thedrum.com/opinion/2026/06/09/rory-mcentee-i-was-wrong-to-say-ai-can-replace-some-agencies-i-meant-most-agencies). FluxNote "confessional opening", 6%. | Self-correction reads as honest, then twists. | Yes for a founder post. |
| 7 | **"I replaced X with AI. Here's what happened"** | "I replaced my marketing team with an AI agent" (https://dev.to/alex_carter_be545abbaa131/i-replaced-my-marketing-team-with-an-ai-agent-heres-what-happened-8oi). A widely shared thread claims a "$19K/month agency stack" swapped for one AI setup (https://threadreaderapp.com/scrolly/2048450821642506328). | Before and after with a result promised. | Careful. These are self-reported and one was challenged as unverifiable (https://somethinginc.com/blog/ai-agents-run-marketing-team-case-study/). Only with a real, named customer result. |
| 8 | **POV scenario** | "POV: you're 6 months into building a company..." (FluxNote, 11%, second largest). | Puts the viewer inside a moment they know. | Yes. Already one of our triggers (identity). |
| 9 | **Curiosity gap with a named thing** | "Why ChatGPT Doesn't Recommend Your Local Business (and the 30-Minute Saturday Fix)" (https://findskill.ai/blog/get-found-in-chatgpt-small-business/). FluxNote 9%. | A specific gap the reader wants closed. | Yes. Never the vague version. |
| 10 | **Experience plus data ("I studied...")** | "I studied how AI recommends local businesses" (Entrepreneur URL above, about 500 prompts in six cities). OpusClip "expert explainer" was the most common structure in its sample (2,626 clips). | Borrowed authority, earned by doing the work. | Yes: "I checked N businesses in [city]" when we really did. |
| 11 | **The reader's experience is the subject** | "Your best people don't complain. They update their resumes." (Partaker, 7,089 reactions, dev.to/getchime). | It is about the reader, not the author's credentials. | Yes. "You/your" is our first-line rule. |
| 12 | **Red flag call-out** | "'We're like a family here' is the biggest red flag" (Tim Denning, 10,881 reactions, dev.to/getchime). | A familiar phrase reframed as a warning. | Yes, e.g. a familiar agency promise reframed. No superlatives. |
| 13 | **Show the result first (demo)** | OpusClip: "Project & Product Showcase" hooks had the top average views (6,037, about 2x the lowest type). FluxNote "demonstration-first", 3%, silent visual with text at second 2. | The proof is the hook. No setup. | Yes. A screen recording of the real AI answer. |
| 14 | **List preamble** | "Three signs your business model is broken." (FluxNote, 7%). List posts drew more comments per reaction on LinkedIn (about 11% vs about 6% for narrative, dev.to/getchime, tiny sample). | Signals reading load up front. | Fine for LinkedIn. Our first-line rules ban "Here are N..." as an opener, so lead with the sign, not the count. |
| 15 | **Time-boxed fix** | "the 30-Minute Saturday Fix" (findskill URL above). vidIQ: "A simple hack to...". | Small, finite effort. | Only with a time we can stand behind. |

Patterns that perform elsewhere but break our rules: "They don't want you to know this secret" and "You've never seen anything like this" (vidIQ) are clickbait under `docs/creative-rules.md`; "Did you know..." and "How to..." are banned first lines.

What the studies agree on: curiosity gaps, a specific number, contrarian lines and fast clarity. What they do not agree on: which type is "top", because each uses its own taxonomy (FluxNote: number claims; OpusClip: showcase; one creator's 1,500-video set: curiosity gap at 34%, https://dev.to/wedgemethoddev/the-7-hook-categories-behind-every-viral-video-4771).

Useful topic facts to cite in a hook payoff (third party, cite the source on screen): BrightLocal says ChatGPT names around four businesses per local answer, Yelp shows up in 80% of ChatGPT's local answers, and business websites were 42% of citations, from a study of 200,000 local prompts (https://www.brightlocal.com/learn/local-aeo-checklist/, updated Nov 2026). The same page says 65% of small businesses say they are working on AI search visibility.

### 1b. Format facts, with sources

**Instagram / Reels**

- **What ranking weighs most:** Adam Mosseri has named watch time, likes and sends; likes count a little more for followers, sends a little more for reaching non-followers. Reported by Buffer with links to his posts (https://buffer.com/resources/instagram-algorithms/). I did not read Mosseri's posts directly. A claim that sends count "3 to 5x" likes has no official source (unverified).
- **Originality (official):** identical copies are replaced by the original in recommendations when the original is fairly new; copies can get a label linking to the original; accounts that repeatedly post others' content without materially changing it lose eligibility for recommendations; content with visible watermarks is not eligible (Instagram for Creators, 30 Apr 2024, https://creators.instagram.com/blog/recommendations-and-originality). No numeric repost threshold is on that page (the "10 times in 30 days" figure seen on blogs is unverified).
- **2026 extension:** on 30 Apr 2026 Instagram extended this from Reels to photos and carousels. Adding a watermark, changing speed, or screenshotting someone's post with credit does not make it original; adding commentary, text or voiceover that changes it can (https://techcrunch.com/2026/04/30/instagram-restricts-reach-of-content-aggregators-in-new-crackdown/).
- **Other apps' logos:** Reels carrying another app's logo (e.g. TikTok) are pushed down; your own branding is fine (Buffer, citing Instagram).
- **Reel length, studies disagree:** Socialinsider (9.77M Reels, Jan to Jun 2026): 45 to 60 seconds had the top engagement rate (0.35%) and median views; over 180 seconds was lowest (https://socialinsider.io/blog/instagram-reels-length/). Buffer (2.7M Reels): 90 seconds to 3 minutes reached 4 to 7% more people than each account's own average (Buffer URL above). Different metrics, small gaps. Safe reading: under 3 minutes for reach to non-followers; our 15 to 30 second scripts are for ads and are not contradicted, but organic explainers can run 45 to 90 seconds.
- **First 3 seconds:** Instagram is moving to "skip rate", the share who scroll past within the first 3 seconds (Metricool, https://metricool.com/instagram-reel-analytics/). Emplifi on brand Facebook Reels (19 Mar 2026, sample size not stated): speech starting in the first 3 seconds gave +11.7% 3-second retention and +24.7% 10-second retention vs music only; a person on screen in the first 3 seconds +3.6% and +10.1%, but reach was 7.4% lower (https://emplifi.io/resources/facebook-reels-data/).
- **On-screen text:** Emplifi: text helped music-based Reels (+9.8% at 30 seconds) and hurt speech-led ones (minus 6% at 10 seconds). So: a text hook on the first frame, then let the voice carry it.
- **Sound off:** Mosseri said about half of Instagram videos are watched without sound (Buffer, citing the Colin and Samir podcast). The "85% watch muted" figure is old and untraced (unverified). Either way, burn in captions and put the hook as text on frame one.
- **Hashtags:** Mosseri has said hashtags do not help reach; keywords in the caption and profile help search (Buffer).
- **Cadence:** Buffer (100,000+ users): consistent posters get nearly 5x the engagement per post of occasional ones. Socialinsider: 8 Reels a month for the smallest accounts up to 20 for the largest. Metricool's 2026 study (24.4M posts): Reels output up 35%, carousels get 9x the saves of single images (https://metricool.com/instagram-research-study/).
- **Trial reels** go to non-followers first, so a new hook can be tested without touching followers (Buffer).

**YouTube Shorts**

- I found no official 2026 YouTube guidance on hooks. The metric to watch is "Viewed vs swiped away" in Studio. Paddy Galloway's research, as cited by vidIQ, puts the best Shorts at 70 to 90% viewed (vidiq URL above). Swipe-decision timings on blogs (1.7 s, 2.3 s) are unverified.

**LinkedIn**

- **Reach is down and the feed is now interest based:** Richard van der Blom's 2026 report (1.3M posts, 50,000 creators), as he described it on Creator Science: reach down about 60% for active creators over two years, engagement down 20 to 25%, about 9% of the feed is suggested posts (https://creatorscience.com/podcast/richard-van-der-blom-2/).
- **Frequency:** van der Blom: the optimum dropped from 5 to 6 posts a week to 2 to 4. LinkedIn's own Creator Video newsletter: two to five posts a week, two of them video, is "a strong starting point" (https://www.socialmediatoday.com/news/linkedin-shares-video-creation-tips-based-on-platform-trends/821050/, 25 May 2026). Buffer (2M+ posts): 2 to 5 a week (https://buffer.com/resources/linkedin-algorithm/).
- **Format, sources disagree:** Buffer (1M+ posts): carousels earn nearly 3x the engagement of video, and video is second. Van der Blom would pick text plus image and carousels and avoid polls, video and text-only for a small schedule. LinkedIn itself is pushing video (video tab back, immersive feed expanding to Canada, UK, Australia; same socialmediatoday piece). Digiday reported creators' video impressions slumping in late 2025 (https://digiday.com/media/linkedin-algorithm-tweaks-lead-to-creators-video-views-slump/). No official ranking boost for video is documented.
- **What LinkedIn's team says to do:** lead with the most interesting part; relevance and expertise over raw engagement; hashtags are "a nice to have" (Laura Lorenzetti, quoted by Buffer).
- **Comments:** replying to comments on your own post lifts engagement about 30% (Buffer, 72,000 posts). Van der Blom: comments on other people's posts only help when on your topic; pod detection is reportedly about 97% accurate; about 80% of his first-five-minute comments are AI written (his anecdote).
- **"See more" cut:** about 210 characters on desktop, about 140 on mobile (AuthoredUp, 372,126 posts, https://authoredup.com/blog/linkedin-character-limit). First-line "lift" percentages on blogs are unverified.
- **Stay on topic:** keep about 80% of posts in one main topic so LinkedIn can categorise you (van der Blom).

### 1c. 60 original hook lines for Alphaa

Rules applied: 4 to 12 words, plain English, first person where it is me speaking, no dashes, no "best / #1", no numbers we cannot show, no promise of rankings or revenue. Glossary words: "name you", "the four AIs", "free AI check", "competitors". Every "I asked" line must be filmed with the real answer on screen.

**Business owners (30)**

1. I asked ChatGPT for a dentist in your city.
2. Here's what ChatGPT says about your business.
3. Your customers ask AI now. See its answer.
4. Four AIs, one question, your town. Watch this.
5. ChatGPT named three plumbers. Check if you're one. *(film a real answer; change the count to what it shows)*
6. Type your business name. I'll show the AI answer.
7. Ranking on Google and missing from ChatGPT.
8. AI gives one short list. See who's on it.
9. POV: a customer asks Gemini who to call.
10. See who ChatGPT names in your town today.
11. Stop guessing. Read the real AI answer.
12. I run this check on every business I meet.
13. Send this to whoever handles your marketing.
14. Before you pay for SEO, read this answer.
15. The free AI check starts with your business name.
16. Same question, four AIs. Compare the answers.
17. AI can get your hours wrong. Check yours.
18. What Perplexity reads before it names a business.
19. I write the pages AI reads. You approve them.
20. Marketing done weekly. You tap approve.
21. No AI names you yet? That's normal. Here's the plan.
22. The question your customers now ask AI.
23. Watch me ask Claude for a roofer in Ottawa.
24. Screenshots, not promises. Here's the AI answer.
25. For the owner who has no time for marketing.
26. I answer your reviews while you run the shop.
27. I check the four AIs every week. You see it.
28. Try it for 30 days. Money back if not. *(only if the 30-day money back is the live offer; it differs from `GUARANTEE_LINE`)*
29. Agency retainer, or an agent that shows its work.
30. Search your business the way customers now do.

**Agency owners and web designers (15)**

31. Your clients will ask about ChatGPT. Have the answer.
32. Show a prospect their AI answer in the pitch.
33. Add AI search to your retainer without hiring.
34. Open the pitch with their real AI answer.
35. You build the site. I keep AI reading it.
36. Web designers, here's a monthly service to add.
37. Stop selling rankings. Show the AI answer instead.
38. One screenshot starts the AI search conversation.
39. Your client asked about GEO. Send them this.
40. I do the weekly work. You keep the client.
41. Run the free AI check on your top client.
42. For agencies with more clients than writers.
43. Local SEO clients now ask a second question.
44. Partner with an agent, not another freelancer.
45. POV: the client forwards you a ChatGPT answer.

**Affiliates and creators, for their audiences (15)**

Lines 49 and 55 are only true if the creator really did it.

46. I asked four AIs about my favourite café.
47. Test your own business in ChatGPT with me.
48. This free check shows what AI says about you.
49. I ran my followers' businesses through four AIs.
50. Drop your business name. I'll show the AI answer.
51. A tool I'd show any shop owner.
52. Reacting to what ChatGPT says about local businesses.
53. Small business owners, run this check tonight.
54. Google isn't the only place customers ask now.
55. I let an AI agent run a week of marketing.
56. Here's the AI answer for a bakery near me.
57. Your audience owns businesses. Show them this check.
58. Share one link. Owners see their AI answer.
59. The honest version of "AI does your marketing".
60. Screen recording, one question, four AIs. No script.

---

## Part 2. Cold outreach facts for 2026

### 2a. Mailbox provider rules

| | Gmail (official) | Yahoo (official) | Outlook.com consumer (official) |
|---|---|---|---|
| Source | https://support.google.com/a/answer/81126 and FAQ https://support.google.com/mail/answer/14229414 | https://senders.yahooinc.com/best-practices/ | https://techcommunity.microsoft.com/blog/microsoftdefenderforoffice365blog/strengthening-email-ecosystem-outlook%E2%80%99s-new-requirements-for-high%E2%80%90volume-senders/4399730 |
| All senders | SPF or DKIM, valid forward and reverse DNS, TLS, RFC 5322 format, spam rate under 0.3% | SPF or DKIM, spam rate under 0.3% | (rules below are for high volume) |
| "Bulk" threshold | Close to 5,000 messages to personal Gmail accounts in 24 hours, counted per primary domain. Once bulk, always bulk | Bulk senders (Yahoo does not fix a number on that page; third parties say 5,000, unverified) | Domains sending more than 5,000 a day to hotmail.com, live.com, outlook.com |
| Authentication for bulk | SPF and DKIM, plus DMARC (p=none is enough), From domain aligned with SPF or DKIM | SPF and DKIM, DMARC p=none or stricter and it must pass, From aligned with SPF or DKIM | SPF pass, DKIM pass, DMARC at least p=none aligned with SPF or DKIM |
| Unsubscribe | One-click (List-Unsubscribe + List-Unsubscribe-Post, RFC 8058) on marketing and subscribed mail, plus a visible link in the body. Postmaster Tools flags requests not honoured within 48 hours | One-click header on marketing mail (RFC 8058 POST recommended, mailto accepted), visible link, honour within 2 days | A clear, working opt-out is recommended |
| Complaint rate | Keep under 0.10%; never reach 0.30%. Above 0.3% you lose eligibility for mitigation | Under 0.3% | Not stated |
| Enforcement | Since Feb 2024; from Nov 2025 Gmail ramped up to temporary and permanent rejections of non-compliant mail (Google FAQ) | Since 2024 | Junk from 5 May 2025; rejection with error 550 5.7.515 (the page is inconsistent on the reject date) |

What this means for us: cold email at our scale will not hit the 5,000-a-day bulk line per domain, but the "all senders" rules and the 0.3% complaint ceiling apply to everyone, and Gmail counts every mailbox on the same primary domain together. Set up SPF, DKIM and DMARC on every sending domain anyway, and include a one-line opt-out in every email.

### 2b. Volume per inbox, warm-up, tool prices

| Tool | What it recommends | Source | Current price |
|---|---|---|---|
| **Instantly** | 30 campaign emails a day per inbox; scale by adding inboxes. New domains start at 5 to 10 a day and ramp over 4 to 6 weeks; warm inboxes at least 2 to 3 weeks before sending; keep warm-up on; bounce under 2% (a second Instantly page says under 1%). | https://instantly.ai/cold-email-benchmark-report-2026 and https://www.instantly.ai/blog/warmup-plan-for-ai-reply-agent/ (Instantly's blog, not its help center) | Outreach: Growth $47/mo (5,000 emails, 1,000 contacts), Hypergrowth $107/mo (125,000 emails, 25,000 contacts), Lightspeed $358/mo. Lead credits sold separately: $47/mo for 1,500 to 2,000, $97/mo for 5,000 to 7,500. About 20% less billed yearly. https://instantly.ai/pricing (the page's own labels are inconsistent in places) |
| **Smartlead** | At most 50 cold emails a day per mailbox, only for mailboxes with a clean bounce history; under about 500 a day per sending domain; add domains to go higher; do not ramp 0 to 50 in week one. Warm-up length not stated. | https://smartlead.ai/blog/how-many-cold-emails-per-day (dated 3 Dec 2026) | Base $39/mo (2,000 active leads, 6,000 emails), Pro $94/mo (30,000 leads, 90,000 emails), Unlimited Smart $174/mo, Prime $379/mo. Unlimited mailboxes on all plans. Mailboxes via partners from $4.50 each a month, domains $13 a year. https://www.smartlead.ai/pricing |
| **Lemlist** | Strictest. Warm-up about 40 days of ramp plus 14 days hold, with a warm-up score of 90+ before any campaign. Then 10 to 15 a day, add 5 a week, cap at 25 to 30 campaign emails a day. Warm-up plus campaigns never above 50 a day per mailbox. A domain under one month old: 100 a day across all its mailboxes. | https://help.lemlist.com/en/articles/4508367-understand-sending-limits-in-lemlist (official help) | Email $69/user/mo ($55 billed yearly), Multichannel with LinkedIn steps $109 ($87 yearly). https://www.lemlist.com/pricing |

Independent data point: Hunter's 31M-email study found reply rates peaked at 20 to 49 emails per account per day (5.7%), custom domains 5.2% vs freemail 2.5%, Google Workspace 5.9% vs Microsoft 365 just over 4% (https://hunter.io/the-state-of-cold-email).

Planning number: 25 to 30 cold emails per inbox per day, 2 to 3 inboxes per sending domain, sending domains separate from alphaa.app, 3 to 6 weeks of warm-up. The three vendors differ (30, 50, 25 to 30), so take the low end.

### 2c. Reply-rate benchmarks (all vendor data; definitions differ)

| Source | Sample | Reply rate | Notes |
|---|---|---|---|
| Instantly 2026 report | "billions" of emails, 1 Jan to 18 Dec 2025 | 3.43% average; top quartile 5.5%+; top 10% 10.7%+ | Replies divided by emails sent. https://instantly.ai/cold-email-benchmark-report-2026 |
| Hunter State of Cold Email | 31M emails sent in 2025 | 4.5% per sequence; sales 3%, marketing 6.2% | 30% open, 1.6% unsubscribe, 3.6% bounce. https://hunter.io/the-state-of-cold-email |
| Saleshandy | 30.31M emails, Jan to Jun 2026 | 4.5% average; positive replies 3 to 5% of delivered (their definition) | https://saleshandy.com/blog/cold-email-statistics/ (read via search summary) |
| Belkins 2026 | 7.5M+ emails | Step 1 reply rate 0.59% per email sent; follow-ups make up 58.6% of all replies | They changed the method this year (replies over sends, not over opens), so do not compare with their 2025 "8.4%". https://belkins.io/blog/sales-follow-up-statistics |
| Positive replies | | About 2.2% positive on about 10% replies for top agency senders (SmartReach, https://smartreach.io/reports/state-of-cold-email/); another analysis found only 14.1% of replies positive, about 0.64% of sends (Sales.co, Feb 2026, via search summary, unverified) | No agreed definition |

Honest planning range: 3 to 5% total replies, and roughly 0.5 to 2% positive replies, on a clean, well-targeted list. Anything higher needs tight targeting.

**Subject lines (sources disagree)**

- Belkins (5.5M emails sent in 2024): 2 to 4 words had the top open rate (46%); personalised subjects 46% vs 35% opens and 7% vs 3% replies; numbers did not help; "now / ASAP" urgency hurt (https://belkins.io/blog/b2b-cold-email-subject-line-statistics).
- Hunter (2025 sends): 5 to 6 words best for replies; "Quick question" patterns underperformed (2.5% vs 2.9%); two personal details in the subject lifted opens to 40.2%.
- Reply.io: reply rate falls at 5 or more words (https://reply.io/reply-research-subject-lines/, via search summary).
- Common ground: short, specific, personal, no urgency words. 2 to 6 words.

**Length and copy**

- Instantly: the best campaigns keep the first email under 80 words.
- Gong: 100 words or fewer, 3 to 4 sentences (https://www.gong.io/resources/labs/does-cold-email-even-work-any-more-heres-what-the-data-says/, via search summary).
- Hunter: 61 to 80 words and 181 to 200 words both did well; no open tracking 7.4% replies vs 4.4% with tracking; hand-edited 5.2% vs 4.4% automated; images, emoji and day of week made no measurable difference.
- Hunter's survey of decision makers: 69% are bothered by AI-written email unless it feels human; 65% name "too salesy" and 61% "irrelevant" as why cold emails fail; 50.5% prefer LinkedIn for outreach vs 25% email.
- Hunter: sequences to 21 to 50 people got 6.2% replies vs 2.4% for 500+; 1 to 2 people per company 5.1% vs 3.5% for 3+.

**Follow-ups (sources disagree on how many)**

- Instantly: 4 to 7 steps, 3 to 4 days apart; 58% of replies come from step one; a step 2 written as a reply to the first beats a formal reminder by about 30%; Tuesday and Wednesday replies peak.
- Hunter: three messages in total was the best length (6.8% total replies vs 3.3% for one); last year's peak was four.
- Belkins 2026: follow-ups bring most replies in total, step 3 matters most for booked meetings.
- Planning number: 3 to 4 emails over about two weeks, then stop.

### 2d. Legal

**United States, CAN-SPAM (FTC guide: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)**

- It covers B2B: "The law makes no exception for business-to-business email."
- It is opt-out based: the FTC's list has no prior-consent requirement. The requirements:
  1. Accurate From, To, Reply-To and routing information.
  2. A subject line that reflects the content.
  3. Identify the message as an ad (clearly and conspicuously).
  4. A valid physical postal address.
  5. A clear way to opt out of future email.
  6. Honour opt-outs within 10 business days; the opt-out must work for at least 30 days after sending; no fee and no extra steps.
  7. You stay responsible for anyone you hire to send for you.
- Penalty: up to $53,088 per violating email (figure on the FTC page; it is adjusted for inflation).
- Not researched: individual state laws.

**Canada, CASL (the Act: https://laws-lois.justice.gc.ca/eng/acts/E-1.6/FullText.html)**

- It is consent based. Section 6(1): no commercial electronic message unless the recipient consented, "express or implied", and the message meets the form rules.
- **When a cold B2B email is allowed without express consent.** Section 10(9)(b), "conspicuous publication": consent is implied when all three hold:
  1. the recipient has conspicuously published their address, or caused it to be published;
  2. the publication has no statement that they do not want unsolicited commercial messages;
  3. the message is relevant to the person's business, role, functions or duties.
  Section 10(9)(c) covers an address the person gave you (e.g. a business card) on the same conditions.
- **How strictly this is read.** The CRTC held that conspicuous publication is "a higher standard than the simple public availability" of an address, and the Federal Court of Appeal (CompuFinder) requires the sender to show how the recipient published the address and why the message is relevant to their role; addresses from third-party lists are hard to defend (Bennett Jones, https://www.bennettjones.com/Insights/Blogs/2016/11/CRTC-Assesses-Conspicuous-Publication-Basis-of-Implied-Consent-in-CASL-Enforcement-Decision; Torys, https://www.torys.com/en/our-latest-thinking/publications/2020/06/fca-confirms-casl-is-constitutional-but-limits-business-communications-exemption). The CRTC's own guidance page (https://crtc.gc.ca/eng/com500/guide.htm) refused my fetch; I read it only through search summaries.
- **Burden of proof.** Section 13: whoever claims consent "has the onus of proving it". Keep, per contact: the URL where the address was published, the date, a screenshot, and the role.
- **The B2B exemption is narrow.** Regulations SOR/2013-221 s. 3(a)(ii): exempt only when the two organisations "have a relationship" and the message concerns the recipient organisation's activities. A cold email has no relationship, so this does not help. Referrals (s. 4): the first message after a referral is exempt if the referrer has a relationship with both sides and the email gives the referrer's full name (https://laws-lois.justice.gc.ca/eng/regulations/SOR-2013-221/FullText.html).
- **What every message must contain** (Act s. 6(2), CRTC regulations SOR/2012-36 s. 2 and 3, https://laws-lois.justice.gc.ca/eng/regulations/SOR-2012-36/FullText.html): the sender's name (and the name of anyone it is sent on behalf of), a mailing address, and a phone number, email or web address, valid for at least 60 days after sending; set out "clearly and prominently".
- **Unsubscribe** (s. 11): free, by the same means or a link, "readily performed", valid 60 days, honoured within 10 business days with no further action by the person.
- **Penalties** (s. 20(4)): up to $1,000,000 per violation for an individual and $10,000,000 for any other person. The private right of action is not in force (shown as not in force on the Justice Laws page; I did not research its history).
- Practical reading for us: emailing a Canadian owner at an address printed on their own website, about marketing for that business, with full identification and a working unsubscribe, fits s. 10(9)(b). An address bought from a database, or a personal Gmail not published by the business, does not clearly fit.

### 2e. LinkedIn limits and automation

- **Official numbers are few.** LinkedIn's help page gives: a 30,000 first-degree connection cap; up to three weeks before you can re-invite someone after withdrawing; restrictions that usually lift within a week, and up to a month when too many invitations are outstanding. It gives no weekly number. Triggers: many invitations in a short time, invitations ignored or marked as spam, suspected automation (https://www.linkedin.com/help/linkedin/answer/4800).
- **Personalised notes:** free accounts get five personalised invitation notes a month; Premium is unlimited (LinkedIn help, as quoted in search results; I did not open the page).
- **Weekly connection requests (vendor-observed, not official):** about 100 per rolling 7 days for most accounts, 100 to 200 with a strong account, 150 to 200 claimed for Sales Navigator (https://phantombuster.com/blog/social-selling/linkedin-connection-request-limit/, https://evaboot.com/blog/how-many-connection-requests-send-on-linkedin). Vendors suggest 15 to 20 a day.
- **Messages (vendor estimates, unverified):** roughly 100 a week to first-degree connections on a free account and about 150 on paid; LinkedIn watches patterns and response rather than a fixed daily cap (https://phantombuster.com/blog/social-selling/how-many-messages-can-you-send-on-linkedin/). InMail: none on free, about 50 a month on Sales Navigator.
- **Automation (official):** LinkedIn does not permit "any third party software, including 'crawlers', bots, browser plug-ins, or browser extensions" that scrape or automate activity; accounts risk being "restricted or shut down" (https://www.linkedin.com/help/linkedin/answer/a1341387). That covers Lemlist's LinkedIn steps and every similar tool, whatever the vendor says about safety. Repeated suspensions can become permanent (help page 4800).
- Safe plan: connection requests and DMs sent by a person, under about 80 a week per account, comments written by a person.

### 2f. Instagram comment and DM automation

- **What Meta's API allows (official):** an app can message a person only after that person messaged the account first; the standard window to reply is 24 hours; a human-agent tag extends it to 7 days (https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api/). So "comment a word, get a DM" flows through an approved tool on the official API are supported, and cold DMs through the API are not possible.
- **Rate limits:** the page I read lists none. The "200 automated DMs an hour" figure on blogs is disputed; one source citing Meta's docs gives 750 private replies an hour (https://www.blotato.com/blog/instagram-dm-limits). Unverified.
- **What gets accounts restricted (secondary sources; I could not open Instagram's Terms page):** tools that log in as you outside the official API to like, follow, comment or DM in bulk; mass cold DMs with the same text; aggressive automated public comments; too many automated messages too fast (ManyChat, https://manychat.com/blog/instagram-dm-automation-rules/; Metricool, https://metricool.com/is-instagram-dm-automation-safe-rules-limits-and-best-practices/). Instagram has removed inauthentic likes, follows and comments from third-party apps since 2018 (https://techcrunch.com/2018/11/19/instagram-fake-followers/). Daily action "limits" quoted on blogs are not published by Instagram.
- Safe plan: comments by hand; DMs only as replies or comment-triggered flows on the official API; no cold DM tool.

---

## Part 3. Lead data sources

Target: owners of US and Canadian local businesses and small agencies.

| Source | What it returns | Price | Rough cost per 1,000 | Fit | Source |
|---|---|---|---|---|---|
| **Outscraper** (Google Maps) | Business name, category, address, phone, website, rating, reviews. Add-on scraper reads emails, phones and social links off each website. | First 500 free, then $3 per 1,000 businesses (to 100,000), $1 after. Emails & Contacts $3 per 1,000 domains. Its own email verifier $3 per 1,000. | About $6 per 1,000 businesses with website emails, about $9 verified. Not every business yields an email, so cost per usable email is higher. | Best for local businesses. Emails come from the business's own site, which is also the evidence CASL asks for. Often generic (info@), owner name not guaranteed. | https://outscraper.com/pricing/ (official; field list not on the page) |
| **Apollo** | Named people with title, work email, phone, company, LinkedIn. Strong for agencies and firms with staff on LinkedIn; thin for one-person local shops. | Official page showed no prices to my fetch. Secondary: Basic $49/seat/mo billed yearly (about 2,500 credits a month), Professional $79; 1 credit per email, 8 per mobile. | About $20 per 1,000 emails on Basic (secondary, unverified). | Best for agency owners and web designers. Database addresses are weaker evidence for CASL. | https://www.apollo.io/pricing and https://snov.io/blog/apollo-io-pricing/ |
| **Hunter** | Emails by domain or name, with confidence and sources (the public pages where the address was found); verifier built in. | Starter $49/mo (2,000 credits), Growth $149 (10,000), Scale $299 (25,000); about 30% less yearly. 1 credit per found email, 0.5 per verification. | $24.50 down to $12 per 1,000 found emails. | Good second step after Google Maps: feed it the domains. The "sources" list helps prove publication. | https://hunter.io/pricing (official) |
| **Snov.io** | Email finder by domain or name, verifier, LinkedIn prospecting, sending. | Starter $39/mo (1,000 credits), Pro S $99 (5,000), Pro M $189 (20,000), Pro L $369 (50,000); 25% off yearly. 1 credit per prospect or verification. | $39 down to about $7.40 per 1,000. | Cheap at volume, same use as Hunter. | https://snov.io/pricing (official) |
| **Clay** | Not a database. A workflow table that pulls from many providers and enriches with AI. | The page is inconsistent: Launch shown from $60 and also $167 and $185 a month; Growth from $205 and also $446 and $495. CRM and HTTP API only on Growth and up. | Depends on the providers used. Unverified. | Worth it only once the simpler stack is limiting. Check the price in the app. | https://www.clay.com/pricing |
| **Instantly lead credits** | B2B contact database (450M+ claimed) inside the sending tool. | $47/mo for 1,500 to 2,000 credits, $97/mo for 5,000 to 7,500. | About $13 to $31 per 1,000. | Convenient if we send with Instantly. Same CASL caveat as Apollo. | https://instantly.ai/pricing |
| **D7 Lead Finder** | Local business lists by keyword and city: name, phone, website, email where found, social links. | Secondary only (official page gave a 404): Starter about $44.99/mo, Agency about $54.99, Professional about $119.99, limited by searches per day. Sources disagree. | Unverified. | Simple, older data. Outscraper is clearer on price. | https://prospeo.io/s/d7-lead-finder-pricing-reviews-pros-and-cons |
| ZoomInfo-lite tools (Lusha, UpLead, Seamless, RocketReach) | Named contacts, like Apollo. | Not researched (my one search returned nothing usable; RocketReach "from $33/mo" is a third-party figure). | Unverified. | Not needed for a first test. | |

**Email verification**

| Tool | Price | Per 1,000 | Source |
|---|---|---|---|
| **MillionVerifier** | $89 for 50,000; $449 for 1,000,000; credits never expire. 10,000 for $37 to $39 (secondary). | $1.78 at 50,000; $0.45 at 1M | https://www.millionverifier.com/ (official) |
| **ZeroBounce** | Pay as you go from $39 for 2,000. Subscription $99/mo ($79 yearly) with 10,000 credits a month; 100 free a month. 10,000 pay-as-you-go: $64 in one source, $129 in another (they conflict). | $19.50 at 2,000 | https://www.zerobounce.net/email-validation-pricing (official) |
| **NeverBounce** | Official page refused my fetch. Secondary: 10,000 for $50 to $80. | $5 to $8 (unverified) | https://puzzleinbox.com/blog/neverbounce-pricing-guide, https://mailfloss.com/neverbounce-pricing/ |
| Outscraper verifier | $3 per 1,000 | $3 | https://outscraper.com/pricing/ |
| Hunter verifier | 0.5 credit each | $6 to $12 | https://hunter.io/pricing |

**Cheapest sound stack for a first 5,000 local businesses:** Outscraper Google Maps plus its Emails & Contacts scraper (about $30), MillionVerifier (the 50,000 pack at $89, or the 10,000 pack), and keep each business's website URL as the publication record. For agencies and designers: Apollo or Hunter by domain. Keep bounce under 2% (Instantly) and remember Hunter's average bounce was 3.6%, so verify everything.

---

## What I could not verify

- Mosseri's own posts and Instagram's Terms of Use text (read through Buffer, TechCrunch and vendor blogs).
- Any numeric Instagram action limit, and any official LinkedIn weekly invitation or message number.
- The CRTC's implied-consent guidance page (403), read only through law-firm summaries.
- Apollo, NeverBounce, D7 and Clay prices on their own pages.
- View counts for any short video; no topic-specific Reel on AI search could be opened and checked.
- Yahoo's exact bulk threshold; Microsoft's reject date.
