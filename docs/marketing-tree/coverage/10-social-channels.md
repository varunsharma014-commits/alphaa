# Guide 10: Content for each social channel

Researched 2026-12-21. Covers ranking, formats, specs, post structure, timing, AI rules, AI search and metrics for each channel. Skips the shared social task lists (`04-social-video-community.md`), creator video research (`research/social-content-creators.md`), hooks (guide 09) and image design (guide 11).

**Labels.** [P] platform says it. [S] study with a named sample. [T] vendor or practitioner claim. [J] our judgment. Numbers in brackets point to Sources. "(search)" means we saw it in a search result summary and did not open the page. Vendor studies show correlation, not cause.

## 1. The short version

- Every large platform now pushes down copied, low-effort or automated content. Original photos, real numbers and your own point of view are the safest plan. [P1][P9][P25]
- LinkedIn: a personal profile usually out-reaches a company page. The size of the gap is uncertain (about 1.5x to 10x). [T49]
- LinkedIn: documents (PDF carousels) and single images beat plain text on profiles. Reshares are worst. [S3]
- Instagram: carousels earn the most engagement, Reels the most reach. [S4]
- Instagram: our rule is 3 hashtags at most. The platform itself now stops at 5. [T12]
- Instagram now applies its originality rule to photos and carousels too (since April 2026). [P9]
- Instagram and YouTube require a label on realistic AI content. Instagram says unlabeled posts lose recommendation to new people. [T11][P27]
- Facebook is testing a cap of 2 link posts a month for Pages that do not pay. It is a test, not a rule. Do not build a plan on Page links. [T18][T19]
- Google Business Profile: no hashtags, no phone number in the text, use the button. Posts archive after 6 months unless dated. [P31]
- Replying to comments goes with higher engagement on every platform Buffer checked. [S4]
- Best-time charts disagree. Start from a sensible default, then use your own data after about 6 to 10 posts. [J]
- AI search cites Reddit, YouTube and LinkedIn most among social sites. The share is small and differs a lot by engine. [S44][S45][S47]
- A small business should run 2 or 3 channels well, not 8 badly. [J]

## 2. Rules for all channels

| Rule | Detail |
|---|---|
| Image | One image per post by default. Headline 4 to 5 words. Nothing longer on the image. The picture must show what the headline says, never only words on a color. Carousels are the exception. (Owner rule) |
| Speed | A reader gets the point in 2 seconds. (Owner rule) |
| Self-contained | The post makes sense without clicking. [J] |
| Truth | Real numbers only. No "best", "#1", "guaranteed", fake urgency, fake reviews, stock or web images, or AI people. (Owner rule) |
| CTA | One per post. Every ad has one. Organic posts ask for one small action. [J] |
| First line | Name the reader's problem or the result. See guide 09. |
| Image design | See guide 11. |
| Hashtags | A topic label, not a reach trick. [J] |
| Links | Put the value in the post. A link is for people who already want more. [J] |
| Alt text | Say what is in the picture, in one plain sentence. Not the headline repeated. [J] |
| Track | UTM on every link (`src/lib/utm.ts`). Compare each post to your own median, not to an industry average. [J] |

**Vanity vs useful metrics** [J]

| Look at | Why |
|---|---|
| Sends or shares per person reached | Strongest sign the content is worth passing on |
| Saves | Useful content |
| Comments with real words | Conversations, sales chances |
| Profile visits, link clicks, DMs, calls, direction requests, bookings | Business results |
| Follower change per month | Growth |

Likes and raw views are context only.

**Engagement rate warning.** Vendors divide by different things (followers, reach, impressions, or a platform's own number). Buffer reports about 5.5% for Instagram and Socialinsider about 0.48% for 2025. [S4][S5] Never compare your number with a benchmark unless the formula matches. [J]

## 3. LinkedIn: personal profile

### 3.1 How ranking works (2026)

- LinkedIn moved to a new generation of recommendation models. It ranks using your industry, skills, experience, location and past engagement, and shows posts from outside your network. [P1]
- It says it will show less repetitive low-value posts, engagement bait ("comment to agree"), recycled or click-driven posts, and videos that do not match the text. [P1]
- It acts against comment automation, engagement pods and unapproved third-party tools. [P1]
- A LinkedIn editorial VP said reach will be limited for content that reads as AI-made with no real point of view, and for automated comments. AI help is still fine if the voice is yours. How they detect it was not stated. [P2]
- Names like "360Brew" come from marketers. Do not plan around them. [J]

### 3.2 Formats

AuthoredUp, personal profiles only, 3M+ posts, March 2025 to February 2026. Each number compares a post with that profile's own median. [S3]

| Format | Reach | Engagement | Share of posts | Use it for |
|---|---|---|---|---|
| Document (PDF) | 1.39x | 1.30x | 4.88% | Checklists, step guides, before and after |
| Image | 1.20x | 1.33x | 57.16% | One lesson, one real photo |
| Poll | 1.78x | 0.37x | 1.16% | Rare. Reach without real interest |
| Text | 1.07x | 0.78x | 11.59% | A short story with a lesson |
| Video | 0.86x | 0.93x | 10.61% | Video reach fell 36% year on year |
| Article | 0.69x | 0.44x | 6.00% | Search and AI citations, not feed reach |
| Reshare | 0.29x | 0.22x | 7.69% | Avoid |

- Video of 3 minutes or more: 1.21x reach. Under 30 seconds: 0.96x. Sample 36,946 posts. [S3]
- Text of 1,000+ characters: 1.18x reach. Under 300: 0.88x. 20+ sentences: 1.14x. Under 5 sentences: 0.64x. [S3]
- Portrait images had a higher median engagement rate (2.83%) than square (2.54%) or landscape (2.14%), 368,489 posts. [S3]
- Buffer (52M+ posts, all platforms) also puts carousels far ahead on LinkedIn: 21.77% median vs video 7.35%, image 6.52%, link 3.81%, text 3.18%. [S4]
- Stories: we found no current LinkedIn story format. Live: not researched. Newsletter: not verified.
- **Conflict:** our writer asks for 60 to 140 words on LinkedIn (`docs/creative-rules.md` line 115). The data favors longer text (1,000+ characters). Keep the owner's short rule as default. Allow a longer "story" variant and measure it. [J]

### 3.3 Specs

| Item | Value |
|---|---|
| Post text | 3,000 characters [P8](search) |
| Cut before "see more" | About 210 desktop, about 140 to 210 mobile. Not official. [T51] |
| Video | Up to 15 min desktop, 10 min mobile (Pages guide says 10); 75 KB to 5 GB; 256x144 to 4096x2304 [P7](search) |
| Document | 100 MB, 300 pages in the ad specs [P8](search). Organic limit not confirmed |
| Article | 125,000 characters [P8](search) |
| Image to make | 1200x1500 portrait. The app makes 1200x675 for LinkedIn today (see section 17) [J] |
| AI labels | LinkedIn shows content credentials (C2PA) when the file carries them (`research/social-content-creators.md`) |

### 3.4 Post structure

1. Line 1 (under 12 words): the result or problem. It must stand alone above "see more".
2. Line 2: why the reader should care. One concrete detail.
3. Body: 2 to 3 short paragraphs of full sentences. No one-word lines.
4. Proof: one real number, date or example.
5. Close: one question a real customer could answer, or one next step.
6. Hashtags: 0 to 3 at the end. [J] We found no hashtag data.
7. Links: LinkedIn link posts and links are widely reported to reach less; AuthoredUp suggests the first comment. [T3] Buffer link posts (3.81%) trail image and carousel. [S4] LinkedIn has not confirmed a fixed penalty. [J] If the link is the point, post it and accept lower reach.
8. Keywords: use the words buyers search, in the first 2 lines and your headline. [J]
9. Tags: only people who took part.
10. Alt text: add it on every image.

**Good skeleton**
> Your [service] quote should not take 4 days.
> Most delays come from one missing detail: [detail].
> We now ask for it on the first call. Quotes went from [real number] to [real number] days.
> What slows yours down?

**Bad skeleton**
> I'm humbled.
> Big news.
> Huge.
> Comment "YES" if you agree. Tag 5 friends. #success #business #growth #hustle #motivation

### 3.5 Frequency, times, comments

- Median engagement rate and impressions by posts per week: 1 post 2.40% / 679; 2 to 3: 2.58% / 741; 4 to 5: 2.60% / 870; 6 to 7: 2.54% / 959; 8+: 1.79% / 586. [S3] Aim for 2 to 3. [J]
- Times: Buffer says weekdays 3 to 8 p.m., Wednesday 4 p.m. best. [S4] The app default is mornings and noon, Monday to Thursday (`src/lib/calendar/best-time.ts`). The two disagree. Test both. [J]
- Reply within a few hours while the post is live. Buffer found 30% higher engagement when authors reply. [S4] Answer with a real sentence, then a question. No auto-comments. [P1]
- Comment on other people's posts by hand. Automated comments are limited. [P2]

### 3.6 Topics, demotion, metrics, plan

- AuthoredUp topic reach: LinkedIn content 1.61x, HR and jobs 1.54x, politics 1.36x; sustainability 0.70x, wellbeing 0.80x, general business 0.81x. [S3] Do not chase politics. [J]
- Demoted: bait, pods, automation, recycled or generic AI text, mismatched video. [P1][P2]
- Benchmarks: median engagement rate is highest at 1,001 to 5,000 followers (2.68%), lowest at 100,001+ (1.53%), 372,812 posts, September 2025 to February 2026. Under 5K, images lead; 20K+, documents lead. [S3]
- Weekly plan: Tue image post (lesson), Thu document (checklist), 10 minutes of real comments on 3 weekdays. [J]

## 4. LinkedIn: company page

| Point | What we know |
|---|---|
| Ranking | Same feed systems; the March 2026 rules apply to pages [P1][J] |
| Reach | Pages reach less. Estimates: about 1.5x (median impressions 1,006 vs 659) up to 5 to 10x. One sample: page reach fell from 2.8% of followers per post in 2024 to 1.6% by mid-2026. Vendor data, mixed quality. [T49] |
| Under 5,000 followers | One B2B study (5,654 posts) found similar engagement per post between small profiles and pages [T49] |
| Best content | Proof: real work, hiring, customer results with permission, short documents [J] |
| Weak content | Holiday greetings, reshared news, award spam [J] |
| Frequency | 1 to 2 a week. Consistency over volume [J] |
| CTA button | Set the page button to your real action (Visit website, Contact) [J] |
| App support | Posts text or one image with `linkedin_pages` (`providers/linkedin.ts`) |
| Invite cap | Page invites are reported cut to 50 a month per page (seen in the product, Dec 2026). Do not rely on invites [J] |

**Good:** "[Trade] in [city]: how we fixed [problem] in [real number] hours." Photo of the real job.
**Bad:** "We're excited to announce our passion for excellence!" with a stock handshake.

**Role split** [J]: the owner's profile carries opinions and stories. The page carries proof and offers. The owner does not reshare the page post (reshare is 0.29x reach [S3]); write a new post instead.

## 5. Instagram

### 5.1 How ranking works

- Separate ranking for Feed, Stories, Explore and Reels. Creator-facing signals named by Instagram's head include watch time, likes per reach and sends per reach (January 2025). Sends matter most for reaching new people. This rests on `research/social-content-creators.md`; not re-checked here.
- Originality: since April 30, 2026, photos and carousels count too (Reels since 2024). Accounts that mostly post unoriginal content are not recommended. Followers still see posts. Borders, watermarks, subtitles or credit lines do not make it original. New on-image text, new information or a real remix does. Eligibility returns when a large share of the last 30 days is original. Check Account Status and appeal. [P9][T10]

### 5.2 Formats

| Format | Data | Use it for |
|---|---|---|
| Carousel | Engagement by reach 6.90% [S4] | Saves: steps, price factors, before and after |
| Single image | 4.44% [S4] | One clear message |
| Reel | 3.31%, but 1.36x the reach of carousels and 2.25x images [S4] | Finding new people |
| Story | Disappears in 24 hours; API cannot add link or poll stickers [P14] | Daily proof, polls in app |
| Live | Not researched | Q&A if you have an audience |
| Trial reel | API supports showing a reel to non-followers first, then graduating it [P14] | Testing new angles |

Socialinsider: Reels engagement rate 0.80% at 1K to 5K followers down to 0.40% above 100K. [S5](search; exact page not confirmed)

### 5.3 Specs [P13][P14]

| Item | Value |
|---|---|
| Caption | 2,200 characters; about 125 show before "more" (observed, not official) [T51] |
| Hashtags | 5 per post (announced December 2025) [T12]. The API docs still say 30, and an old help page too. We use 3 at most (`docs/creative-rules.md`). |
| Feed image | JPEG only via API; 8 MB; aspect 4:5 to 1.91:1; width 320 to 1440 px |
| Make | 1080x1350 (4:5) [J] |
| Carousel | Up to 20 items; all cropped to the first slide's shape; Reels not allowed inside |
| Reel | MP4 or MOV, H.264/HEVC, 23 to 60 fps, 9:16 best, 3 s to 15 min, 300 MB |
| Story | 9:16; video 3 to 60 s, 100 MB |
| Alt text | Up to 1,000 characters, images and carousel slides only |
| AI flag | `is_ai_generated` field in the API (not on carousel slides) |
| Collaborators | Up to 3 |
| API publish limit | 100 or 50 per 24 hours (the docs contradict themselves) |

**Safe zones.** Official figure is for ads: keep about 14% top, 35% bottom, 6% each side clear on 9:16. [P22](search) Use it for organic too. [J]

### 5.4 Post structure

1. Line 1: the outcome or question, under 125 characters.
2. 2 to 4 short lines with one useful takeaway.
3. CTA: "Save this" or "Send this to someone who [need]". Honest, once.
4. Link: captions are not a link channel. Say "link in bio" and set the bio. [J]
5. Up to 3 specific hashtags: service, city, problem.
6. Keywords: put the service and city in the caption and profile name field. [J]
7. Alt text on every image.
8. First comment: nothing important there. [J]

**Good**
> Why your [problem] keeps coming back.
> Cause 1: [detail]. Cause 2: [detail].
> Check [one thing] tonight.
> Save this before [season].
> #[service] #[city][service] #[problem]

**Bad**
> Check out our AMAZING deals!!! Link in bio. Follow for more. #love #instagood #viral #fyp (15 more)

### 5.5 Frequency, times, comments, search

- Plan 3 posts and a few stories a week. Higher frequency adds followers but lowers reach per post. [S4] [J]
- Times: Buffer's cross-platform report says weekdays 6 to 9 p.m., Thursday 9 a.m. peak (the two look odd together). Its Instagram-only study (9.6M posts) says Thursday 9 a.m., then Wednesday 12 p.m. and 6 p.m. (search). [S4][S6] App default: 11 a.m., 2 p.m., 9 a.m. Use your own data. [J]
- Reply to comments: +21% engagement in Buffer's data. [S4] Answer DMs the same day. [J]
- Demoted: unoriginal reposts, watermarked re-uploads, undisclosed realistic AI, bait. [P9][T11]
- AI label: required on realistic AI content; unlabeled posts are not recommended to new people; repeat offenders can be barred; labels do not cut reach; stylized art and small edits are exempt. A "Captured with a camera" label exists. [T11]
- Search and AI: public posts from adult professional accounts have been indexable by Google and Bing since July 10, 2025, with an opt-out. [T15] We did not find Meta's own page. So write captions in plain searchable words. [J]
- Benchmarks: brand engagement rate about 0.48% by followers (2025). [S5] Aim to beat your own median.
- Weekly plan: Mon carousel, Wed Reel, Fri photo of real work, 2 to 4 stories. [J]

## 6. Facebook Page

- Ranking: Meta cut distribution and monetization for accounts that repeatedly reuse others' content; reaction or commentary is allowed. Light edits and watermarks do not make content original. [P16][T17]
- Links: in December 2025 Meta began a limited test: professional accounts and Pages without Meta Verified could post 2 link posts a month, links in comments exempt. [T18] By September 2026 the test was wider, with a paid "Meta One" option to lift the cap; publisher Pages exempt; comment links not addressed. [T19] Treat it as possible, not certain. [J]
- Formats (median engagement rate): image 5.20%, video 4.84%, text 4.76%, link 4.43%. [S4] Differences are small. Use a real photo. [J]
- Brand engagement rate about 0.15% by followers; brands posted 24 times a month in 2025, down from 47. [S5]
- Specs: image 1080x1350 [J]. Videos are now all Reels, with no maximum length stated on Meta's creator page [P21], but Meta's Reels publishing API says 3 to 90 seconds (updated July 2026). [P20](search) Our app uploads Page video through the older video endpoint (`providers/meta.ts`). Character limit: the app uses 63,206 (`post-checks.ts`) and 5,000 (`guardrails.ts`); we did not verify either.

**Structure:** hook, the pain or cost, what you do, one CTA. Under 90 words (`creative-rules.md`). 0 to 2 hashtags. Link: only when the post's goal is a click.

**Good:** "Still waiting on a [service] call back? We answer in [real number] minutes on weekdays. Send us a message."
**Bad:** "LIKE if you love [city]! SHARE to win!" (engagement bait, and contest rules apply).

- Times: Buffer says weekdays 8 to 11 a.m., Thursday 9 a.m. [S4]
- Comments: +9% engagement when authors reply. [S4] Answer complaints once in public, then move to private.
- Cadence: 3 posts a week. Cross-post from Instagram only after editing (section 14).
- AI: a Page that posts AI people is labeled "AI-generated Page"; unlabeled realistic AI gets less distribution. [T11] Do not use AI people anyway (owner rule).

## 7. Facebook Groups

| Point | Detail |
|---|---|
| Why | Local and niche buyers ask for recommendations here [J] |
| Search and AI | Facebook's "AI Mode" search answers from public posts in Groups and Reels (June 2026). [T23] A separate Forum app has AI over group posts. [P24](search) Public answers can resurface |
| Admin AI | Flags posts against group rules and can draft and schedule up to 5 posts [P24](search) |
| Format | Text or photo, no heavy design [J] |
| Structure | Answer the question first. Say who you are. No pitch unless asked. [J] |
| Links | Only if the group rules allow [J] |
| Own group | Only if you can post weekly and moderate daily [J] |
| Frequency | 2 to 3 helpful replies a week in 2 to 3 local groups [J] |
| App support | None. Human task |

**Good:** "I run a [trade] in [city]. For that sound, check [thing] first. If it still happens, [safe next step]."
**Bad:** the same ad pasted into 20 groups.

## 8. Facebook Reels

- Same vertical video as Instagram (1080x1920, MP4). [P20](search) Remove any TikTok watermark; reposts with marks are weak originality signals. [P16][J]
- Keep text clear of the bottom third and right side. [P22][J]
- Structure: first 2 seconds show the result; captions on; one point; end card with CTA 4 to 5 seconds. (Owner rule)
- Length: 15 to 45 seconds for a small business. [J] Video research and hooks: `research/social-content-creators.md`, guide 09.

## 9. YouTube

### 9.1 Ranking

- Shorts are ranked by performance and by viewer fit: whether viewers choose to watch instead of swipe, average view duration, and percentage watched. Shorts do not hurt long videos. [P26]
- Since October 1, 2026, channels that mainly re-upload others' content get less Shorts distribution. Add commentary, edits or story. [P25]

### 9.2 Formats and specs

| Format | Spec | Use |
|---|---|---|
| Long video | Title 100 characters; description 5,000 [P29](search) | "How to", "cost of", "vs" questions |
| Thumbnail | 3840x2160 recommended, 640 px min wide; up to 50 MB (some old pages say 2 MB mobile) [P30](search) | See guide 11 |
| Short | Square or vertical, up to 3 minutes [P28](search) | One question, one answer |
| Community post | Not verified | Skip until the channel grows |
| Live | Not researched | |

Median views per video in Buffer's set was 433. [S4] Small numbers are normal.

### 9.3 Structure

1. Title: the exact question, then the place or audience. "How much does [job] cost in [city]?"
2. First 10 seconds: give the short answer.
3. Body: 3 parts with chapters.
4. Description line 1: the answer and your service. Then steps, chapters, one link.
5. Upload your own captions. [J]
6. Pinned comment: the next step.
7. Hashtags: 0 to 3. [J]

**Good title:** "Why does my [appliance] leak? 4 checks before you call"
**Bad title:** "You WON'T believe this!! 😱 #shorts"

### 9.4 Other

- AI disclosure: required for realistic altered or synthetic content (real person saying or doing something they did not, changed footage of a real event or place, realistic scene that never happened, AI music as the focus). Not needed for scripts, titles, thumbnails, color fixes, captions or cloning your own voice. YouTube may label it anyway. Repeated failure can bring removal or partner program suspension. Disclosing does not limit reach. [P27]
- AI search: YouTube is the second largest social source in AI citations in OtterlyAI's study (31.8% of social citations; social is 5.54% of all), March 2026. [S44] This is why a clear title and description matter more than polish. [J]
- Weekly plan: 1 Short a week; 1 long answer video a month. [J]

## 10. Google Business Profile posts

This is the most useful "social" post for a local business, because it shows on Google Search and Maps. [J]

| Item | Rule |
|---|---|
| Types | Update, Offer (title and dates, adds "View offer"), Event (title, dates) [P31] |
| Ranking | Google publishes no post ranking formula. Do not promise better local ranking [J] |
| Expiry | Posts older than 6 months are archived unless a date range is set [P31] |
| Scheduling | Scheduling and repeating posts exist [P31] |
| Phone | A number in the text may get the post rejected if Google cannot verify it. Use the "Call now" button [P31][T33] |
| Rejected for | Misspellings, junk characters, auto-generated or no-value content, offensive media, unsafe links, regulated products (alcohol, tobacco, drugs, gambling, weapons, financial services) [P31] |
| Status | Live, Pending, Not approved (click the question mark to see the policy) [P31] |
| Appeal | Outside the UK and EEA, contact Google [P52](search) |
| Text | App limit 1,500 characters (`guardrails.ts`); not found on Google's page. The first line is all people see before "more" [J] |
| Image | 250x250 px minimum, 10 KB+; photos JPG/PNG, 720x720 recommended [P32](search) |
| Make | 1200x900 (4:3). Practitioner advice; square may be cropped [T] |
| Hashtags | None (app rule) |

**Structure:** first line = need plus place. Then one fact. Then the offer or detail with dates. Button: Book, Order, Learn more or Call.

**Good:** "[City] furnace not starting? Same-week checks, [price] flat. Book online."
**Bad:** "We are the BEST!!! Call 555-0100 #plumber #best"

- Cadence: 1 to 2 a week, plus every real offer or event. [J] The app writes 2 a week.
- Metrics: views, clicks, calls, direction requests, bookings. [J]

## 11. Threads

- Ranking: Meta has not published weights. Likes, replies, shares and saves are named inputs, and 2026 added user controls ("Dear Algo" in February, "Your Algorithm" in June). [T35] A December 2026 Meta ranking guide is reported but not verified.
- Format (median engagement rate): video 5.55%, image 4.55%, text 2.79%, link 2.34%. Replying to comments: +42%, the biggest lift of any platform. [S4]
- Specs: 500 characters; images JPEG or PNG up to 8 MB; carousel 2 to 20; video up to 5 minutes, 1 GB; 250 API posts a day. [P34] One topic tag per post is reported, not verified. [T35]
- Structure: one opinion or tip, one short example, one open question.
- Times: weekdays 6 to 11 a.m., Thursday 9 a.m. [S4]
- Good: "Hot take from the [trade] side: [specific habit] costs more than [other]. What do you do?"
- Bad: an Instagram caption with 5 hashtags and "link in bio".
- Weekly plan: 2 to 3 short posts, only if you will reply. [J]
- App support: none.

## 12. X

- Ranking: X open-sourced a Grok-based ranking system in January 2026. [T37] Sources disagree on links: X leaders said links are not penalized (summer 2026), while others still report lower reach. Premium boosts are also disputed. [T37]
- Format (median engagement rate): text 3.56%, image 3.40%, video 2.96%, link 2.25%. Overall about 2.5%. Reply lift +8%. [S4][S5 shows 0.12% by followers]
- Specs: 280 characters; emoji and CJK count 2; every URL counts 23. [P36] Longer Premium posts not verified.
- Times: weekdays 6 to 11 a.m., Tuesday 9 a.m. [S4]
- Who: B2B software, media, tech, sports. Most local shops can skip it. [J]
- Good: one fact plus one result. Bad: a 9-post thread of generic tips.
- App: X is off (paid API). Keep off unless a customer asks. [J]

## 13. Pinterest, Reddit, TikTok

### 13.1 Pinterest

- A search and saving tool more than a social feed. Relevance, quality, engagement and freshness are the commonly described signals. [T](search) Saved pins can work for months. [T]
- Specs [P38]: BMP, JPEG, PNG, TIFF, WEBP; 20 MB on web; title 100; description 800 (not shown in feed, used for matching); video 4 s to 5 min, MP4/MOV/M4V; safe zones 270 px top, 65 left, 195 right, 790 bottom. Use 1000x1500 (2:3). [P40](search)
- AI: Pinterest labels images it detects or you declare as AI-made and lets users see less of them. [P39](search)
- Structure: title with the search phrase; description in plain sentences; link to the matching page (not the homepage). [J]
- Metrics: saves, outbound clicks. Benchmarks: median engagement video 5.75%, image 3.15%. [S4]
- Who: home services with visual work, decor, food, fashion, craft, events. Skip for B2B. [J]
- Plan: 3 to 5 pins a week, batched. [J]

### 13.2 Reddit

- Rules: Reddit's spam policy bans repeated or unsolicited actions that harm users or communities; promotion itself is not banned, and there is no sitewide 10% ratio. [P41](search, page updated October 30, 2026) Each subreddit can ban promotion. [J] You must not hide who you are or your affiliation; a Brand Affiliate tag marks incentivized posts. [P43](search)
- Bots: since March 2026 suspicious accounts must prove they are human; automated accounts get an [App] label. AI-assisted writing is not banned, but communities may ban it. [T42]
- AI search: Reddit is the most cited social source in several studies (46.4% of social citations [S44]; most cited across ChatGPT, AI Mode, Gemini, Perplexity and AI Overviews in Peec's 30M sources [S45]). Other data shows ChatGPT's Reddit citations fell sharply in August 2026. [T48] Do not build a plan on citations. [J]
- What works: the owner answers real questions with detail, says "I own [business type]", and links only when asked. [J]
- What fails: fake customers, vote buying, new accounts posting links, AI replies in bulk. These get removed. [P41][J]
- Format: comments matter more than posts for small firms. No hashtags.
- Plan: 2 useful comments a week in 2 subreddits (one city, one trade). [J]
- App: research only. Never auto-post. [J]

### 13.3 TikTok (parked)

- Kept short on purpose. TikTok reports searches for "small business" up 479% in Q1 2026. [P50](search) The US app has a new ownership setup since January 2026. (search)
- Photo post title 90 and description 4,000 in our provider (`providers/tiktok.ts`). Ranking and format detail: `research/social-content-creators.md`.
- If enabled: reuse the Reel without watermarks, label realistic AI. [J]

## 14. Cross-channel

### 14.1 One idea, every channel

Idea: "[Service] quotes in [city] are slow because one detail is missing."

| Channel | Format | First line | Body or change | CTA |
|---|---|---|---|---|
| LinkedIn profile | Image or PDF | "Your quote should not take 4 days." | Story, what changed, real number | "What slows yours?" |
| LinkedIn page | PDF, 5 slides | "The 1 detail that delays quotes" | Checklist | "Request a quote" |
| Instagram | Carousel | "Waiting on a quote? Check this." | One step per slide | "Save this" |
| Instagram Reel | 30 s video | Show the missing detail | Voice plus captions | "Send this to a homeowner" |
| Facebook Page | Photo | "Still waiting on a quote?" | Pain, fix | "Message us" |
| Facebook Group | Text | Only when someone asks | Advice, say who you are | None |
| YouTube | Short | "Why do quotes take so long?" | Answer in 10 s | Pinned link |
| Google post | Update | "[City] [service] quotes in 24 hours" (only if true) | One fact | "Book" button |
| Threads | Text | Opinion plus question | 2 sentences | Reply |
| X | Text | Fact plus result | Under 280 | Optional |
| Pinterest | 2:3 pin | "Quote checklist for [job]" | Search phrase in description | Link to page |
| Reddit | Comment | Answer the asker | No link | None |

### 14.2 Mix

| Share | Type |
|---|---|
| 40% | Teach: answers, checklists, how to |
| 30% | Proof: real jobs, reviews with permission, numbers |
| 15% | People: owner, team, process |
| 15% | Offer: price, booking, event |

This split is our default. [J] Change it after 8 weeks of your own data.

### 14.3 Never cross-post unchanged

| Do not move | Why |
|---|---|
| Hashtag block from Instagram to LinkedIn, Google or Reddit | Wrong signal, rejected or spam [J] |
| Watermarked video | Originality rules [P16][P25] |
| "Link in bio" to Facebook, LinkedIn or Google | Those have real links or buttons [J] |
| A Google post with a phone number in text | May be rejected [P31] |
| LinkedIn long story to Instagram | Cut off at about 125 characters [T51] |
| Any post into Reddit or Groups | Rules and trust [P41] |
| Landscape image into vertical feeds | Wastes screen space [J] |

Crossposting Instagram to Facebook in one upload is fine if the caption suits both. [J]

### 14.4 Which channel for which business

| Business | First | Second | Maybe | Skip |
|---|---|---|---|---|
| Local service | Google posts | Facebook (Page and Groups) | Instagram, YouTube | X |
| Clinic | Google posts | Instagram | Facebook, YouTube (mind health privacy and ad rules) | Reddit promo, X |
| Restaurant or shop | Instagram | Google posts | Facebook, TikTok later | LinkedIn |
| Online store | Instagram | Pinterest | Facebook, YouTube Shorts | LinkedIn |
| B2B or software | LinkedIn profile | LinkedIn page, YouTube | Reddit (answers), X | Pinterest |

All [J].

### 14.5 By funnel stage

| Stage | Format | CTA |
|---|---|---|
| Not aware | Reel, Short, problem post | Follow or save |
| Comparing | Carousel, PDF, long video | "See how we price it" |
| Ready | Google offer, direct post | Book, call, message |
| Customer | Stories, tips | Reply, review request (follow platform review rules) |

### 14.6 AI search and Google, by source

| Source | What we know | Action |
|---|---|---|
| Reddit, YouTube, LinkedIn | Top social sources cited [S44][S45] | Answer real questions on them |
| Social overall | 5.54% of AI citations (Otterly, 100M+, March 2026) [S44]; about 9% (Tinuiti, January 2026) [T46]; 13.16% AI Overviews, 1.94% Perplexity, 0.64% ChatGPT (Promptwatch, November 2026) [T47] | Your website still matters most |
| LinkedIn detail | One vendor split: profiles and member posts get a large part, company pages about 18% of LinkedIn citations (Profound, corrected figures, secondary) [T48] | Use people, not only the page. Articles get cited in some studies and not others |
| Instagram | Google can index public professional posts [T15] | Write plain descriptive captions |
| Facebook Groups and Reels | Used by Facebook AI Mode [T23] | Keep public answers accurate |

Never promise a citation.

### 14.7 Weekly plan for a small business (about 3 hours)

| Day | Task | Time |
|---|---|---|
| Mon | Pick one idea from a real customer question. Take 3 photos | 30 min |
| Tue | Instagram carousel plus edited Facebook version | 40 min |
| Wed | Google update post | 10 min |
| Thu | One Reel or Short; reuse on Facebook and YouTube | 40 min |
| Fri | LinkedIn post (B2B) or Google offer (local) | 20 min |
| Daily | Answer comments, DMs, reviews | 10 min |
| Monthly | Compare each post to your median; keep the top 2 types | 30 min |

## 15. What works, what does not, what is trending

### 15.1 Works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Real photos of your work | Original | [P9][P16] | Take 5 per job |
| Carousels and PDFs | Saves, long read | [S3][S4] | 1 a week |
| Replying to comments | Higher engagement | [S4] | Daily 10 minutes |
| 2 to 3 LinkedIn posts a week | Good median without burnout | [S3] | Schedule |
| Plain search words | Found in platform and web search | [T15] J | Service plus city |
| Native buttons on Google | Fewer rejections | [P31] | Book or Call |

### 15.2 Does not work

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Engagement bait | Demoted | [P1] | Ask a real question |
| Automation and pods | Limited, risk to account | [P1][P2] | Comment by hand |
| Reposting others' content | Not recommended | [P9][P16][P25] | Add your own information |
| LinkedIn reshares | 0.29x reach | [S3] | Write a new post |
| Hashtag stuffing | Capped at 5 on Instagram | [T12] | 3 at most |
| Relying on Page links | Test cap | [T18][T19] | Put value in post |

### 15.3 Trending (last 6 months)

| Item | Date | Evidence | How long [J] |
|---|---|---|---|
| Realistic AI labels enforced on Instagram | December 2026 | [T11] | Permanent, getting stricter |
| Shorts originality rule | October 2026 | [P25] | Years |
| Facebook paid link posting | September 2026 test | [T19] | Unsure; watch 6 months |
| Threads topic controls | June 2026 | [T35] | 1 to 2 years |
| AI search inside Facebook over public posts | June 2026 | [T23] | Likely to stay |
| Instagram originality for photos and carousels | April 2026 | [P9] | Permanent |
| LinkedIn crackdown on AI-sounding posts | May 2026 | [P2] | Permanent |

**Old rules that no longer hold:** "30 hashtags on Instagram" (5 since December 2025 [T12]); "reposting is fine with credit" (no, April 2026 [P9]); "Shorts must be under 60 seconds" (up to 3 minutes [P28]); "Reddit needs a 10% promo ratio" (no sitewide rule [P41]).

## 16. Micro-task tree

- Channel setup: pick 2 to 3 channels by business type; set profile names with service and city; write bio (limits in `profile-copy.ts`); set link and button; turn on alt text habit; check account status page.
- Idea intake: collect customer questions; collect job photos with permission; log real numbers with date; tag each idea teach, proof, people or offer.
- Writing: first line under 12 words; body per channel; one CTA; hashtags by channel cap; alt text; UTM link; check claims.
- Assets: pick format; make 4:5, 9:16, 2:3, 4:3 as needed; keep safe zones; remove watermarks; decide AI label.
- Publishing: schedule at default time; confirm it went live; check rejected or pending (Google); first-hour replies.
- Community: reply to comments; reply to DMs; move complaints private; comment on 3 local accounts; answer 1 group or Reddit question.
- Measurement: record reach, sends, saves, comments, clicks, calls; compare with own median; drop the weakest type every 8 weeks; update default times after 6+ posts.
- Compliance: disclose AI realistic media; disclose paid or gifted; no fake reviews; follow group and subreddit rules.

## 17. What the app does today

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Per-platform text | DONE | `src/lib/creative/texts.ts`, `src/lib/social/publish.ts` | Threads, Google variants from one idea |
| Pre-publish checks | PARTIAL | `src/lib/social/post-checks.ts`, wired in `agent/week.ts` | IG cap conflict; Facebook link warning; alt text check; AI label check |
| Publishing Facebook, Instagram | PARTIAL | `providers/meta.ts` | Carousel, story, IG alt text, Reels endpoint for Facebook, AI flag |
| Publishing LinkedIn | PARTIAL | `providers/linkedin.ts` | Document, video, real alt text, portrait image |
| X | PARTIAL | `providers/x.ts`, excluded from `PROVIDERS` | Parked |
| TikTok | PARTIAL | `providers/tiktok.ts` (hidden unless enabled) | Video; parked |
| Google posts | DONE | `src/lib/gbp-poster.ts`, `agent/week.ts` | Phone number check; rejected status follow-up |
| YouTube, Threads, Pinterest | MISSING | none | Publish and specs |
| Reddit, Facebook Groups | HUMAN | none (research only) | Reply drafts for a person to post |
| Profile bios | PARTIAL | `social/profile-copy.ts` | Keyword in name field |
| Best times | PARTIAL | `calendar/best-time.ts`, `best-time-data.ts` | Buffer disagrees on LinkedIn; show source |
| Comment replies | PARTIAL | `social/engage.ts`, `social/inbox.ts` | Not wired to live inbox |
| Performance feedback | PARTIAL | `weakFormats` and `hookBank` in `post-checks.ts` | Feed from live stats; sends and saves |
| First comment | MISSING | `publish.ts` | Optional; low value |

## 18. Top 10 to build first

1. Fix the Google post count note: say 2, not 4 (`src/lib/agent/week.ts` line 339 vs line 127).
2. Send real image descriptions: Instagram `alt_text` and a true LinkedIn `altText` (`providers/meta.ts`, `providers/linkedin.ts` line 73 sends the post title).
3. One hashtag rule for Instagram: max 3 everywhere (`post-checks.ts` line 34 vs `docs/creative-rules.md` lines 62 and 113).
4. Fix check messages: hook warns above 14 words but says under 12; headline allows 3 to 6 but says 4 to 5 (`post-checks.ts` lines 25 and 26).
5. Add a Google post check: no phone number, no hashtag, no junk characters (`post-checks.ts` or `gbp-poster.ts`).
6. Add an AI media flag and label step (`providers/meta.ts` `is_ai_generated`; record per post).
7. LinkedIn portrait image and document (PDF) posts (`providers/linkedin.ts`, `social-card.ts`).
8. Instagram carousel publishing (`providers/meta.ts`).
9. Feed live stats into weak formats and hook bank, with sends and saves (`social/stats.ts`, `post-checks.ts`).
10. Warn on Facebook link posts and offer a no-link version (`post-checks.ts`).

## 19. Ready-to-use checklist

- [ ] First line works alone (pass if a stranger knows the topic)
- [ ] Image headline 4 to 5 words, or no headline
- [ ] One image, unless a carousel or PDF
- [ ] Real numbers only, with a source on file
- [ ] One CTA
- [ ] Hashtags within cap (IG 0 to 3, LinkedIn 0 to 3, Facebook 0 to 2, Google 0)
- [ ] Alt text written
- [ ] No watermark, not copied
- [ ] Realistic AI media labeled, or none used
- [ ] No phone number in Google post text
- [ ] Link tracked with UTM, goes to the matching page
- [ ] Paid or gifted relationship disclosed
- [ ] Text clear of safe zones
- [ ] Someone will answer comments today

## 20. Could not verify

- Any official "see more" cut point for LinkedIn, Instagram or Facebook.
- Instagram's Google indexing on a Meta page.
- A December 2026 Meta Threads ranking guide; Threads topic tag limit.
- LinkedIn newsletter, Live and article reach; company page hashtag data.
- YouTube community post rules; Shorts custom thumbnails (help pages conflict).
- Google post character limit and post ranking effect.
- Facebook text limit (app code uses two values).
- Facebook Group post indexing by Google.
- Pinterest 2026 ranking changes; the pins-per-day figure some blogs quote.
- TikTok AI label and photo mode rules for 2026.
- Socialinsider follower-tier figures (search summary only).
- X Premium boost and longer post limits.

## 21. Sources (all read 2026-12-21)

1. How LinkedIn is improving the feed. LinkedIn News. 2026-03-12. https://news.linkedin.com/2026/ImprovingTheFeed
2. LinkedIn wants to limit reach of AI-generated content. Social Media Today. 2026-05-21. https://www.socialmediatoday.com/news/linkedin-wants-to-limit-the-reach-of-ai-generated-content/820935/
3. Best performing content on LinkedIn. AuthoredUp. Data March 2025 to February 2026. https://authoredup.com/blog/best-performing-content-on-linkedin
4. State of social media engagement 2026. Buffer. 2026-03-05. https://buffer.com/resources/state-of-social-media-engagement-2026/
5. Social media benchmarks. Socialinsider. 2026-01-16, updated November 2026. https://www.socialinsider.io/social-media-benchmarks
6. Best time to post on Instagram (search). Buffer. Updated September 2026. https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/
7. Video sharing help (search). LinkedIn. Undated. https://www.linkedin.com/help/linkedin/answer/a548372
8. Post length, article length and document ad specs (search). LinkedIn Help. Undated. https://www.linkedin.com/help/linkedin/answer/a528176 and https://www.linkedin.com/help/lms/answer/a493903
9. Rewarding original creators. Instagram Creators. 2026-04-30. https://creators.instagram.com/blog/rewarding-original-creators-on-instagram
10. Instagram restricts aggregators. TechCrunch. 2026-04-30. https://techcrunch.com/2026/04/30/instagram-restricts-reach-of-content-aggregators-in-new-crackdown/
11. Instagram cracks down on undisclosed AI content. TechCrunch. 2026-12-02. https://techcrunch.com/2026/12/02/instagram-cracks-down-on-undisclosed-realistic-ai-generated-content/
12. Instagram limits hashtag use. Social Media Today. December 2025. https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/
13. Content publishing. Meta developers. Current. https://developers.facebook.com/documentation/instagram-platform/content-publishing.md
14. IG User Media reference. Meta developers. Current. https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media.md
15. Instagram posts in Google Search (search). Kapwing. 2025. https://www.kapwing.com/resources/instagram-posts-in-google-search-what-creators-need-to-know/
16. Combating unoriginal content. Meta Creators. 2025. https://creators.facebook.com/blog/combating-unoriginal-content
17. Meta crackdown on unoriginal content. TechCrunch. 2025-07-14. https://techcrunch.com/2025/07/14/following-youtube-meta-announces-crackdown-on-unoriginal-facebook-content/
18. Facebook link posting limit test. TechCrunch. 2025-12-17. https://techcrunch.com/2025/12/17/facebook-is-testing-a-link-posting-limit-for-professional-accounts-and-pages/
19. Facebook Pages charged for link posts. Social Media Today. 2026-09-17. https://www.socialmediatoday.com/news/facebook-pages-get-charged-for-link-posts/830743/
20. Reels publishing API (search). Meta developers. Updated 2026-07-30. https://developers.facebook.com/documentation/video-api/guides/reels-publishing
21. Reels tools (search). Meta Creators. Current. https://creators.facebook.com/tools/reels
22. Reels ads guidance (search). Meta developers. Current. https://developers.facebook.com/documentation/ads-commerce/marketing-api/creative/reels-ads
23. Facebook AI Mode. TechCrunch (search). 2026-06-15. https://techcrunch.com/2026/06/15/metas-new-ai-mode-on-facebook-pulls-from-public-info-across-its-platforms/
24. Admin tools on Forum (search). Meta Newsroom. October 2026. https://about.fb.com/news/2026/10/new-tools-for-the-admins-who-build-communities-on-forum/
25. Original content on Shorts. YouTube Help blog. 2026-10-01. https://support.google.com/youtube/blog/470890423/prioritizing-original-content-on-shorts?hl=en
26. Shorts discovery tips. YouTube Help. Current. https://support.google.com/youtube/answer/11914225
27. Altered or synthetic content disclosure. YouTube Help. Current. https://support.google.com/youtube/answer/14328491
28. Three-minute Shorts (search). YouTube Help. https://support.google.com/youtube/answer/15424877
29. Edit video settings (search). YouTube Help. https://support.google.com/youtube/answer/57404
30. Custom thumbnails (search). YouTube Help. https://support.google.com/youtube/answer/72431
31. Create and manage posts. Google Business Profile Help. Current. https://support.google.com/business/answer/7342169?hl=en
32. Post and photo image specs (search). Google. https://support.google.com/businesshome/answer/17190873 and https://support.google.com/business/answer/6103862
33. Unverified contact information in posts (search). Search Engine Roundtable. https://www.seroundtable.com/unverified-contact-information-google-posts-42159.html
34. Threads API overview. Meta developers. Current. https://developers.facebook.com/docs/threads/overview
35. How the Threads algorithm works (search). ThreadsDashboard. 2026. https://www.threadsdashboard.com/blog/threads-algorithm-how-it-works
36. Counting characters. X developers. Current. https://docs.x.com/fundamentals/counting-characters
37. Does X penalize links (search). Siela. 2026. https://siela.in/blog-does-x-penalize-links
38. Review Pin specs. Pinterest Help. Current. https://help.pinterest.com/en/article/review-pin-specs
39. Gen AI labels (search). Pinterest Newsroom. 2025 or earlier. https://newsroom.pinterest.com/news/introducing-gen-ai-labels/
40. Creative best practices (search). Pinterest Business. https://business.pinterest.com/creative-best-practices/
41. Spam policy (search). Reddit Help. Updated 2026-10-30. https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam
42. Reddit human verification. TechCrunch (search). 2026-03-25. https://techcrunch.com/2026/03/25/reddit-bots-new-human-verification-requirements/
43. Impersonation and brand affiliate tag (search). Reddit Help. https://support.reddithelp.com/hc/en-us/articles/23972085214484-What-s-a-brand-affiliate-tag
44. YouTube AI citation study. OtterlyAI. March 2026. https://otterly.ai/blog/youtube-ai-citation-study-2026/
45. AI engines cite Reddit, YouTube, LinkedIn most. Search Engine Land. https://searchengineland.com/ai-search-engines-cite-reddit-youtube-and-linkedin-most-study-473138
46. Reddit as a cited source (Tinuiti). MediaPost. 2026. https://www.mediapost.com/publications/article/413077/reddit-emerges-as-highly-cited-source-in-ai-engine.html
47. Social citations by AI model. Promptwatch. November 2026. https://promptwatch.com/data/social-media-citations-by-ai-model-november-2026
48. How LinkedIn gets cited by ChatGPT, and Reddit citation trend (search roundups). ContentIn and Brandlight. 2026. https://contentin.io/blog/get-linkedin-posts-cited-by-chatgpt/ and https://research.brandlight.ai/reddit-citation-drop.html
49. LinkedIn company page reach (search). Pettauer and others. 2026. https://pettauer.net/en/linkedin-company-pages-in-2026-what-the-november-algorithm-update-shows/
50. Small business community (search). TikTok Newsroom. 2026-05-19. https://newsroom.tiktok.com/built-on-tiktok-celebrating-the-thriving-small-business-community?lang=en
51. Caption length and cut-off guides (search). SocialPilot and others. 2026. https://www.socialpilot.co/blog/ideal-social-media-caption-length
52. Appeal content restrictions (search). Google Business Profile Help. https://support.google.com/business/answer/13597551?hl=en-GB
