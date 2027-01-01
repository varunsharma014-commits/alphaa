// Tools Agent Winnie connects to, for the homepage logo strip (2026-11-28). Every entry is a real
// integration in lib code (connector/, email-integrations/, social/providers/, gads/, gmb.ts,
// gsc.ts, ga.ts, canva/, ai-engines.ts). Marks are simple-icons 16.38.1 path data (CC0-1.0,
// https://simpleicons.org), drawn in ink/grey and used only to name the tool (nominative use).
// A brand with no simple-icons entry (some were removed at the owner's request) has no `mark`
// and shows a text tile in our own type instead: never copy a logo image for it.
// No mark (no simple-icons entry, or the mark is a wordmark like Wix and Kit) = name only, no letter tile.
// `mark` = the .lg-<mark> class in tool-logos.css, which holds the path and the brand colour. The paths live in
// CSS, not in the page: inline they made the homepage too heavy for Gemini to read (2026-12-21).
export type ToolLogo = { name: string; mark?: string; /** Not connectable yet: shows "Coming soon". */ soon?: boolean }

export const TOOL_LOGOS: ToolLogo[] = [
  { name: "Google Business Profile" },
  { name: "Google Search Console", mark: "googlesearchconsole" },
  { name: "Google Analytics", mark: "googleanalytics" },
  { name: "Google Ads", mark: "googleads" },
  { name: "Facebook", mark: "facebook" },
  { name: "Instagram", mark: "instagram" },
  { name: "LinkedIn" },
  { name: "WordPress", mark: "wordpress" },
  { name: "Webflow", mark: "webflow", soon: true },
  { name: "Shopify", mark: "shopify", soon: true },
  { name: "Wix", soon: true },
  { name: "Canva" },
  { name: "Klaviyo" },
  { name: "Mailchimp", mark: "mailchimp" },
  { name: "Constant Contact", soon: true },
  { name: "Brevo", mark: "brevo" },
  { name: "MailerLite" },
  { name: "ActiveCampaign" },
  { name: "Kit" },
  { name: "ChatGPT" },
  { name: "Gemini", mark: "gemini" },
  { name: "Claude", mark: "claude" },
  { name: "Perplexity", mark: "perplexity" },
]
