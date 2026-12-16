// Is the owner's measurement set up so Winnie's reports can be trusted? Pure on what we know about
// the site (lib/tracking-health.ts reads the site; this judges it). Tests: scripts/test-marketing-checks.ts
export type HygieneInput = {
  hasAnalytics: boolean; hasTagManager?: boolean; hasConversionEvent: boolean
  /** Events the site sends (names as sent). */ events?: string[]
  hasConsentBanner?: boolean; servesEu?: boolean; hasPixel?: boolean; hasCallTracking?: boolean; hasUtmLinks?: boolean
  /** Domains the form or checkout sends people to. A second domain breaks the session unless it is linked. */ crossDomains?: string[]
}
export type Hygiene = { level: "fix" | "tip"; code: string; text: string; /** Only the owner can do it. */ owner: boolean }
const EXPECTED = ["generate_lead", "purchase", "contact", "form_submit", "book", "phone_click", "click_to_call"]

export function checkHygiene(i: HygieneInput): Hygiene[] {
  const out: Hygiene[] = [], add = (level: Hygiene["level"], code: string, text: string, owner = true) => out.push({ level, code, text, owner })
  if (!i.hasAnalytics) add("fix", "no_analytics", "No visit measurement on the site. Without it I can't tell which work brings people.")
  if (i.hasAnalytics && !i.hasConversionEvent) add("fix", "no_conversion", "Visits are measured but no result is (a form, a call, an order). Set one up so I can report what brings customers.")
  const bad = (i.events ?? []).filter((e) => !/^[a-z][a-z0-9_]{1,39}$/.test(e))
  if (bad.length) add("tip", "event_names", `These event names break the usual rule (lowercase, underscores): ${bad.slice(0, 4).join(", ")}.`, false)
  if (i.events?.length && !i.events.some((e) => EXPECTED.includes(e.toLowerCase()))) add("tip", "no_standard_event", "None of the events use a standard name like generate_lead or purchase. Standard names flow into ad reports.", false)
  if (i.servesEu && !i.hasConsentBanner) add("fix", "consent", "Customers in the EU or UK need a cookie consent choice before tracking starts.")
  if (i.hasAnalytics && !i.hasUtmLinks) add("tip", "no_utm", "Links in posts and emails don't carry tracking tags yet. I'll add them to what I write.", false)
  if (i.crossDomains?.length) add("tip", "cross_domain", `People leave to ${i.crossDomains.slice(0, 2).join(" and ")} to finish. Link the domains in your analytics or those results show as direct visits.`)
  if (!i.hasCallTracking) add("tip", "call_tracking", "Calls aren't tracked. For a local business, calls are often the biggest result.")
  return out
}
