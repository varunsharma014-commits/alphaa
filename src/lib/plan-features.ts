// What each plan includes, in owner words. Single list for the pricing page, the homepage, the
// upgrade screen and anywhere else a plan is described. Plans set 2026-11-26, prices 2026-12-04 (owner decision):
// Prices set 2026-12-24 (owner decision): Free $0, Starter $29, Pro $79, Growth $199 (lib/constants.ts).
// The counts below must match lib/plan-limits.ts (the one table of limits).
//   Free    $0   = one weekly check + one finished blog post a month, no card.
//   Starter $29  = AI search (AEO) only: getting named by ChatGPT, Gemini, Claude and Perplexity.
//   Pro     $79  = everything except ads: + social, Google Business Profile posts, review
//                  replies, customer emails (written by us, sent by their email platform), lead tracking, up to 3 locations.
//   Growth  $199 = Pro + Google or Meta ads for 1 ad account (+$200/mo per additional ad account, Google or Meta).
//                  Early access (no checkout) until Google and Meta approve ads access.
// Only shipped features go here. Growth lives in lib/growth.ts with its early-access switch.
export { GROWTH_FEATURES } from "@/lib/growth"

export const FREE_FEATURES = [
  "A weekly check of what ChatGPT, Gemini, Claude and Perplexity say about you",
  "1 finished blog post a month, ready for you to approve",
  "1 business location",
  "Upgrade any time. Everything I've made stays",
]

export const STARTER_FEATURES = [
  "Weekly checks of what ChatGPT, Gemini, Claude and Perplexity say about you",
  "10 questions your customers ask, put to AI every week",
  "Wrong facts AI states about you caught, and corrected once you confirm",
  "Your name, address and phone checked on the profiles and directories AI reads",
  "Website fixes so AI can read and name you",
  "4 blog posts a month that answer what customers ask AI",
  "The questions AI answers without you, and how to win them",
  "Monday report by email",
  "1 business location",
  "Email support",
]

export const PRO_FEATURES = [
  "Everything in Starter",
  "3 branded social posts a week for Facebook, Instagram and LinkedIn, ready to publish in one tap",
  "2 Google posts a week on your listing",
  "Replies to your Google reviews, in your voice",
  "Review requests written for you to send, with your review link and a QR card for your counter",
  "Customer emails written for you, ready to send in your email platform (Klaviyo, Mailchimp, Brevo…)",
  "See which calls, emails and forms your marketing brought in",
  "8 blog posts a month and 20 customer questions checked every week",
  "Competitor benchmarking",
  "Up to 3 business locations",
  "Autopilot: posts you choose can publish on their own",
  "Priority chat support",
]
