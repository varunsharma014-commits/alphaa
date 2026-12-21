import Link from "next/link"
import { MarketSwitcher } from "@/components/layout/MarketSwitcher"
import { CookieSettingsLink } from "@/components/common/CookieSettingsLink"
import { PrivacyChoicesLink } from "@/components/common/PrivacyChoicesLink"
import "@/components/marketing/v3/v3.css"

const footerLinks = {
  Solutions: [
    { href: "/services/social-media-management", label: "Social media management" },
    { href: "/services/ads-management", label: "Ads management" },
    { href: "/services/ai-search-optimization", label: "SEO & AI search" },
    { href: "/services/content-writing", label: "Blog & content writing" },
    { href: "/services/email-marketing", label: "Email marketing" },
  ],
  Product: [
    { href: "/how-it-works", label: "How it works" },
    { href: "/case-studies", label: "Case studies" },
    { href: "/pricing", label: "Pricing" },
    { href: "/studio", label: "Studio" },
    { href: "/compare", label: "Compare" },
    { href: "/integrations", label: "Connections" },
    { href: "/start", label: "Get started" },
    { href: "/refer", label: "Refer & Earn" },
  ],
  Company: [
    { href: "/about", label: "About" },
    { href: "/blog", label: "Blog" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/impressum", label: "Impressum" },
    { href: "/accessibility", label: "Accessibility" },
  ],
}

const engines = ["ChatGPT", "Claude", "Gemini", "Perplexity"]

// Agent Winnie's own brand profiles. Add X here once that account exists. The icon for each label is
// .v3-so--<label> in v3.css.
const socials = [
  {
    href: "https://www.linkedin.com/company/135966599/",
    label: "LinkedIn",
  },
  {
    href: "https://www.facebook.com/61592044887737",
    label: "Facebook",
  },
  {
    href: "https://www.instagram.com/agentwinnieai/",
    label: "Instagram",
  },
  {
    href: "https://medium.com/@agentwinnie",
    label: "Medium",
  },
]

export function Footer() {
  return (
    <footer className="v3 v3-foot">
      <div className="v3-foot__in">
        <div className="v3-foot__grid">
          <div className="v3-foot__brand">
            <Link href="/" className="v3-logo" style={{ marginBottom: 12 }}>
              <span className="v3-orb" aria-hidden="true" />
              agent winnie
            </Link>
            <p style={{ maxWidth: 340 }}>
              Your AI marketing agent. AI search from $299 a month: I work to get you named by ChatGPT, Claude, Gemini and Perplexity. Social media, Google posts, review replies and email come with Pro.
            </p>
            <p style={{ marginTop: 8 }}>{engines.join(" · ")}</p>
            <div className="v3-foot__social">
              {socials.map((s) => (
                <a key={s.label} className={`v3-so v3-so--${s.label.toLowerCase()}`} href={s.href} target="_blank" rel="noopener" aria-label={`Agent Winnie on ${s.label}`} />
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([section, links]) => (
            <div key={section}>
              <h3>{section}</h3>
              <ul>
                {links.map((link) => (
                  <li key={link.href}>{link.href === "/studio" ? <a href={link.href}>{link.label}</a> : <Link href={link.href}>{link.label}</Link>}</li>
                ))}
                {section === "Company" && (
                  <><li><CookieSettingsLink /></li><li><PrivacyChoicesLink /></li></>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="v3-foot__legal">
          <p>AI visibility results vary by business, location, and industry. No specific rankings or revenue outcomes are guaranteed.</p>
          <p>Agent Winnie is not affiliated with, endorsed by, or sponsored by OpenAI, Anthropic, Google LLC, Microsoft Corporation, or Perplexity AI.</p>
          <div className="v3-foot__bottom">
            <p>Copyright © {new Date().getFullYear()} Agent Winnie. All rights reserved.</p>
            <MarketSwitcher />
          </div>
        </div>
      </div>
    </footer>
  )
}
