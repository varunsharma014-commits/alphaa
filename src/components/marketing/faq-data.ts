// Homepage FAQ content. Plain module so the server page can emit FAQPage
// structured data from the same source the accordion renders. AI engines lift
// these answers word for word, so every line here must be true today.
// `group` files each question under a topic in FaqSection (the accordion's filter pills).
export type FaqGroup = "Getting started" | "Results" | "Agencies and other tools" | "Pricing and cancelling" | "Access and safety"
export const FAQ_GROUPS: FaqGroup[] = ["Getting started", "Results", "Agencies and other tools", "Pricing and cancelling", "Access and safety"]

export const faqs: { q: string; a: string; group: FaqGroup }[] = [
  {
    q: "What does Alphaa actually do?",
    a: "Alphaa is an AI agent that runs your marketing, so you can run your business. Every week it checks who ChatGPT, Gemini, Claude and Perplexity recommend, fixes your website for Google and AI search, and writes your blog posts. On Pro it also writes your Google Business Profile posts, replies to reviews, writes 3 social posts a week with branded images, ready to publish in one tap, writes emails that bring customers back and puts them in your email platform and shows which calls and forms your marketing brought in. On Growth (early access) it adds Google and Meta ads, when ads open. Everything is in your voice, and you approve with one tap.",
    group: "Getting started",
  },
  {
    q: "How is this different from a marketing agency?",
    a: "Search marketing agencies often charge $1,000+ a month, for example $12,000+ a year, and you still wait on them for every post. Alphaa starts at $99 a month ($1,188 a year), does the work itself every week, covers Google and the answers AI gives, and tells you in plain English what it did. Month to month, no contract.",
    group: "Agencies and other tools",
  },
  {
    q: "Do I need to know anything about marketing or websites?",
    a: "No. Alphaa is built for business owners, not marketers. It does the work, then tells you what it did. If you can tap \"Approve\", you can use Alphaa.",
    group: "Getting started",
  },
  {
    q: "What's this 'AI search' thing?",
    a: "More customers now ask ChatGPT, Gemini, Claude and Perplexity questions like \"Who's a good dentist near me?\" instead of scrolling through links. The AI names a handful of businesses, not ten pages of results. If it doesn't know enough about yours, it names your competitors.",
    group: "Getting started",
  },
  {
    q: "Is there a guarantee?",
    a: "Yes. If none of ChatGPT, Gemini, Claude or Perplexity names your business within your first 90 days on a paid plan, your next month is free. I check all four for you every week, automatically, and the credit is applied for you if your plan is still active at day 90. There's also a 7-day refund on your first charge. Nobody controls what an AI says, so no one can honestly promise a ranking.",
    group: "Results",
  },
  {
    q: "How soon will I see results?",
    a: "You see the work in your first week: the agent checks the four AIs, shows who they name instead of you, and starts drafting fixes for you to approve. Changes to what AI says about you usually take weeks, not days, because each AI updates on its own schedule.",
    group: "Results",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. It's month to month and you can cancel online in a minute. No contract, no phone call.",
    group: "Pricing and cancelling",
  },
  {
    q: "Which marketing does it handle?",
    a: "On every plan: a weekly check of what ChatGPT, Gemini, Claude and Perplexity say about you, website fixes for Google and AI search, and blog posts. On Pro: Google Business Profile posts, review replies, 3 social posts a week with images in your brand, ready to publish in one tap, email marketing and lead tracking. On Growth (early access): Google or Meta ads for 1 ad account, when ads open.",
    group: "Getting started",
  },
  {
    q: "What kinds of businesses is this for?",
    a: "Mainly local, owner-run businesses in the US and Canada: dentists, med spas, lawyers, HVAC, plumbers and other home services, and restaurants. It also works for small SaaS and online businesses.",
    group: "Getting started",
  },
  {
    q: "Will it post something without asking me?",
    a: "No. Nothing goes live until you tap approve, and every change it makes to your website is logged and can be undone. You choose what it can do on its own, for example Google Business Profile and blog posts on Pro. Social posts wait for you to publish them with one tap.",
    group: "Access and safety",
  },
  {
    q: "Do I need to give you my website login or hosting passwords?",
    a: "No. You connect Google with one secure approval that you can revoke anytime. For your website, Alphaa works through its WordPress plugin or its Shopify and Webflow apps, or it emails your web person the exact change. It never needs your passwords.",
    group: "Access and safety",
  },
  {
    q: "How does it handle my Google Business Profile?",
    a: "Through Google's official Business Profile API, after you connect. On Pro, it drafts 4 posts a week and replies to your reviews, and you approve each one with a tap.",
    group: "Getting started",
  },
  {
    q: "How much does it cost?",
    a: "Starter is $99 a month for AI search: getting named by ChatGPT, Gemini, Claude and Perplexity. Pro is $499 a month and adds everything except ads: social media, Google posts, review replies, email, lead tracking and up to 3 locations. Growth adds Google or Meta ads for 1 ad account at $799 a month, in early access, plus $200 a month for each additional ad account (Google or Meta). Paying yearly takes 15% off: Starter $84, Pro $424 and Growth $679 a month. You can try it free first at alphaa.app/start: give it your website and it shows what AI says about you and plans your first week of marketing.",
    group: "Pricing and cancelling",
  },
]
