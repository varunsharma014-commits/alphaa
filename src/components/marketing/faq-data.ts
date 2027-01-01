// Homepage FAQ content. Plain module so the server page can emit FAQPage
// structured data from the same source the accordion renders. AI engines lift
// these answers word for word, so every line here must be true today.
// `group` files each question under a topic in FaqSection (the accordion's filter pills).
export type FaqGroup = "Getting started" | "Results" | "Agencies and other tools" | "Pricing and cancelling" | "Access and safety"
export const FAQ_GROUPS: FaqGroup[] = ["Getting started", "Results", "Agencies and other tools", "Pricing and cancelling", "Access and safety"]

export const faqs: { q: string; a: string; group: FaqGroup }[] = [
  {
    q: "What does Agent Winnie actually do?",
    a: "I’m Agent Winnie, an AI agent that runs your marketing, so you can run your business. Every week I check who ChatGPT, Gemini, Claude and Perplexity name, fix your website for Google and AI search, and write your blog posts. On Pro I also write posts for your Google listing (your Google Business Profile), reply to reviews, write 3 social posts a week with photos, ready to publish in one tap, write emails that bring customers back and put them in your email platform, and show which calls and forms your marketing brought in. On Growth (early access) I add Google and Meta ads, when ads open. Everything is in your voice, and you approve with one tap.",
    group: "Getting started",
  },
  {
    q: "How is this different from a marketing agency?",
    a: "Search marketing agencies often charge $1,000+ a month, for example $12,000+ a year, and you still wait on them for every post. Agent Winnie starts at $29 a month ($348 a year) for AI search. I do the work myself every week and tell you in plain English what I did. Social media, Google posts, review replies and email come with Pro at $79 a month. Month to month, no contract.",
    group: "Agencies and other tools",
  },
  {
    q: "Do I need to know anything about marketing or websites?",
    a: "No. I’m built for business owners, not marketers. I do the work, then tell you what I did. If you can tap \"Approve\", you can use Agent Winnie.",
    group: "Getting started",
  },
  {
    q: "What's this 'AI search' thing?",
    a: "More customers now ask ChatGPT, Gemini, Claude and Perplexity questions like \"Who's a good dentist near me?\" instead of scrolling through links. The AI names a handful of businesses, not ten pages of results. If it doesn't know enough about yours, it names your competitors.",
    group: "Getting started",
  },
  {
    q: "Is there a guarantee?",
    a: "Yes. If AI names you in fewer than 1 in 10 answers after your first 90 days on a paid plan, your next month is free. I ask ChatGPT, Gemini, Claude and Perplexity your customers' questions every week, automatically, and count every answer. The credit is applied for you if your plan is still active at day 90, and you get a 90-day report either way. There's also a 30-day money-back promise on your first payment. Nobody controls what an AI says, so no one can honestly promise a ranking.",
    group: "Results",
  },
  {
    q: "How soon will I see results?",
    a: "You see the work in your first week: I check the four AIs, show who they name today, and start drafting fixes for you to approve. Changes to what AI says about you usually take weeks, not days, because each AI updates on its own schedule.",
    group: "Results",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. It's month to month and you can cancel online in a minute. No contract, no phone call.",
    group: "Pricing and cancelling",
  },
  {
    q: "Which marketing does it handle?",
    a: "On every paid plan: a weekly check of what ChatGPT, Gemini, Claude and Perplexity say about you, website fixes, blog posts, social posts and Google posts with images in your brand ready to publish in one tap, and replies to your reviews. Pro does more of each (3 social posts and 2 Google posts a week) and adds review requests, email marketing and lead tracking. On Growth (early access): Google and Meta ads for 2 ad accounts, when ads open.",
    group: "Getting started",
  },
  {
    q: "What kinds of businesses is this for?",
    a: "Mainly local, owner-run businesses in the US and Canada: dentists, med spas, lawyers, HVAC, plumbers and other home services, and restaurants. It also works for small SaaS and online businesses.",
    group: "Getting started",
  },
  {
    q: "Will it post something without asking me?",
    a: "Only if you tell me to. Everything waits for your OK, and every change I make to your website is logged and can be undone. On Pro you can turn on Autopilot, and then I publish the kinds of posts you choose after a stop window. Starter has nothing that publishes without asking.",
    group: "Access and safety",
  },
  {
    q: "Do I need to give you my website login or hosting passwords?",
    a: "No. You connect Google with one secure approval that you can revoke anytime. For your website, I work through the Agent Winnie WordPress plugin, or I email your web person the exact change. Shopify and Webflow apps are coming soon. I never need your passwords.",
    group: "Access and safety",
  },
  {
    q: "How does it handle my Google listing (Google Business Profile)?",
    a: "Through Google's official Business Profile API, after you connect. On Pro, I draft 2 Google posts a week and reply to your reviews, and you approve each one with a tap.",
    group: "Getting started",
  },
  {
    q: "How much does it cost?",
    a: "Starter is $29 a month for the weekly basics: AI search checks, 4 blog posts, a social post and a Google post a week, and replies to your reviews. Pro is $79 a month and does more of each, plus review requests, email, lead tracking and up to 3 locations. Growth adds Google and Meta ads for 2 ad accounts and up to 5 locations at $199 a month, in early access, plus $49 a month for each additional ad account. Paying yearly gives you two months free: Starter $24, Pro $66 and Growth $166 a month. The Free plan costs nothing. You can try it free first at agentwinnie.ai/start: give me your website and I show what AI says about you and plan your first week of marketing.",
    group: "Pricing and cancelling",
  },
]
