// Unlinked brand mentions, pure (no DB, no network). A search finds pages that name the brand;
// reading each page tells whether it links to the brand's site. The link request is a draft the
// owner sends from their own email; Agent Winnie never contacts a site. Tests: scripts/test-reputation.ts
export type Mention = { url: string; host: string; title: string; snippet: string | null; linked: boolean | null }

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase() } catch { return "" } }
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Pages that name the brand but are not its own site. The brand name is quoted for an exact match. */
export function mentionQuery(business: string, ownHost: string): string {
  const own = ownHost.replace(/^www\./, "")
  return `"${business.replace(/"/g, "").trim()}" -site:${own}`.slice(0, 300)
}

/** Hosts that never answer a link request (social, directories, search, marketplaces). */
const SKIP = /(^|\.)(facebook|instagram|linkedin|twitter|x|youtube|tiktok|pinterest|reddit|yelp|bbb|yellowpages|mapquest|google|bing|apple|wikipedia|trustpilot|glassdoor|indeed|amazon)\./i
export const worthAsking = (host: string) => !!host && !SKIP.test(`${host}.`)

/** Does this page's HTML link to the brand's site? null when the page could not be read. */
export function linksTo(html: string | null, ownHost: string): boolean | null {
  if (!html) return null
  const own = ownHost.replace(/^www\./, "")
  return new RegExp(`href=["'](?:https?:)?//(?:[a-z0-9-]+\\.)*${esc(own)}(?:[/:?#"']|$)`, "i").test(html)
}

/** Keep readable, off-brand, third-party pages and sort the ones without a link first. */
export function unlinked(ms: Mention[], ownHost: string): Mention[] {
  const own = ownHost.replace(/^www\./, "")
  const seen = new Set<string>()
  return ms.filter((m) => {
    const h = m.host || hostOf(m.url)
    if (!h || h === own || h.endsWith(`.${own}`) || !worthAsking(h) || seen.has(m.url)) return false
    seen.add(m.url)
    return m.linked === false
  })
}

/** A short, polite link request for the owner to send. Says only what is on the page and the owner's own site. */
export function linkRequestDraft(m: Pick<Mention, "url" | "title" | "host">, f: { business: string; owner?: string | null; website: string }): { subject: string; body: string; todo: string[] } {
  const body = [
    `Hi [contact name],`,
    ``,
    `Thank you for mentioning ${f.business} on “${m.title.slice(0, 90)}”. It’s kind of you.`,
    ``,
    `If it suits your readers, would you add a link to ${f.website} where we’re named? That helps people find us in one click. No problem at all if not.`,
    ``,
    `Thanks again,`,
    f.owner ?? "[your name]",
    f.business,
  ].join("\n")
  return { subject: `Thank you for mentioning ${f.business}`, body, todo: ["find a contact name or email on " + m.host, "check the mention is accurate before asking", "send it yourself from your own email"] }
}
