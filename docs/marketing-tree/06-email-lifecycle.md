# Email, SMS, lifecycle and retention

## 1. Email foundations

### 1.1 Deliverability

- Domain setup: SPF; DKIM; DMARC; custom return path; branded tracking domain; BIMI
- Sending identity: from name; from address; reply-to that is read; sub-domain for marketing
- Warm-up: new domain ramp; volume steps; engaged contacts first
- List health: double opt-in; remove hard bounces; sunset inactive contacts; spam-trap checks; role addresses
- Monitoring: inbox placement tests; Google Postmaster Tools; bounce rate; complaint rate under 0.1%; blocklist checks
- Content factors: text-to-image ratio; link count; link domains; no URL shorteners; plain-text version

### 1.2 List growth

- Sign-up points: site footer; pop-up; exit intent; inline blog forms; checkout box; landing pages; social bio; QR in store
- Lead magnets: checklist; template; guide; calculator; discount; free trial; webinar; quiz result
- Form copy: headline; benefit; fields (as few as possible); button text; consent line
- Consent: express vs implied (CASL); records of consent; date and source stored
- Welcome hand-off: instant delivery; tag by source; tag by interest

### 1.3 Data and segments

- Fields: name; company; role; industry; location; plan; sign-up date; last purchase; lifetime value
- Behaviour: opens; clicks; pages viewed; products viewed; cart; purchases; feature use
- Segments: new; engaged; at-risk; lapsed; VIP; by industry; by product; by stage
- Sync: CRM; store; app events; ad platforms; clean-up of duplicates

### 1.4 Compliance

- CAN-SPAM; CASL; GDPR where relevant: physical mailing address; working unsubscribe; one-click unsubscribe header; honour within set days; honest subject lines; sender identified

## 2. Email types

### 2.1 Automated flows

- Welcome: email 1 deliver promise; email 2 story; email 3 proof; email 4 offer; timing
- Lead nurture: per industry; per pain; education → proof → ask; exit on reply or purchase
- Onboarding: first step; key action; tips by day; check-in; success milestone
- Abandoned cart: 1 hour; 24 hours; 72 hours; objection answer; incentive last
- Browse abandonment: product viewed; category viewed
- Post-purchase: thank you; how to use; cross-sell; review request; refill reminder
- Trial: start; mid-trial value; ending soon; expired; win-back
- Renewal and billing: upcoming renewal; failed payment (dunning) steps; card expiring
- Re-engagement: "still want these?"; best-of; last chance; sunset
- Win-back: lapsed customers; what is new; offer
- Milestones: birthday; anniversary; usage milestones
- Review and referral asks: timing after value; one-click rating; referral link

### 2.2 Campaigns

- Newsletter: theme; sections; one main story; one CTA; rhythm
- Promotions: launch; sale; seasonal; last call
- Announcements: feature; price change; policy change; event
- Content sends: new post; case study; report
- Surveys: NPS; feedback; research invite

### 2.3 Transactional

- Receipts; shipping; password reset; account alerts; invoices; clear, branded, no heavy promotion

### 2.4 Sales emails

- Proposal send; follow-up ladder (day 1, 3, 5; stop on reply); meeting recap; breakup email; short, plain, one ask

## 3. Writing each email

- Subject line: under about 45 characters; curiosity or benefit; no clickbait; personal where true; test 2 variants
- Preview text: completes the subject; not repeated
- From name: person vs brand; consistent
- Opening line: about them; reference to their context; no "just checking in"
- Body: one idea; short paragraphs; plain words; proof; niche-specific examples
- CTA: one main; button and text link; clear verb
- PS: second chance at the CTA or a dated news hook
- Personalisation: name; company; industry; behaviour; researched facts only
- Hooks and phrases that do well: question subject; number; "quick question"; customer's own words; deadline when real
- Words to avoid: spam triggers; fake urgency; "Re:" tricks
- Design: single column; mobile first; dark-mode safe; alt text; live text, not image text; brand header; footer with address
- QA: links; merge fields; fallback values; render tests; spam score; send to seed list

## 4. Sending and testing

- Timing: day; hour; time zone; frequency caps
- A/B tests: subject; from name; CTA; length; offer; send time; one variable; sample size
- Throttling: batch large sends; engaged first
- Suppression: unsubscribed; bounced; complained; recent buyers for promos

## 5. Email measurement

- Numbers: delivery rate; open rate (directional only); click rate; click-to-open; reply rate; conversion; revenue per send; unsubscribe; complaints
- Flow health: revenue per flow; drop-off by step
- List health: growth rate; churn; engaged share
- Actions: weak subject → test; weak click → fix CTA and offer; high unsubscribes → cut frequency or re-segment

## 6. SMS and messaging

- Consent: express written opt-in; keyword opt-in; records; quiet hours; STOP and HELP handling; carrier registration (10DLC, toll-free)
- Types: welcome; cart reminder; shipping; flash sale; appointment reminder; review ask; two-way support
- Writing: under 160 characters; brand name first; one link; clear ask
- WhatsApp: template approval; opt-in; broadcast; catalogue; click-to-chat ads
- Push and in-app: opt-in prompt timing; segments; deep links; frequency
- Chat: site chat greeting; bot flows; hand-off to a person; lead capture
- Measurement: delivery; click rate; opt-out rate; revenue per message

## 7. Lifecycle and retention

### 7.1 Stages

- Visitor → lead → trial or first purchase → active → repeat or expanded → advocate; define each; one key action per stage

### 7.2 Onboarding

- First-run experience; setup checklist; time to first value; welcome call or video; help content; day 1, 3, 7 nudges

### 7.3 Engagement

- Usage tracking; health score; feature adoption nudges; tips; weekly summary; quiet-week message; milestones

### 7.4 Churn prevention

- Risk signals: usage drop; failed payment; support complaints; no login
- Saves: outreach; training; plan change; pause option
- Cancel flow: reason question; offers by reason (discount for set months, pause, downgrade); confirmation; exit survey
- Dunning: retries; emails; in-app notice; grace period

### 7.5 Expansion

- Upsell triggers: limit reached; feature gated; team growth
- Cross-sell: related product; bundle
- Annual plan offer; add-ons

### 7.6 Loyalty and advocacy

- Loyalty programme: points; tiers; perks
- Referral programme: reward; code; share tools; tracking; payout
- Reviews: ask timing; platform choice; reply to all (detail in 07)
- Customer stories: pick; interview; approve; publish
- Customer events; community; early access

### 7.7 Win-back

- Lapsed list; reason groups; message per reason; offer; timing (30, 60, 90 days)

### 7.8 Retention measurement

- Churn rate; retention by cohort; repeat purchase rate; customer lifetime value; net revenue retention; NPS; time to first value; reasons for leaving

## 8. Creator-tested email practices (from research, Dec 2026)

Source notes: research/email-local-cro-creators.md.

- Flow timing: first welcome email sent at once; abandoned cart at 1 to 4 hours; winback at 60 to 90 days; winback capped at 3 emails
- Sender rules check: SPF; DKIM; DMARC; one-click unsubscribe header; spam complaint rate under 0.10 percent; Postmaster Tools reviewed
- Subject line work: five options per email; one tested against another; preview text written to pair with it; winner logged
