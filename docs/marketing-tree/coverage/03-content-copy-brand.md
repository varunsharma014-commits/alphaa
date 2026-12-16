# Coverage audit: Content, copywriting, brand and design

Statuses: DONE = real logic or specific prompt plus a check; PARTIAL = some micro tasks; MISSING = no code; HUMAN = cannot be software. Paths are under `src/`. Read-only audit of code, no builds run.


## 1. Content

### 1.1 Strategy

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Goals | PARTIAL | lib/agent/week.ts; lib/ai-citations.ts; lib/proof/* | Goal choice per piece (leads, sales, retention); goal-to-format mapping |
| Audience | PARTIAL | lib/content-brief.ts (audience field); lib/site-facts.ts; lib/personal/* | Segments, roles, buying triggers, where they read; not a stored audience model |
| Pillars | PARTIAL | lib/clusters.ts; lib/cluster-rules.ts | 3-5 owner pillars with proof; 'never write about' list (only banned words exist) |
| Mix | PARTIAL | lib/agent/week.ts (1 blog, 2 Google, 3 social a week); lib/creative/rotation.ts | Pain vs expertise ratio; evergreen vs timely ratio; per-channel ratio setting |
| Funnel map | PARTIAL | lib/content-brief.ts (intent) | Awareness/consideration/decision/customer map; coverage gaps per stage |
| Voice | DONE | lib/voice.ts; lib/guardrails.ts; lib/content-grade.ts; lib/learning/distill.ts; docs/voice-guide.md | Protected wording list beyond always-say items |

### 1.2 Topic research

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Competitor trends | PARTIAL | lib/content-gaps.ts; lib/competitor-intel.ts; lib/workspace/rivals.ts; lib/niche-posts.ts | Monthly publishing list; shares, links, comments per rival post; repeat-topic detection |
| Missing articles | DONE | lib/content.ts (topic pick order); lib/content-gaps.ts; lib/questions.ts; lib/seo/decay.ts | Outdated top posts of rivals; topics rivals avoid |
| Customer sources | PARTIAL | lib/learning/reviews.ts; lib/questions.ts; lib/learning/facts.ts | Sales calls; support tickets; onboarding questions; churn reasons; competitor reviews; surveys |
| Market sources | PARTIAL | lib/learning/seasons.ts; lib/trends.ts; lib/niche-trends.ts | Regulation changes; industry reports; conference agendas; job posts |
| Search and AI sources | DONE | lib/questions.ts; lib/dataforseo-parse.ts (PAA); lib/keywords/*; lib/ai-citations.ts; lib/content.ts | Prompt-panel gap view is indirect (missed AI questions feed topics) |
| Social sources | PARTIAL | lib/niche-posts.ts (IG hashtag top posts, YouTube); lib/workspace/rivals.ts; lib/niche-trends.ts | Trending audio and formats; comments under competitor posts; creator content feed |
| Scoring | PARTIAL | lib/insights.ts; lib/niche-rank.ts; lib/niche-fit.ts | Explicit score on reader value, business value, effort, proof on hand, timeliness |

### 1.3 Formats

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Written | PARTIAL | lib/content.ts; lib/content-brief.ts (FAQ); lib/repurpose.ts (email, LinkedIn); lib/learning/reviews.ts (quote post); lib/clusters.ts (pillar) | Long-form guide template, listicle, case study, comparison page, glossary, stats round-up, ebook, white paper, research report, interview, newsletter issue |
| Visual | PARTIAL | lib/post-images.ts; lib/social-card.ts; lib/learning/reviews.ts (quote card); lib/blog-cover.ts | Carousel; infographic; chart; meme; before and after; screenshot walk-through |
| Video | PARTIAL | lib/repurpose.ts (script only); lib/ad-strategy/creative.ts | Rendering of any video; webinar; demo; customer story; live stream |
| Audio | MISSING | none | Podcast episode; audio clip; guest spot |
| Interactive | MISSING | none | Quiz; calculator; tool; poll; survey; assessment |

### 1.4 Production per piece

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Brief | DONE | lib/content-brief.ts | Deadline; per-piece CTA choice is implicit |
| Research | PARTIAL | lib/content-brief.ts (facts); lib/content-check.ts; lib/learning/facts.ts | Quotes from named sources; screenshots; examples gathering |
| Draft | PARTIAL | lib/content.ts (answer-first intro, FAQ, links, CTA) | 10 headline options for blogs (only social gets 5 options in lib/creative) |
| Edit | DONE | lib/content-check.ts; lib/content-grade.ts; lib/guardrails.ts; lib/originality.ts; lib/owner-edit-check.ts | Dedicated legal check beyond banned words and claims |
| Visuals | PARTIAL | lib/blog-cover.ts (cover, alt text); lib/library/pick.ts; lib/post-images.ts; docs/creative-rules.md (no stock) | In-post images; charts |
| SEO and AEO pass | DONE | lib/onpage-grade.ts; lib/schema-generator.ts; lib/content.ts writeMeta; lib/seo/links.ts | None major |
| Approval | DONE | lib/approvals.ts; lib/approve-links.ts; lib/team/review.ts; lib/draft-versions.ts | None major |
| Publish | PARTIAL | lib/connector/* (WordPress, Shopify, Webflow, Wix); lib/seo/article-html.ts | Category and tags choice; tracking link on shared posts; social image per post confirmed only for blog cover |

### 1.5 Distribution

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Owned | PARTIAL | lib/connector/*; lib/email-campaigns/write.ts; lib/social/publish.ts | In-app placement; community; email list sending (owner sends) |
| Repurpose | PARTIAL | lib/repurpose.ts (social, LinkedIn, Google post, email, video script) | Carousel; LinkedIn article; webinar clips; case study to ad |
| Earned | PARTIAL | lib/backlinks/run.ts (link-gap cards only) | Pitching newsletters; telling people quoted; community submissions; partner shares |
| Paid | PARTIAL | lib/promote/posts.ts; lib/promote/rank.ts; lib/metaads/promote.ts | Boosting top blog posts; retargeting readers |

### 1.6 Upkeep

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Refresh list | DONE | lib/seo/refresh.ts; lib/seo/decay.ts; lib/seo/upkeep.ts; lib/seo/page-stats.ts | Old prices and screenshots detection |
| Prune | PARTIAL | lib/seo/upkeep.ts; lib/seo/article-html.ts (broken links fixed) | Merge thin posts; redirect dead pages; cannibalisation fixes |
| Library | PARTIAL | lib/library/* (photo tags, uses count); lib/draft-versions.ts | Tagging of content pieces by topic, stage, format; best-performer mark; content reuse log |

### 1.7 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Per piece | PARTIAL | lib/seo/page-stats.ts; lib/social/stats.ts; lib/social/meta-insights.ts | Time on page; scroll depth; links earned; sign-ups; sales assisted |
| Per topic | PARTIAL | lib/creative/rotation.ts; lib/creative/recent.ts; lib/insights.ts | Which pillars and formats win; hook win rates |
| Actions | PARTIAL | lib/seo/refresh.ts; lib/agent/week.ts; lib/learning/planner.ts | Automatic repeat-winner and stop-dead-format decisions |

## 2. Copywriting

### 2.1 Foundations

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Customer language bank | PARTIAL | lib/learning/reviews.ts (themes, quote cards); lib/learning/facts.ts | Phrases from calls; pain/outcome word lists; objections in their words |
| Message hierarchy | MISSING | none | Main promise; 3 supporting points; proof per point |
| Value proposition | PARTIAL | lib/site-facts.ts; lib/library (brand-book ingest) | Who/problem/outcome/how/why-us/why-now structure |
| Awareness stage | MISSING | none | Stage detection and lead adjustment |
| Proof bank | PARTIAL | lib/learning/facts.ts; lib/proof/*; lib/learning/reviews.ts; lib/wins.ts | Logos, awards, press, guarantees; one source-linked bank |

### 2.2 Hooks

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Types | PARTIAL | lib/creative/*; lib/ad-strategy/playbook | Full 16-type menu is not enforced in social writer |
| Triggers | DONE | lib/creative/* (8 triggers, weekly rotation); docs/creative-rules.md | None major |
| Build | DONE | lib/creative/* rubric (truth, clarity, payoff) and code checks; docs/creative-rules.md | None major |
| Test | PARTIAL | lib/creative/* (5 options scored by rubric); lib/creative/recent.ts | Run 2 for real; record winner; hook bank |
| Per platform | DONE | lib/creative/* (IG/FB/LinkedIn bodies); lib/social-card.ts (4-5 word headline) | X and TikTok bodies |

### 2.3 Language

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Words that do well | PARTIAL | docs/voice-guide.md; lib/humanize.ts | Check that favours 'you', 'without', 'even if' |
| Exact phrase work | MISSING | none | Headline, sub-head, CTA, objection and guarantee phrase variants |
| Words to avoid | DONE | lib/guardrails.ts; lib/humanize.ts; lib/content-grade.ts (passive voice) | Filler-opener check |
| Reading level | DONE | lib/content-grade.ts | Informational only, never blocks |
| Consistency | PARTIAL | lib/guardrails.ts; lib/content-check.ts (numbers from facts) | Product, plan and price name consistency |

### 2.4 Frameworks

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Frameworks | MISSING | none | AIDA, PAS, BAB, FAB, 4 Ps, StoryBrand, JTBD, objection-answer-proof |

### 2.5 Copy by asset

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Home page | MISSING | none | Hero, sub-head, proof strip, final CTA copy |
| Landing page | PARTIAL | lib/content.ts writeLocationPage | Ad-matched headline; offer; form copy; guarantee |
| Pricing page | MISSING | none | Plan copy, FAQ, guarantee |
| Product pages | MISSING | none | Outcome-first copy, specs, comparison |
| About page | MISSING | none | Story, mission, team copy (lib/author.ts is blog byline only) |
| Ads | DONE | lib/ad-strategy/generate.ts; lib/ad-strategy/creative.ts | Variants per audience |
| Emails | PARTIAL | lib/email-campaigns/write.ts (subject, preview, body, CTA) | PS line; opening-line options |
| Social | DONE | lib/creative/*; lib/social/publish.ts (hashtags, alt text) | None major |
| Video scripts | PARTIAL | lib/repurpose.ts (40-70 word script); lib/ad-strategy/creative.ts (scenes) | Problem, proof, offer beats enforced; spoken and on-screen CTA; end card |
| Sales assets | MISSING | none | One-pager; deck; proposal; follow-ups; case study for the owner |
| UX copy | MISSING | none | Buttons, labels, errors, onboarding for the owner's product |
| Legal-adjacent copy | PARTIAL | lib/guardrails.ts (disclaimers) | Unsubscribe line; terms and privacy summaries |

### 2.6 Checks

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Checks | PARTIAL | lib/guardrails.ts; lib/content-check.ts; lib/owner-edit-check.ts; docs/creative-rules.md | Competitor defamation check; promises-of-results check; protected wording unchanged check |

## 3. Brand and positioning

### 3.1 Positioning

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Category | MISSING | none | Category; frame; who we replace |
| Target | PARTIAL | lib/content-brief.ts (audience) | Best-fit customer record; anti-persona |
| Difference | MISSING | none | 3 unique differences with proof |
| Competitor map | PARTIAL | lib/competitor-intel.ts; lib/competitor-analyzer.ts; lib/discover-competitors.ts | Do-nothing alternative; price; message; gap summary |
| Statement | MISSING | none | Positioning statement generator |
| Pricing position | MISSING | none | Budget/mid/premium; anchor; free tier |

### 3.2 Identity

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Name | PARTIAL | lib/library (brand-book taglines ingest); lib/brand.ts | Naming, tagline, story, mission, values creation |
| Voice | DONE | lib/voice.ts; lib/learning/distill.ts; docs/voice-guide.md | Do/don't example pairs |
| Visual | DONE | lib/brand-kit.ts; lib/brand-logo.ts; lib/library (brand-book ingest) | Icon style; motion rules |
| Assets | PARTIAL | lib/library/*; lib/brand-logo.ts; lib/social-card.ts | Brand guide output; deck, doc and email templates |
| Naming | MISSING | none | Naming rules for product, plan, feature |

### 3.3 Brand presence

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Profiles | PARTIAL | lib/checks/profiles.ts (audit) | Bio writing; auto-fix of handle, logo, link |
| Founder and team brand | MISSING | none | Personal profile bios, headshots, speaking topics |
| Brand search | MISSING | none | Brand SERP check; wrong-result fixes |
| Trademark | HUMAN | Needs lawyer and filing office | n/a |

### 3.4 Measurement

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Branded search volume | PARTIAL | lib/ai-citations.ts; lib/workspace/citations.ts; lib/keywords/view.ts (branded flag) | Direct traffic; mentions; sentiment; recall survey |

## 4. Design and creative production

| Task group | Status | Evidence (file paths) | Missing micro tasks |
|---|---|---|---|
| Static | PARTIAL | lib/post-images.ts; lib/social-card.ts; lib/blog-cover.ts; lib/photo-render.ts | Charts; infographics; thumbnails; banners; ad-image variants outside Meta ads |
| Layout rules | DONE | lib/social-card.ts (luminance contrast); docs/creative-rules.md (4-5 word headline, one message) | Safe zones per platform; mobile font size check |
| Sizes | DONE | lib/image-variants.ts; lib/image-formats.ts (1:1, 4:5, 9:16, 16:9, 1200x675) | True 1.91:1 and per-placement limits |
| Image sources | DONE | lib/library/pick.ts; lib/photo-render.ts; lib/canva/client.ts; docs/creative-rules.md (no stock) | Owner screenshots as a source |
| Templates | PARTIAL | lib/social-card.ts; lib/canva/client.ts | Per content-type templates; locked brand-element enforcement |
| Review | PARTIAL | lib/blog-cover.ts (alt text); lib/social-card.ts (contrast) | Automated brand-match, legibility and rights review of images |
| File hygiene | MISSING | none | Naming; versions; export settings; archive |

**Totals (88 task groups):** DONE 20, PARTIAL 47, MISSING 20, HUMAN 1

## Top 15 gaps to build first (by customer impact)

1. Copy frameworks (AIDA, PAS, BAB, FAB, StoryBrand) as selectable writer modes: add `lib/copy-frameworks.ts`, inject into `lib/creative/*` and `lib/content.ts` prompts.
2. Website page copy (home, pricing, product, about, landing): new `lib/page-copy.ts` writing from `lib/site-facts.ts`, handed to `lib/connector/*`.
3. Positioning statement, category, 3 differences, anti-persona: new `lib/positioning.ts` fed by `lib/competitor-analyzer.ts`, stored with `lib/brand-kit.ts`.
4. Message hierarchy and value proposition record reused by every writer: `lib/message-house.ts`, read by `lib/guardrails.ts` consumers.
5. Carousel and infographic formats: extend `lib/social-card.ts` plus `lib/image-formats.ts` for multi-slide output.
6. 10 headline options for blog drafts, then rubric scoring: reuse `lib/creative/*` inside `lib/content.ts` writePost.
7. Customer language bank from reviews, support and calls, with objections: extend `lib/learning/reviews.ts` and `lib/learning/facts.ts`.
8. Per-piece measurement for time on page, scroll depth, sign-ups: extend `lib/seo/page-stats.ts` via GA4 data.
9. Cannibalisation detection, thin-post merge and redirect plan: extend `lib/seo/upkeep.ts` with GSC query overlap.
10. Hook bank with recorded winners per post and 'repeat winners' automation: new `lib/creative/hook-bank.ts`, read by `lib/agent/week.ts`.
11. Awareness-stage adjustment of lead lines: add stage field to `lib/content-brief.ts` and prompts.
12. Charts and stats round-up posts from owner data: `lib/chart-image.ts` plus `lib/proof/*` numbers.
13. Profile and bio writer (all platforms, founder bios): new `lib/profile-copy.ts`, extends `lib/checks/profiles.ts`.
14. Exact-phrase variants for CTA, objection and guarantee lines: `lib/phrase-lab.ts` using guardrails.
15. Brand search check (SERP for brand name) and branded-search trend: extend `lib/keywords/view.ts` and a monthly cron.

## Update 2026-12-15 (branch tree/aeo-seo-content)

| Task group | New status | Evidence | Still missing |
|---|---|---|---|
| Brand sentence in every draft | DONE | `brand-sentence.ts`; `content.ts` | none |
| Page types (comparison, alternatives, best-of, pricing, glossary, statistics, case study, how-to) | DONE in the writer prompt | `page-types.ts`; `content.ts`. Facts-only rules: comparisons name only options in the question, say "not stated here" when unknown | per-type layout templates |
| CTA (one main, one repeat near the end) | DONE | `content-grade.ts` `ctaCheck`, shown in `gradeContent`; `content.ts` brief bullet | none |
| Slug on new posts | DONE (helper) | `seo/slug.ts` `slugFor` | not yet used by the connectors |
| Sourced outbound links | MISSING | the "No other links" rule in `content.ts` is kept on purpose (no invented sources) | needs a verified-source feed |
| Freshness (dateModified, changelog) | MISSING | `connector/publish.ts` still sets dateModified = publish time | not attempted |

Tests: `scripts/test-tree-a.ts`; regression: test-content-grade, test-guardrails, test-onpage, test-schema-validate, test-content-pipeline all pass.

## Build status 2026-12-16

Content freshness built (no schema change):
- `lib/connector/freshness.ts` (pure): content hash of the readable words, `freshness()` (datePublished = first publish, never invented; dateModified moves only when the words changed), `withUpdatedNote()` puts one visible "Updated <date>: <note>" line on top and a small "Changes to this page" list once there is more than one entry.
- `connector/publish.ts`: new posts store `firstPublishedAt` and the hash on the site_change row. `updateContentOnSite` reads the page history, bumps dateModified and adds the line only on a real change, and re-emits Article JSON-LD (WordPress path) with the original datePublished. Refresh and link-fix drafts pass a short `changeNote`.
- Tests: `scripts/test-freshness.ts`; test-schema-validate and test-content-pipeline still pass.

Not done: Webflow/Shopify/Wix update paths get the visible line and changelog but no re-emitted JSON-LD (those connectors take html only). `scripts/test-refresh-local.ts` needs a local database and was not run.
