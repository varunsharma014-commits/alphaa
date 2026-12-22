# Guide 11: Images (colors, text, topics, headlines, fonts, layout, sizes)

Researched 2026-12-21. Covers every still-image surface for US and Canada small businesses. Skips what is already in docs/creative-rules.md (rubric, hooks, headline rules) and docs/marketing-tree/03 section 4 (design task list). Ad formats and ad testing are in Guide 12.

Labels: [P] platform or official body. [S] study with a named sample. [T] practitioner or vendor claim. [J] our judgement. [P6] means platform source number 6 in section 18. "Search only" in the source list means we saw a search result summary, not the full page.

## 1. The short version

- The picture must show the point. Cover the headline: a stranger should still guess what the post is about. Words on a plain color are the last resort, not the default. (Owner feedback, 2026-12-21)
- Make one 1080x1350 (4:5) master for feeds. Meta recommends 4:5 and lists 1440x1800 for Facebook Feed. [P7]
- Vertical ads (Stories, Reels): keep text out of the top 14%, bottom 35% and 6% on each side. On 1080x1920 that is x 65 to 1015, y 269 to 1248. [P6]
- The app's story safe zone (bottom 340 px) is much smaller than Meta's ad zone (672 px). Fix before any vertical ad. [J] [P6]
- The Instagram profile grid center-crops to 3:4. A square post loses 135 px on each side. A 4:5 post loses 34 px. Use 4:5. [T12] [J]
- Body text on a 1080 px wide image should be at least 32 px. That is about 11.5 pt on a phone. [J]
- Text contrast: at least 4.5:1, or 3:1 for large text. No rounding up. [P1]
- Headline stays at 4 to 5 words (owner rule). Meta's 20% text limit ended in September 2020, but Meta still framed less text as a best practice. [T2]
- Google search image assets may not carry overlaid text or logos. Ship a clean, text-free version for Google. [P3]
- No color has a proven universal meaning. Pick colors for contrast and brand fit. [S27]
- Real photos of the real place, work, product and staff beat anything generated. Never AI people, never stock (owner rule). [J]
- Google says to avoid images with text as the preferred page image. Give each page a text-free image in its structured data too. [P19]
- AI-made images can be labeled by Meta, Google and LinkedIn, sometimes without you asking. [P21] [P22] [P23]
- Pure AI output likely has no US copyright. A human must author it. [P24]
- Check every image by code before it ships: size, ratio, weight, safe zone, type size, contrast on the real pixels. [J]

## 2. Sizes, ratios, file types, weights (2026)

### 2.1 Organic and page surfaces

| Surface | Make this | Ratio | Platform limits | Label |
|---|---|---|---|---|
| Instagram feed | 1080x1350 | 4:5 | Width 1080 kept as is. Help pages disagree on the tallest ratio: 3:4 (1080x1440) on one, 4:5 on others. Widest 1.91:1 (1080x566) | [P11] |
| Instagram grid preview | keep key content in center 1012 px of a 4:5 | 3:4 crop | Since January 2025 per third parties | [T12] [T13] |
| Instagram Stories, Reels cover | 1080x1920 | 9:16 | Reel cover also shows as 3:4 in grid: keep title inside y 240 to 1680 | [T12] [J] |
| Facebook feed | 1080x1350 | 4:5 | JPG or PNG | [J] |
| Facebook link preview (Open Graph) | 1200x630 | about 1.91:1 | Min 200x200. Large preview needs 600x315. Max 8 MB | [P8] |
| LinkedIn image post | 1080x1350 or 1200x627 | 4:5 or 1.91:1 | LinkedIn says organic share images work best between 3:2 and 16:9 | [P9] |
| X | 1200x675 or 1080x1350 | 16:9 or 4:5 | JPG, PNG, GIF, 5 MB. Single photos between 2:1 and 3:4 show in full | [P15] |
| Threads | 1080x1350 | 4:5 | JPG or PNG, 8 MB, width 320 to 1440, ratio up to 10:1 | [P14] |
| Pinterest | 1000x1500 | 2:3 | Web upload 20 MB. Taller than 2:3 may be cut in feed. Pages are old | [P16] |
| YouTube thumbnail | 1280x720 | 16:9 | Min width 640. JPG, GIF, PNG. 2 MB cap is the long-standing figure, not confirmed on the current page | [P17] |
| Google Business Profile | 1200x900 (4:3) or 720x720 | flexible | JPG or PNG, 10 KB to 5 MB, recommended 720x720, min 250x250. No heavy filters, edits or AI | [P18] [J for 4:3] |
| Blog cover and og:image | 1200x630 | 1.91:1 | Under 300 KB is our target | [P8] [J] |
| Email body image | 1200 px wide file, shown at 600 px | any | Keep each file under 200 KB. 600 px is convention, not a Gmail rule | [J] |

Notes:
- Gmail clips messages over about 102 KB of HTML. Image files loaded by URL are usually not counted, but vendor pages disagree. Never paste images as Base64 text inside the email. [T29]
- On YouTube, vertical videos with 16:9 thumbnails are auto-cropped to 4:5 on some surfaces. Center the subject. [P17]

### 2.2 Ad surfaces (still images; full ad specs in Guide 12)

| Placement | Recommended | Max file | Label |
|---|---|---|---|
| Meta Feed | 1440x1800 (4:5), min width 600 | 30 MB | [P7] |
| Meta Reels image | 1440x2560 (9:16), min width 500 | 30 MB | [P6] |
| LinkedIn single image | 1200x628, 1200x1200, or 720x900 | 5 MB | [P9] |
| Google PMax | 1200x628, 1200x1200, 960x1200 | 5,120 KB | [P5] |
| Google responsive display | 1200x628 and 1200x1200 | 5,120 KB | [P4] |

The app renders at 1080 wide. That passes every minimum above. Rendering at 2x (2160 wide) then downscaling gives sharper type, and is optional. [J]

### 2.3 Export rules

| Rule | Value | Label |
|---|---|---|
| Color space | sRGB, 8-bit | [J] |
| Text cards and screenshots | PNG, or JPEG quality 90+ with no chroma blur around type | [J] |
| Photos | JPEG quality 82 to 88 | [J] |
| Target weight | under 1 MB social, under 300 KB web, under 200 KB email | [J] |
| Web formats Google can index | BMP, GIF, JPEG, PNG, WebP, SVG, AVIF | [P19] |
| Social upload formats | JPEG or PNG only. Do not send WebP or AVIF to social APIs | [P14] [J] |
| Metadata | strip location EXIF from customer photos. Keep any C2PA content credentials if the file has them | [J] |
| File name | short and descriptive: [service]-[city]-[detail].jpg | [P19] |

## 3. Safe zones in pixels

"Safe box" is where all words, logos, faces and key product parts go. Backgrounds can bleed to the edge.

| Canvas | Keep out | Safe box | Label |
|---|---|---|---|
| Meta Stories or Reels ad, 1080x1920 | top 269, bottom 672, left and right 65 | x 65-1015, y 269-1248 | [P6] |
| YouTube Shorts, 1080x1920 | top 192, bottom 480, right 108 | x 0-972, y 192-1440 | [P31] |
| One vertical master for both | strictest of the two | x 65-972, y 269-1248 | [J] |
| Organic Story | top 250, bottom 340, sides 65 | x 65-1015, y 250-1580 | [J] |
| Feed 4:5 (1080x1350) | 96 all round | x 96-984, y 96-1254 | [J] |
| Feed 1:1 (1080x1080) if grid matters | 135 left and right, 96 top and bottom | x 135-945, y 96-984 | [J] from [T12] |
| Link card 1200x627 | 64 all round; some apps crop edges | x 64-1136, y 64-563 | [J] |
| YouTube thumbnail 1280x720 | bottom-right 220x100 (time stamp) | avoid that corner | [J] |
| Google image assets | keep key content in center 80% | 10% margin each side | [P3] |

Repo conflict to resolve: `src/lib/image-formats.ts` line 24 says story bottom 340. `src/lib/ad-strategy/playbook.ts` line 48 says y 270-1248. `concepts.ts` line 40 says 14% and 35%. The last two match Meta's ad guide. Use two named zones: `storyOrganic` and `verticalAd`. [J]

## 4. How much text

### 4.1 Status of the 20% rule

- Meta removed the limit on text in ad images in September 2020. Its help page then described 20% as a best practice. [T2]
- Google responsive display guidance says to avoid text on images. [P4] Google search image assets ban added text and logos. [P3] Performance Max allows some overlays but wants at least one clean image per ratio. [P3]
- `concepts.ts` line 47 ("No text on the image over 20% of it") reads like the old Meta rule attached to Google. Google's guidance is stricter: none, or as little as possible. [J]

### 4.2 Our limits

| Image type | Words | Lines | Text area (share of canvas) | Label |
|---|---|---|---|---|
| Social photo (default: a real or real-looking photo that shows the point, 2 to 5 words in a calm corner, or no words at all) | 4-5 headline, optional sub of 10 or fewer | headline 1-3, sub 1-2 | 30% or less | [J] owner rule for headline |
| Ad static | 4-5 headline plus CTA label | 1-3 | 30% or less | [J] |
| Google image asset | 0 | 0 | 0% | [P3] |
| Carousel slide | 25 or fewer | up to 6 | 40% or less | [J] |
| Infographic | 75 or fewer | blocks of 1-2 lines | 50% or less | [J] |
| Blog cover or og card | title, 80 characters or fewer | 3 | 35% or less | [J] |
| Story or Reel cover | 3-6 | 2 | 20% or less | [J] |

Owner's rule says nothing longer than the headline goes on the image. The app's card adds a subline. Keep the subline off by default; allow it only for carousels, infographics and blog covers. [J]

Text area = sum of line boxes (width x line height) divided by canvas area. A 2-line headline at 96 px across 888 px is about 204,000 of 1,458,000 px, or 14%. [J]

## 5. Type size and what it looks like on a phone

### 5.1 The math

A feed image fills the phone's width. Common phones are about 390 points wide. [J] So:

points on screen = pixels on a 1080 canvas x 390 / 1080 = pixels x 0.36

For a 1200 wide link card: pixels x 0.325. A thumbnail or grid tile about 130 points wide: pixels x 0.12.

| Size on 1080 canvas | On phone | Use | Verdict |
|---|---|---|---|
| 24 px | 8.7 pt | nothing | fail |
| 28 px | 10 pt | legal line only, if unavoidable | weak |
| 32 px | 11.5 pt | labels, axis text, source line | floor |
| 40 px | 14.4 pt | sub line, checklist items | good |
| 53 px | 19 pt | counts as "large" only if bold | good |
| 66 px | 24 pt | counts as large at any weight | good |
| 96 px | 35 pt | headline | strong |
| 120 px | 43 pt | short headline | strong |
| 200-360 px | 72-130 pt | big number | strong |

The WCAG "large text" line is 24 px regular or about 18.7 px bold in CSS terms. [P1] On a 1080 canvas shown at 390 wide that is about 66 px regular or 52 px bold. [J]

### 5.2 Minimums by role

| Role | 1080 wide | 1200 wide link | 1280x720 thumbnail | Label |
|---|---|---|---|---|
| Headline | 72 min, 96-120 target | 80 min | 90 min | [J] |
| Sub line | 40 | 44 | 48 | [J] |
| Body, list item | 36 | 40 | do not use | [J] |
| Label, source, business name | 32 | 34 | 40 | [J] |

If the headline does not fit at 72 px in 3 lines, rewrite it. Do not shrink it. The app already stops at 72. [J]

## 6. Fonts

| Decision | Rule | Label |
|---|---|---|
| Families | 1, or 2 at most (display plus text) | [J] |
| Weights | 2: 700 or 800 for headline, 400 or 500 for the rest | [J] |
| Brand font | use the business's own font if it has the glyphs; fall back to Inter | [J] |
| Pairing | serif headline with sans body, or one sans at two weights. Never two similar sans | [J] |
| Headline line height | 1.02 to 1.12 | [J] |
| Body line height | 1.3 to 1.45 | [J] |
| Tracking | headline -0.01 to -0.035 em; body 0; all-caps labels +0.05 to +0.08 em | [J] |
| Case | sentence case. No all-caps headlines. All caps only for labels of 1-3 words | [J] |
| Alignment | left for 2+ lines. Center only for one short line or a quote | [J] |
| Thin weights | never below 400 on an image; thin strokes need more contrast | [P1] |
| Line length | 12-24 characters per headline line | [J] |
| Widows | never leave one short word alone on the last line | [J] |
| Numbers | tabular figures in charts and tables | [J] |
| Fake styling | no faux bold, stretched type, outline type, or long drop shadows | [J] |

Reads as dated or template-made [J]:
- Script font for "Sale" or "Thank you".
- Three or more fonts on one card.
- Centered everything with equal spacing everywhere.
- Yellow highlight boxes behind every other word.
- Gradient-filled headline text.
- A "handwritten arrow" pointing at nothing.
- Emoji used as icons.

Serif versus sans: we found no solid evidence that either sells more. Choose by brand fit. [J]

French Canada: test accented capitals (É, À, Ç) and the longer French line. French copy often runs longer than English, so reserve a fourth line. [J]

## 7. Color

### 7.1 Contrast rules

| Pair | Minimum | Label |
|---|---|---|
| Body and small text | 4.5:1 | [P1] |
| Large text | 3:1 (we ask 4.5:1 too) | [P1] [J] |
| Logos | exempt | [P1] |
| Chart bars, icons, meaningful lines | 3:1 against neighbors | [J] |
| Text over photo | measure against the lightest pixels behind the text | [J] |

Do not round: 4.47 fails. [P1]

### 7.2 Computed contrast (our math, WCAG formula)

| Text / background | Ratio | Use |
|---|---|---|
| #111111 on #FAFAF7 | 18.1 | app minimal headline, pass |
| #5B5B5B on #FAFAF7 | 6.5 | app minimal sub, pass |
| #2B1A0E on #F6EBDD | 14.2 | app warm headline, pass |
| #6B4F3A on #F6EBDD | 6.4 | app warm sub, pass |
| #F7F7F5 on #101114 | 17.6 | app editorial headline, pass |
| #A7A9AE on #101114 | 8.0 | app editorial sub, pass |
| #FFD400 on #000000 | 14.7 | caption highlight, pass |
| #FFD400 on #FFFFFF | 1.4 | fail |
| #111111 on #FFD400 | 13.2 | pass |
| #FFFFFF on #1D4ED8 (deep blue) | 6.7 | pass |
| #FFFFFF on #16A34A (mid green) | 3.3 | large only |
| #FFFFFF on #15803D (deep green) | 5.0 | pass |
| #FFFFFF on #F97316 (orange) | 2.8 | fail; use #111111 (6.7) |
| #FFFFFF on #DC2626 (red) | 4.8 | pass |

### 7.3 Standing out in the feed

Feeds are mostly near white in light mode and near black in dark mode. Exact hex values change and we did not verify them. [J]

| Card background | Against white | Against black | What to do |
|---|---|---|---|
| #FAFAF7 (minimal) | 1.05 | high | edge disappears in light mode: add a colored band or 2 px darker border |
| #F6EBDD (warm) | 1.18 | high | soft edge; fine with a photo or accent block |
| #101114 (editorial) | high | 1.11 | edge disappears in dark mode: add the accent top bar (app does) or a border |
| saturated brand color | strong in both | strong in both | best default for ads if text passes contrast |

All ratios computed by us. [J]

Rules [J]:
- 3 colors plus neutrals: background, ink, one accent.
- Roughly 60% background, 30% ink and content, 10% accent.
- The CTA uses the accent and nothing else does.
- Red and green never carry meaning alone. Add an icon or word.
- Alternate light and dark cards across a week so the grid does not turn into one block.

### 7.4 What color research does and does not show

- Color effects depend on context: hue, saturation, brightness, product and culture. A major 2014 review says the field is still young. [S27]
- A 2020 meta-analysis of 67 effect sizes found no real evidence that red hurts intellectual performance once publication bias was corrected. Famous color effects can be weak. [S27]
- Unsupported: "blue means trust", "red sells", "color raises recognition 80%". Treat these as folklore. [T27]
- Practical use: color must pass contrast, fit the trade, and stay the same over time. [J]

### 7.5 By industry (fit, not science) [J]

| Business | Base | Accent | Avoid |
|---|---|---|---|
| Home services (plumbing, HVAC, roofing) | white or deep navy | orange or yellow with dark text | pastels, thin type |
| Clinic, dental, med spa | warm white | deep teal or blue | blood red, alarm yellow |
| Restaurant, cafe | photo first; cream or charcoal | one color from the menu or room | blue casts over food |
| Retail shop | brand color block | contrasting solid | five sale colors |
| Online store | product on clean neutral | brand accent | busy gradients behind product |
| B2B, software | near white or near black | one saturated accent | rainbow gradients |

Brand color extraction: the app keeps up to 4 site colors and a primary. Check ink on primary before using primary as a background. [J]

## 8. Layout patterns at 1080x1350

### 8.1 Shared grid

| Item | Value |
|---|---|
| Margin | 96 px (content width 888) |
| Columns | 12 columns of 52 px, gutter 24 px |
| Spacing steps | 8, 16, 24, 48, 96 |
| Content area | y 96-1110 |
| Footer | y 1158-1254: logo left, business name or handle, never larger than the headline |
| Logo | height 56-72 px, width up to 320 px, one place every time. On photos, use a solid tile behind it |
| Hierarchy | 1 hero (number, photo or headline), 1 support, 1 sign-off. Size ratio hero to support at least 2:1 |

All [J].

### 8.2 Patterns (coordinates are x, y, width x height) [J]

| Pattern | Spec | Good for | Fails when |
|---|---|---|---|
| Big number | accent rule 96,200,88x10; number 96,260,888x360 at 300 px; headline 96,660 at 96 px, 2 lines; source line 96,1090 at 32 px | prices, time, counts from facts | number has no unit or source |
| Split (two options) | headline 96,96,888x240; left panel 96,384,432x680; right panel 552,384,432x680; panel label 40 px at top of each | do and don't, option A or B | panels differ in more than one idea |
| Before and after | headline top 96,96; before 96,360,888x360; after 96,744,888x360; labels "Before" and "After" 40 px on solid tags | trades, cleaning, detailing, web design | health, weight, skin (see Guide 12 policy) |
| Checklist | headline 96,96, 2 lines; 3-5 rows starting y 420, row height 128, 48 px box, item text 40-48 px | prep lists, buying guides | more than 5 rows or wrapped items |
| Quote | quote mark 96,160; quote 96,320,888x600 at 64-80 px, 5 lines max; name and role 96,980 at 36 px; face photo 160 px circle only if real and permitted | real reviews, founder view | invented or edited quote |
| Screenshot | headline 96,96; screenshot 96,340,888x780, 24 px radius, one highlight box in accent; crop to the part that matters | software, booking, orders, maps | tiny UI text, private data visible |
| Chart | headline states the takeaway; plot 96,360,888x700; 5 bars or fewer; labels on bars at 36 px; source at 32 px | B2B, money, time | needs a legend to read |
| Annotated photo | photo full bleed; headline on solid block or strong scrim at bottom y 930-1134; up to 3 callouts with 4 px lines, 36 px labels on solid tags | showing what a pro sees | callouts cover the subject |

Example headlines as shapes (4-5 words): "[Service] costs [price] here", "Before you call, check", "[Real number] minutes, not days".

## 9. Photos

| Choice | Use when | Rule | Label |
|---|---|---|---|
| Real person (owner, staff, customer) | trust sales: clinic, trades, restaurant | written consent; face large; looking at camera or at the work | [J] |
| Product | online store, shop | fill 60-80% of frame, plain background for catalog use | [J] |
| Place | restaurant, clinic, showroom | wide, level, daylight, no fisheye | [J] |
| Work in progress | trades, craft | hands and tool visible, real job | [J] |
| Phone shot | social and most feed ads | natural light, sharp, no heavy filter | [J] |
| Polished studio | catalog, Google Shopping, website hero | consistent light and background | [J] |

Evidence on faces: an older study of about 1 million Instagram photos found photos with faces got 38% more likely to get likes and 32% more likely to get comments (published 2014). [S25] A 2022 study of 7,078 posts also found more likes and comments with faces. [S26] Both are correlation, old, and about organic engagement, not sales.

Phone versus polished: we found no large controlled study for still images. Test both. [J]

Google Business Profile: photos must be in focus, well lit, and without significant edits, heavy filters or AI changes. [P18]

Photo reject list [J]: blurry, under 1080 px on the short side, heavy vignette, cluttered background, visible license plates or patient details, someone who did not consent, screens with private data, watermarks.

## 10. Topics, carousels, infographics

### 10.1 Topics that work as an image, by trade [J]

| Business | Image topics | Best pattern |
|---|---|---|
| Local service | price ranges from real quotes, warning signs, before and after, what is included | big number, annotated photo |
| Clinic | what to expect, how to prepare, hours and booking, meet the team (no results claims) | checklist, real photo |
| Restaurant or shop | today's item, how it is made, new arrival, sourcing | full photo with small block |
| Online store | product in use, size guide, what is in the box, real review | product, quote |
| B2B or software | one screen that solves one task, one number, a do and don't | screenshot, chart, split |

Headline types that survive as pictures: price anchor, warning sign, do and don't, checklist promise, one number, named place. Types that need video or text: story, confession, long opinion. Wording is covered in docs/creative-rules.md. [J]

### 10.2 Carousels

| Item | Rule | Label |
|---|---|---|
| Performance | Buffer (52 million+ posts) and Socialinsider (35 million posts) report carousels ahead of single images on engagement. Vendor data, correlation, seen through secondary write-ups, and the gap varies widely by metric | [T28] |
| Counter-signal | one analysis (Ordinal) found Instagram single images slightly ahead | [T28] |
| Default | one image (owner rule). Use a carousel only for a list, steps or a story | [J] |
| Slides | 4-8 social; up to 12 for deep LinkedIn documents | [J] |
| Slide 1 | 4-5 word headline, one visual, "1 of N" or a visible cut-off cue | [J] |
| Middle | one idea per slide, 25 words or fewer, same margins and type sizes | [J] |
| Continuity | same background family, page number, one element bleeding right | [J] |
| Last slide | recap in 3 lines plus one CTA and the business name | [J] |
| Ratio | all slides identical: 1080x1350 | [J] |
| LinkedIn document | PDF, up to 300 pages and 100 MB; LinkedIn pages suggest keeping it under 10 pages | [P10] |

### 10.3 Infographics and charts [J]

- One takeaway, written as the title.
- 3-5 data points. Order by size, not alphabet.
- Bar charts start at zero. No 3D. No pie with more than 3 slices.
- Label bars directly. No legend.
- Highlight one bar in the accent; gray the rest.
- Source and date on the image at 32 px.
- Numbers only from the business's facts or a cited source.
- Repeat the data as text in the caption or page, so search and AI engines can read it.

## 11. AI-made images, accessibility, image search

### 11.1 Tells people notice [J]

Warped hands, mangled lettering, melted edges, repeated textures, shadows going two ways, plastic skin, impossible tools or plumbing, a generic "perfect" room that is not yours.

App rule today: the owner's own photos come first; AI photos fill the gaps (`src/lib/post-photo.ts`). AI prompts ban people, faces, hands, text and logos. Keep that. An AI photo may show the topic or the mood (a brush, a bell, a bag of beans). It must never pose as your work, your product, your team or your place. Every AI photo is looked at before use: warped, fake-looking or off-topic pictures are thrown away. [J]

No clip art. Drawn objects, flat shapes and icon cards are not used on social posts. If no photo passes, use the words alone, large, on the brand colour. [J]

### 11.2 Labels

| Platform | What happens | Label |
|---|---|---|
| Meta ads | "AI info" label for ads created or significantly edited with Meta or third-party AI tools. Minor edits like resize or color fix are excluded. Meta says automated detection of third-party AI use began June 1, 2026. Social issue and political ads need self-disclosure | [P21] |
| Google Ads | Since July 2026 advertisers can add AI labels on image and video ads, Google may label assets made with its own AI tools, and such labels are exempt from overlay rules | [P22] |
| LinkedIn | Images with C2PA content credentials show a C2PA icon; click shows the source data | [P23] |

Do: record on each image whether AI made or edited it, set the platform's disclosure where offered, and do not strip credentials to dodge a label. [J]

### 11.3 Copyright

- The US Supreme Court declined to hear Thaler v. Perlmutter on March 2, 2026, leaving in place the rule that copyright needs a human author. [P24]
- A business should assume it may not be able to stop others reusing a purely AI-made picture. [J]
- Risk in the other direction also exists: a generator can output something close to a protected work or mark. Human review before use. [J]
- Canada's position was not researched.

### 11.4 Accessibility and alt text

| Case | Alt text shape | Label |
|---|---|---|
| Text card | the exact words on the card, then what kind of card | [J] |
| Photo | who or what, action, place: "[Staff name] replacing a water heater in a [city] basement" | [J] |
| Chart | type, takeaway, key numbers | [J] |
| Screenshot | app screen name and what is highlighted | [J] |
| Decoration | empty alt | [J] |
| AI picture | describe it; do not imply it is a real photo | [J] |

- Aim for 1 sentence, about 125 characters or fewer. That length is practice, not a platform rule. [J]
- Do not start with "Image of". Do not stuff keywords; Google calls that out. [P19]
- LinkedIn alt text is optional on image ads, so fill it. [P9]
- Never put key facts only inside the image. Repeat price, date and offer in the text. [J]

Good: "Checklist card: 4 things to do before your first [service] visit". Bad: "[city] plumber best plumbing plumber near me".

### 11.5 Image SEO and AI engines

- Google uses alt text, computer vision and page text together to understand an image. Alt text is the most important image attribute. [P19]
- File names give very light clues. Use descriptive names. [P19]
- To suggest the preview image, set `og:image` or schema `primaryImageOfPage` / `image`. Google says to pick a representative image, not a logo, not one with text, not an extreme ratio. [P19]
- This conflicts with text-card blog covers. Fix: keep the text card for social previews if wanted, and add a text-free real photo as the schema `image` and as the first in-page image. [J]
- Google says its normal image practices cover generative AI features and no special markup or AI file is needed. [P20]
- We found no official statement on how ChatGPT, Claude or Perplexity read images. Assume they rely on page text and alt text. [J]

## 12. What works, what does not, what is trending

### What works

| Item | Why | Evidence | Do this |
|---|---|---|---|
| 4:5 feed images | more screen space | [P7] [P9] | default 1080x1350 |
| One idea per image | read in 2 seconds | [J] | one hero element |
| Big high-contrast headline | legible on phones | [P1] | 96 px or more, 4.5:1 |
| Real faces and work | trust; faces linked with engagement | [S25] [S26] | use the brand library |
| Text-free Google versions | required or advised | [P3] [P4] | export a clean crop |
| Consistent template family | recognition | [J] | 3-4 layouts, rotate |

### What does not work

| Item | Why | Evidence | Do this |
|---|---|---|---|
| Only words on a color or gradient | nothing to look at; repeats the caption | owner feedback | show one real thing in a photo |
| A headline in two pieces ("No more blank screen, 11pm") | reads like nonsense | owner feedback | one natural phrase ("Blank screen at 11pm?") |
| Paragraphs on images | unreadable | [J] | move to caption |
| Square posts for Instagram | grid crop cuts 135 px a side | [T12] | use 4:5 |
| Text in the Reels bottom third | covered by interface | [P6] | stay above y 1248 |
| White text on orange or yellow | 2.8:1 and 1.4:1 | our math | dark ink |
| Stock-looking or AI people | owner rule; looks fake | [J] | real photos |
| Collages, blur, borders in Google assets | disapproval | [P3] | single clean image |
| Color chosen from "color psychology" charts | unsupported | [S27] [T27] | choose by contrast and fit |

### Trending (second half 2026)

| Item | Why | Evidence | Do this | How long [J] |
|---|---|---|---|---|
| Visibly human, textured design | reaction to smooth AI look | [T30] | real photo, grain, hand-marked circle used sparingly | 1-2 years |
| Phone screenshots and notes as design | feels like a real person | [T30] | only real, private data removed | 6-12 months |
| AI labels on ads | platform and law driven | [P21] [P22] | plan for labels | permanent |
| Native 3:4 uploads | taller grid | [T12] | optional; keep 4:5 safe | permanent but support uneven |
| Nostalgia and retro styling | trend reports | [T30] | only if it fits the brand | 6-12 months |

Looks that are wearing out [J]: glossy 3D blobs, purple-blue gradient heroes, AI illustration with soft glow, pastel card with centered sans and a tiny logo.

## 13. Micro-task tree

- Sizes: pick surface; pick master ratio; render; check minimum pixels; check weight; name file
- Safe zones: load zone for placement; place text inside; check grid crop; check button overlap
- Text: count headline words; count all words; measure text area; check line count; check last-line widow
- Type: load brand font; check glyphs; fall back; set size by role; check minimum px; set line height and tracking
- Color: extract brand colors; test ink pairs; pick background; test accent; add edge border if near feed color; test over photo pixels
- Layout: choose pattern from topic; place on grid; set hierarchy; place logo; add source line
- Photo: pull from library; check consent flag; check sharpness and size; crop to focal point; skip if faces not permitted
- Carousel: split idea into slides; write slide 1; keep margins; number slides; build recap and CTA slide; export PDF for LinkedIn
- Chart: verify data; state takeaway; sort; label directly; add source and date
- AI image: decide if allowed; generate with bans; human review; record origin; set disclosure
- Accessibility: write alt; send alt to each platform; repeat facts in caption
- Image SEO: descriptive file name; alt; og:image; text-free schema image; image sitemap check
- Review: run code checks; phone preview at 390 wide; owner approval

## 14. What the app does today

| Task group | Status | Evidence | Missing micro tasks |
|---|---|---|---|
| Feed, story, link, wide sizes | DONE | `src/lib/image-formats.ts`, `image-variants.ts` | 1.91:1 at 1200x627/628; 2:3; 4:3 for Google Business |
| Platform to size mapping | PARTIAL | `formatForPlatform` sends linkedin and x to 16:9 | offer 4:5 for LinkedIn; picture for Google Business posts |
| Safe zones | PARTIAL | `STORY_SAFE` in `image-formats.ts` | ad zone 14/35/6; side margins; grid-crop check |
| Picture shows the point | DONE | `src/lib/post-photo.ts` plans one photo per post, checks it against the headline and retakes once; the owner's own photos are tried first | more of the owner's photos on file |
| Card styles and margins | DONE | `src/lib/social-card.ts` (96 px margin, 4 styles), `src/lib/card-layouts.ts` + `card-layout-draw.ts` (4 layouts: classic, poster, split, inset; the next image never repeats the last one, photos use the last three) | pattern layouts that carry a source (number, checklist, chart, quote) |
| Font minimums | PARTIAL | headline floor 72 px | subline rule, footer 36 px ok; no role checker |
| Brand font | MISSING | `brand-kit.ts` reads fonts; `social-card.ts` uses Inter only | load brand font with glyph fallback |
| Contrast | PARTIAL | `card-layouts.ts` `contrast`: headline 4.5:1 and accent 3:1 on every card style and layout, tested on 226 brand colors (`scripts/test-card-layouts.ts`) | measure the photo behind the words on a full-photo image |
| Text over photo | PARTIAL | `photo-render.ts` scrim | sample real pixels; raise scrim when under 4.5:1 |
| Clean image for Google | MISSING | no text-free export path seen | export photo only |
| Carousel and documents | MISSING | none seen | slide builder, PDF export |
| Alt text | PARTIAL | cards use headline; `social/providers/linkedin.ts` line 73 sends post title | pass the image's own alt |
| AI origin and labels | PARTIAL | `post-images.ts` stores "AI-made picture" alt and `ai_scene` kind | platform disclosure flags; keep credentials |
| Photo intake | DONE | `photo-render.ts` (orient, resize, drop EXIF), `library/` tags and `qualityOk` | sharpness and consent checks |
| Blog cover | DONE | `blog-cover.ts` 1200x630, alt up to 120 | text-free schema image |
| Email image checks | PARTIAL | `email-campaigns/qa.ts` flags missing alt | weight and width checks |
| Human review | HUMAN | approval flow | 390 px phone preview |

## 15. Top 10 to build first

1. Two vertical safe zones, organic and ad. Extend `image-formats.ts`; make `playbook.ts` and `concepts.ts` read from it.
2. WCAG contrast function and gate. Extend `social-card.ts` (reuse `luminance` from `brand-kit.ts`).
3. Pixel-based contrast for photo cards. Extend `photo-render.ts`.
4. One `image-checks.ts` (new) running section 16 on every render.
5. Text-free export for Google assets and schema image. Extend `image-variants.ts`, `blog-cover.ts`.
6. Layout patterns: big number, checklist, quote (split, poster and inset are built in `card-layouts.ts`); let the picture idea in creative review choose one.
7. Real alt text stored per image and sent to LinkedIn and others. Extend `post-images.ts`, `social/providers/linkedin.ts`.
8. Brand font in cards with fallback. Extend `brand-kit.ts`, `social-card.ts`.
9. Carousel and LinkedIn document builder. New file beside `social-card.ts`.
10. AI origin flag carried to publish and ad creation. Extend `post-images.ts`, `metaads/graph.ts`.

## 16. Ready-to-use checklist (code can run most of it)

| # | Check | Pass when | How |
|---|---|---|---|
| 1 | Size and ratio | matches placement table, ratio within 1% | read dimensions |
| 2 | Weight and type | JPEG or PNG; under placement max and our target | file bytes |
| 3 | Headline | 4-5 words | count (`creative/checks.ts` `headlineProblems`) |
| 4 | Total words | within section 4.2 | count rendered strings |
| 5 | Text area | at or under limit | sum line boxes |
| 6 | Smallest type | 32 px or more at 1080 | layout values |
| 7 | Headline size | 72 px or more | layout values |
| 8 | Contrast | every text 4.5:1 | ratio; for photos use the 95th percentile luminance behind light text, 5th behind dark |
| 9 | Safe zone | all text boxes and logo inside | box math |
| 10 | Grid crop | nothing in the cut strip on Instagram | box math |
| 11 | Edge | background differs from white and black, or has border | ratio 1.5+ or border (our threshold) |
| 12 | Glyphs | all characters in font | app `covered()` |
| 13 | Google asset | no text, no logo, one image, not blurred | flag plus sharpness score |
| 14 | Alt | present, not keyword stuffed, not "image of" | string rules |
| 15 | Claims | numbers only from facts; no best or #1 | `copyProblem` |
| 16 | People | real, consent flag true, never AI | library tags |
| 17 | AI flag | recorded and disclosure set | metadata |
| 18 | Phone look | readable in 2 seconds at 390 wide | human |
| 19 | Shows the point | a photo that matches the headline; never clip art | picture kind is photo or ai_scene; the photo check passed |

## 17. Could not verify

- A current official Instagram statement on the 3:4 grid crop. Official upload pages disagree on 3:4 versus 4:5.
- Exact light and dark feed background hex values.
- YouTube's current thumbnail size cap on the live help page.
- Official per-platform alt text character limits.
- Apple's minimum text size (the page did not load its tables).
- Gmail image width guidance from Google itself.
- Canadian copyright treatment of AI images.
- Any controlled study of phone-shot versus studio stills, or of text amount after 2020.
- X link card specs and any X or Threads safe zones.
- How non-Google AI engines process images.

## 18. Sources

All read 2026-12-21.

1. Understanding SC 1.4.3 Contrast (Minimum), W3C WAI, current. https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
2. Facebook removes the 20% text limit on ad images, Search Engine Journal, 2020-09-23. https://www.searchenginejournal.com/facebook-removes-the-20-text-limit-on-ad-images/381844/
3. Image assets format requirements, Google Ads Policy Help, current. https://support.google.com/adspolicy/answer/10347108
4. Responsive display ads best practices, Google Ads Help, current (search only). https://support.google.com/google-ads/answer/9823397
5. Performance Max asset group best practices, Google Ads Help, current. https://support.google.com/google-ads/answer/14528220
6. Instagram Reels image ad specs, Meta Ads Guide, current. https://www.facebook.com/business/ads-guide/update/image/instagram-reels
7. Facebook Feed image ad specs, Meta Ads Guide, current (search only). https://www.facebook.com/business/ads-guide/update/image
8. Images in link shares, Meta for Developers, current. https://developers.facebook.com/docs/sharing/webmasters/images/
9. Single image ads specifications, LinkedIn Help, current. https://www.linkedin.com/help/lms/answer/a426534
10. Document ads specifications, LinkedIn Help, current (search only). https://www.linkedin.com/help/lms/answer/a493903
11. Image resolution of photos you share, Instagram Help, current (search only). https://help.instagram.com/1631821640426723
12. Instagram's new grid layout, Kapwing, 2025. https://www.kapwing.com/resources/instagrams-new-grid-layout-size-and-dimensions-2025/
13. Instagram image size, Buffer, current. https://buffer.com/resources/instagram-image-size/
14. Threads API overview, Meta for Developers, about 2025 (search only). https://developers.facebook.com/documentation/threads/overview
15. How to post photos or GIFs, X Help, current (search only). https://help.x.com/en/using-x/posting-gifs-and-pictures
16. Review ad specs and Pin specs, Pinterest Help, several years old (search only). https://help.pinterest.com/en/business/article/pinterest-product-specs
17. Add video thumbnails, YouTube Help, current. https://support.google.com/youtube/answer/72431
18. Photo guidelines, Google Business Profile Help, current. https://support.google.com/business/answer/6103862
19. Image SEO best practices, Google Search Central, current. https://developers.google.com/search/docs/appearance/google-images
20. Guide to optimizing for generative AI features, Google Search Central, 2026 (search only). https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
21. How AI-generated images in ads are identified and labeled, Meta Help, and Meta transparency pages, 2025-2026 (search only). https://www.meta.com/help/artificial-intelligence/355108217670024/
22. Updates to AI labeling requirements (July 2026), Google Ads Policy Help. https://support.google.com/adspolicy/answer/17257106
23. Content Credentials, LinkedIn Help, current (search only). https://www.linkedin.com/help/linkedin/answer/a6282984
24. Supreme Court refuses to hear case on AI authorship, Holland & Knight, 2026-03. https://www.hklaw.com/en/insights/publications/2026/03/the-final-word-supreme-court-refuses-to-hear-case-on-ai-authorship
25. Faces engage us, Bakhshi, Shamma, Gilbert, CHI 2014 (search only). http://eegilbert.org/papers/chi14.faces.bakhshi.pdf
26. Instagram posts with faces and sentiment, Frontiers in Communication, 2022 (search only). https://www.frontiersin.org/journals/communication/articles/10.3389/fcomm.2022.824119/full
27. Color research overview: Elliot and Maier, Annual Review of Psychology 2014; Gnambs, Psychonomic Bulletin and Review 2020 (seen through search summaries, including https://fifteenthmeridian.com/blog/colour-psychology-evidence-2026).
28. Carousel engagement data from Buffer and Socialinsider, via secondary pages, 2026 (search only). https://oakgen.ai/blog/do-carousels-perform-better-what-2026-data-says
29. Review and decrease the size of marketing emails, HubSpot Knowledge Base, current (search only). https://knowledge.hubspot.com/marketing-email/review-and-decrease-the-size-of-marketing-emails
30. 2026 design trends, Adobe Express and other trend write-ups, 2026 (search only). https://www.adobe.com/express/learn/blog/design-trends-2026
31. YouTube Shorts ads, Google, current (search only). https://business.google.com/us/ad-solutions/youtube-ads/shorts-ads/
