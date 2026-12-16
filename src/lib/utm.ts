// One naming rule for tracking links, so reports can tell which post, email or listing earned the click.
// Pure. Tests: scripts/test-marketing-checks.ts
export type UtmInput = { url: string; source: string; medium: "social" | "email" | "organic" | "referral" | "sms" | "gbp" | "cpc"; campaign: string; content?: string }
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)

/** Adds lowercase, consistent utm_ parameters. Leaves existing utm_ values alone (the owner's choice wins). Returns null for a non-http url. */
export function withUtm(i: UtmInput): string | null {
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(i.url) ? i.url : `https://${i.url}`) } catch { return null }
  if (!/^https?:$/.test(u.protocol)) return null
  const set = (k: string, v?: string) => { if (v && !u.searchParams.has(k)) u.searchParams.set(k, slug(v)) }
  set("utm_source", i.source); set("utm_medium", i.medium); set("utm_campaign", i.campaign); set("utm_content", i.content)
  return u.toString()
}

/** Problems in a link already out there (mixed case, spaces, missing medium). */
export function utmProblems(url: string): string[] {
  let u: URL
  try { u = new URL(url) } catch { return [] }
  const keys = [...u.searchParams.keys()].filter((k) => k.startsWith("utm_"))
  if (!keys.length) return []
  const p: string[] = []
  for (const need of ["utm_source", "utm_medium", "utm_campaign"]) if (!u.searchParams.has(need)) p.push(`${need} is missing`)
  for (const k of keys) { const v = u.searchParams.get(k) ?? ""; if (v !== v.toLowerCase()) p.push(`${k} has capitals`); if (/\s/.test(v)) p.push(`${k} has a space`) }
  return p
}

/** Tags every link in a piece of text. Links the owner already tagged are left alone; text without links is returned as written. */
export function tagLinks(text: string, o: { source: string; medium: UtmInput["medium"]; campaign: string }): string {
  return text.replace(/https?:\/\/[^\s)]+/g, (m) => {
    const tail = m.match(/[.,;!?]+$/)?.[0] ?? ""
    const url = tail ? m.slice(0, -tail.length) : m
    return (withUtm({ url, ...o }) ?? url) + tail
  })
}
