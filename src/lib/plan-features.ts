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
import { jobCounts } from "@/lib/plan-jobs"
export { GROWTH_FEATURES } from "@/lib/growth"

const c = (p: "free" | "starter" | "pro") => { const n = jobCounts(p); return `${n.jobs} jobs I do for you, across ${n.areas} areas` }

export const FREE_FEATURES = [
  c("free"),
  "Every week, a check of what ChatGPT, Gemini, Claude and Perplexity say about you",
  "One finished piece a month, a blog post or a social post, your pick",
  "A short check of your website each month, with the 3 things to fix first",
  "No card and no contract",
  "Upgrade any time. Everything I've made stays",
]

export const STARTER_FEATURES = [
  c("starter"),
  "Every week: a check of the four assistants, 1 social post and 1 Google post",
  "4 blog posts a month, and a reply drafted for every Google review",
  "Wrong facts caught, and fixes for your site",
  "A Monday report in your inbox",
  "You approve each one in one tap",
]

export const PRO_FEATURES = [
  c("pro"),
  "Everything in Starter, with more: 3 social posts and 2 Google posts a week, 8 blog posts a month",
  "Review requests, customer emails and text messages written for you",
  "See which calls, emails and forms your marketing brought in",
  "Competitor watch, content calendar, your voice, Canva",
  "Autopilot for what you choose, up to 3 locations, and 3 more people on your team",
]
