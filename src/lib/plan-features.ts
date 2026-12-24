// What each plan includes, in owner words. Single list for the pricing page, the homepage, the
// upgrade screen and anywhere else a plan is described. Plans set 2026-11-26, prices 2026-12-04 (owner decision):
// Prices set 2026-12-24 (owner decision): Free $0, Starter $29, Pro $79, Growth $199 (lib/constants.ts).
// The counts below must match lib/plan-limits.ts (the one table of limits).
//   Free    $0   = one weekly check + one finished blog post a month, no card.
//   Starter $29  = the weekly marketing basics for 1 location: AI search checks, 4 blog posts, 1 social post and
//                  1 Google post a week, a reply to every Google review, fixes, Monday report (owner, 2026-12-24).
//   Pro     $79  = more of everything + review requests, customer emails (written by us, sent by their email
//                  platform), lead tracking, competitor benchmarking, autopilot, up to 3 locations.
//   Growth  $199 = Pro + Google and Meta ads for 2 ad accounts, up to 5 locations (+$49/mo per additional ad account).
//                  Early access (no checkout) until Google and Meta approve ads access.
// Only shipped features go here. Growth lives in lib/growth.ts with its early-access switch.
export { GROWTH_FEATURES } from "@/lib/growth"

export const FREE_FEATURES = [
  "Every week, a check of what ChatGPT, Gemini, Claude and Perplexity say about you",
  "One finished blog post a month, ready for you to approve",
  "No card and no contract",
  "Upgrade any time. Everything I've made stays",
]

export const STARTER_FEATURES = [
  "Every week, a check of what ChatGPT, Gemini, Claude and Perplexity say about you",
  "4 blog posts a month, written and ready for you to approve",
  "A social post every week, ready to publish in one tap",
  "A Google post every week, and a reply drafted for every review",
  "Wrong facts corrected and website fixes, so AI names you",
  "A Monday report in your inbox",
]

export const PRO_FEATURES = [
  "Everything in Starter, with more of it: 3 social posts and 2 Google posts a week, 8 blog posts a month",
  "Review requests written for you, with a QR card for your counter",
  "Customer emails written for you, ready to send in your email platform",
  "See which calls, emails and forms your marketing brought in",
  "See what your competitors are doing and how you compare",
  "Up to 3 locations, priority chat support, and posts you choose publish on their own",
]
