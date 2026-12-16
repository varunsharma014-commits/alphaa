# Coverage audit: Organic social, video, community and influencers

Statuses: DONE = real logic or specific prompt plus a check; PARTIAL = some micro tasks; MISSING = no code; HUMAN = cannot be software. Paths are under `src/`. Read-only audit of code, no builds run.


## 1. Shared social work (every platform)

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profile | PARTIAL | lib/checks/profiles.ts (audit of name, phone, link) | Bio with keyword writing; images; category; pinned post; highlights; buttons |
| Strategy | PARTIAL | lib/agent/week.ts (3 social posts a week); lib/calendar/* (best time to post) | Per-platform goal, audience, pillars and frequency settings |
| Research | PARTIAL | lib/niche-posts.ts; lib/niche-trends.ts; lib/workspace/rivals.ts; lib/social/meta-stats.ts (IG hashtag, Business Discovery) | Posting rhythm of rivals; trending sounds; comments as topic ideas; last-30-day window not guaranteed |
| Per post | PARTIAL | lib/creative/*; lib/social/publish.ts; lib/post-images.ts | Tracking link; first comment |
| Scheduling | DONE | lib/calendar/*; lib/workspace/social.ts; lib/workspace/schedule.ts; lib/approvals.ts; lib/social/publish.ts (platforms fan-out via Meta login) | None major |
| Engagement | MISSING | none | Reply to comments; DMs; comment on target accounts; thank sharers |
| Growth | PARTIAL | lib/social/stats.ts (daily FB and IG follower snapshots) | Collaborations; tagging; giveaways; follow-backs |
| Measurement | PARTIAL | lib/social/stats.ts; lib/social/meta-insights.ts (needs app-review permissions) | Profile visits; link clicks; leads |
| Review | PARTIAL | lib/insights.ts (best and weakest post lines); lib/agent/briefing.ts; lib/creative/recent.ts | Weekly hook-bank update; auto-stop of weak formats |

## 2. LinkedIn

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profile (person) | MISSING | none | Headline; about; featured; banner; creator mode |
| Company page | MISSING | lib/social/providers/linkedin.ts posts only | About; specialties; logo; banner; CTA button; showcase pages |
| Post types | PARTIAL | lib/social/providers/linkedin.ts (text, single image) | Document carousel; video; poll; article; newsletter; event; live |
| Hooks that do well | DONE | lib/creative/* (rubric, 8 triggers); docs/creative-rules.md | None major |
| Language | PARTIAL | lib/creative/* (LinkedIn body); lib/repurpose.ts (120-220 words); lib/guardrails.ts | Link in first comment; hashtag cap of 3 enforced |
| Carousels | MISSING | none | All: slides, cover, data per slide, CTA slide, PDF upload |
| Engagement | MISSING | none in this app (done in growth-ops, separate) | Comments on target accounts; first-hour replies; connection notes; DMs |
| Outreach | MISSING | none in this app | Saved searches; invites; follow-up ladder; withdraw old invites |
| Measurement | PARTIAL | lib/social/stats.ts (LinkedIn Pages per-post stats) | Profile views; followers; inbound DMs; meetings booked |
| Safety | PARTIAL | Official API only: lib/social/providers/linkedin.ts | Explicit limit counters and stop-on-warning logic |

## 3. Instagram

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profile | PARTIAL | lib/checks/profiles.ts | Bio, highlights, category, grid look |
| Post types | PARTIAL | lib/social/providers/meta.ts (image, Reel from library video link) | Carousel; story; live; broadcast channel; collab post |
| Reels | PARTIAL | lib/repurpose.ts (short script, zero runway); lib/social/providers/meta.ts publishVideo | On-screen text; captions; trending audio; loop ending; cover image; video creation |
| Carousels | MISSING | none | All |
| Stories | MISSING | none | All |
| Captions | PARTIAL | lib/creative/* (first-line hook); lib/guardrails.ts (hashtags); lib/social/publish.ts | Search keywords in caption; 3-5 hashtag count |
| Engagement | MISSING | none | Comments on niche accounts; story replies; DMs; shares to story |
| Cross-post | DONE | lib/social/publish.ts (post.platforms fan-out); lib/social/providers/meta.ts | None major |
| Measurement | PARTIAL | lib/social/meta-insights.ts (reach, saves, shares); lib/social/stats.ts | Follows per post; profile visits; link taps |

## 4. Facebook

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Page | MISSING | lib/checks/profiles.ts audits name/phone/link only | About; hours; services; prices; CTA button; reviews; Messenger auto-reply |
| Post types | PARTIAL | lib/social/providers/meta.ts (image, text, video) | Reel specifics; link post; event; offer; live; story |
| Groups | MISSING | none | Own group; join groups; helpful answers |
| Marketplace and local | MISSING | none (Google posts only: lib/gbp-poster.ts) | Listings; local event posts |
| Engagement | MISSING | none | Reply to comments and messages; ask for recommendations |
| Measurement | PARTIAL | lib/social/stats.ts; lib/social/meta-insights.ts | Messages; link clicks |

## 5. X

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profile | MISSING | none | Bio; pinned post; link; header |
| Post types | PARTIAL | lib/social/providers/x.ts (off for now) | Enable; thread; poll; article; space; reply |
| Hooks | MISSING | none (writer has no X body) | X-specific hooks; thread promise |
| Rhythm | MISSING | none | Posts per day; replies; quote posts |
| Search and Grok | MISSING | none | Keyword and plain-fact rules |
| Measurement | MISSING | none | All |

## 6. TikTok

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profile | MISSING | none | Bio; link; pinned videos |
| Videos | MISSING | lib/social/providers/tiktok.ts (photo only, hidden unless TIKTOK_ENABLED=1) | All video tasks |
| Search | MISSING | none | Keywords in caption, text, speech |
| Series and formats | MISSING | none | Series; comment replies as videos; stitches |
| Engagement | MISSING | none | Comment replies; follows; lives |
| Measurement | MISSING | none | All |

## 7. YouTube

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Channel | MISSING | none | All |
| Long video | MISSING | none (YouTube is a research source only: lib/niche-posts.ts) | All |
| Shorts | MISSING | none | All |
| SEO | MISSING | none | All |
| Community | MISSING | none | All |
| Measurement | MISSING | none | All |

## 8. Other platforms

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Pinterest | MISSING | none (read only in lib/niche-trends.ts) | All |
| Threads | MISSING | none | All |
| Reddit | MISSING | none (forum threads read-only for research) | All |
| Quora | MISSING | none | All |
| Google Business Profile posts | DONE | lib/gbp-poster.ts; lib/agent/week.ts (2 Google posts a week); docs/claude/cron-jobs.md | Offers and events types not verified |
| WhatsApp | MISSING | none | All |
| Telegram and Discord | MISSING | none | All |
| Bluesky and Mastodon | MISSING | none | All |
| Snapchat | MISSING | none | All |
| Niche networks | MISSING | none | All |

## 9. Video production

### 9.1 Planning

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Video types | PARTIAL | lib/repurpose.ts (video kind); lib/ad-strategy/* | Type picker: explainer, demo, customer story, founder talk, FAQ answer |
| Topic and hook | PARTIAL | lib/creative/* hooks; lib/ad-strategy/playbook | Topics from top comments and sales objections |
| Script | PARTIAL | lib/repurpose.ts (40-70 words); lib/ad-strategy/creative.ts; draft approval flow | Problem/proof/offer structure; spoken CTA check; word count by target length |
| Shot list | PARTIAL | lib/ad-strategy/creative.ts (scene by scene, text only) | B-roll; screen recordings; props; location |

### 9.2 Making

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Recording | HUMAN | Needs camera and a person | n/a |
| AI video | MISSING | none (no HeyGen or voice code in app) | Avatar; voice; look; consent check |
| Editing | MISSING | none | Cuts; captions; headline; b-roll; music; end card |
| Versions | MISSING | none | 9:16, 1:1, 16:9; 15/30/60s cuts |
| Thumbnail or cover | MISSING | none | Video cover with 3-5 words |

### 9.3 Publishing and measuring

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Per platform upload | PARTIAL | lib/social/providers/meta.ts publishVideo (library videoUrl) | Title; tags; cover; YouTube and TikTok upload |
| Numbers | MISSING | none | 3-second view rate; hold; completion; cost per result |
| Learn | MISSING | none | Hook-hold and drop-off analysis; re-cut winners |

## 10. Community and engagement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Daily engagement | MISSING | none | Comment targets, quality rules, daily quota |
| DMs | MISSING | none | Reply times; saved replies; lead hand-off; fake-profile screen |
| Owned community | HUMAN | Needs real moderators | n/a |
| Social listening | MISSING | none | Mentions; competitor mentions; keyword alerts |
| Complaints | PARTIAL | Google review replies: /api/cron/review-drafts; /api/gbp/reviews/[id]/reply | Social comments and DMs; move to private; cause log |
| User content | MISSING | none | Ask; permissions; reshare; credit |
| Advocates | MISSING | none (referral code is for the Agent Winnie product itself) | Fan list; early access; codes; gifts |

## 11. Influencers and creators

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Find | MISSING | none | Creator search; engagement rate; fake-follower check |
| Offer | HUMAN | Needs owner budget decision | n/a |
| Brief | MISSING | none | Creator brief with disclosure rules |
| Contract | HUMAN | Needs signed legal agreement | n/a |
| Run | HUMAN | Physical shipping and negotiation | n/a |
| Measure | MISSING | none | Reach, code use, cost per sale |

**Totals (87 task groups):** DONE 4, PARTIAL 25, MISSING 53, HUMAN 5

## Top 15 gaps to build first (by customer impact)

1. Comment and DM reply drafting with one-tap approve (Meta Graph comments/messages): new `lib/social/engage.ts`, surfaced in `lib/workspace/social.ts`.
2. LinkedIn and Instagram carousel posts (multi-image or PDF): extend `lib/social/providers/linkedin.ts`, `lib/social/providers/meta.ts` and `lib/social-card.ts`.
3. Video production from script (avatar or slideshow plus captions): new `lib/video/render.ts`, fed by `lib/repurpose.ts` scripts.
4. Instagram stories and first-comment support (link in comment): extend `lib/social/providers/meta.ts` and `lib/social/publish.ts`.
5. Social listening of brand and rival mentions with alerts: new `lib/social/listen.ts` using Meta hashtag and mentions APIs.
6. Re-enable X posting with an X-native writer (thread, short hooks): finish `lib/social/providers/x.ts` and add an X body in `lib/creative/*`.
7. Profile and bio writer for every platform (Facebook About, IG bio, LinkedIn): new `lib/profile-copy.ts`, tied to `lib/checks/profiles.ts`.
8. Video performance metrics (3-second rate, hold, completion) and hook learning: extend `lib/social/meta-insights.ts` and `lib/creative/recent.ts`.
9. YouTube channel posting (upload, title, description, chapters): new `lib/social/providers/youtube.ts`.
10. LinkedIn polls, articles, and company page setup suggestions: extend `lib/social/providers/linkedin.ts`.
11. Weekly hook-bank and stop-weak-format automation from post stats: `lib/insights.ts` plus `lib/agent/week.ts`.
12. Complaint handling for social comments (draft reply, move to private, cause log): extend review-reply flow in `lib/gbp-poster.ts` pattern into `lib/social/engage.ts`.
13. TikTok video upload and caption keywords once enabled: extend `lib/social/providers/tiktok.ts`.
14. Pinterest and Threads publishing (cheap cross-posts from existing images): new providers under `lib/social/providers/`.
15. Creator discovery and brief generator for influencers: new `lib/creators/find.ts` and `lib/creators/brief.ts`.

## Build status (branch tree/social-email-local-cro, 2026-12-15)

Tests: `scripts/test-marketing-checks.ts`.
- `lib/social/post-checks.ts` DONE and WIRED: per-platform checks (X 280 and 2 hashtags, Instagram 3 to 5 hashtags and media, LinkedIn link-in-first-comment, TikTok video, headline 4 to 5 words, hook length, CTA, tracking link). `lib/agent/week.ts` now stores blocking problems on `WeekItem.flags` for each queued social post. Also `weakFormats` (stop a format after 3 weak posts) and `hookBank` (top-quarter hooks) as pure helpers, not yet fed from live stats.
- `lib/utm.ts` DONE: one naming rule for tracking links (`withUtm`, `utmProblems`), used by the checks. Not yet applied when posts are written.
- `lib/social/engage.ts` DONE (module): classifies comments and messages (lead, complaint, question, praise, spam), drafts replies, complaints move to private, reply-late alerts, complaint causes. Not wired to a live inbox read.
- `lib/social/profile-copy.ts` DONE (module): bio limits per platform and bio check.
Not reached: social listening spec, creator brief and FTC disclosure, community/group tasks, Reels/video scripts changes, wiring engage into the home screen. HUMAN stays HUMAN: filming video, joining groups, signing in to platforms.

## Build status 2026-12-16

Branch `gaps/social`. Pure modules are tested in `scripts/test-social-gaps.ts`. Nothing posts or sends; the owner approves and does every join, post and send.

DONE and wired:
- Social listening (web mentions only): `src/lib/social/listen.ts`. DataForSEO Standard (queued) from the weekly run, quoted business name plus up to 3 rivals, own site and social platforms dropped, each mention sorted reply / thank / log with a draft. Saved as `mockActivity` type `mentions_scan` (hidden from the feed). Weekly note line in `week.ts` (Pro and up). Chat tool `social_help` what=`mentions`.
- Creator brief and disclosure checker: `src/lib/creators/brief.ts`. Message, must-say, must-not-say, deliverables, per-platform disclosure (#ad / paid partnership label), usage rights; missing facts become to-dos. `disclosureProblems` checks a draft caption (buried, lost in tags, no label, not spoken or shown on video, health or income claims). Chat tool `social_help` what=`creator_brief` / `check_disclosure`.
- Community tasks: `src/lib/social/community.ts`. Six task types with search links and one rule each, three per week rotated, plus an answer shell with [brackets] for what only the owner knows. Weekly note line; chat tool what=`community` / `community_answer`.
- Reels: `src/lib/creative/reel.ts` and `repurpose.ts`. Script now has a 4-5 word headline, spoken and on-screen CTA, and a 4 s end card line (site or phone from facts). `reelProblems` checks it; one retry, then it goes as is.
- Engagement sorting on the home screen: `src/lib/social/inbox.ts` sorts waiting Google reviews and web mentions with `engage.ts` (complaints and buyers first, late-reply flag). One Briefing card "N things need your answer today" (Pro and up).

Not built (HUMAN or out of V1):
- Reading social comments or DMs (needs platform access and review; out of scope).
- Joining groups, filming, signing creator agreements, paying creators.
- AI-label disclosure record per video; creator discovery and outreach.
- No schema change or migration.
