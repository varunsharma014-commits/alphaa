// Client-safe narration of a site check, shared by the signed-in "Site Schema
// & Code" thread. Same grouping and impact ranking as /start.
import { CHECK_GROUP, CHECK_IMPACT, CHECK_SHORT, GROUP_TITLE, type CheckGroup, type CheckKey } from "@/lib/site-check-labels"
import { LOCKED_STORE_NOTE } from "@/lib/locked-note"
import type { Block } from "@/lib/agent/types"

type Item = { key: CheckKey; label: string; ok: boolean | null; detail: string }
type Tech = { passed: number; total: number; findings: { code: string; level: number; text: string; detail: string }[] }
type Check = { locked?: boolean; domain: string; checks: Item[]; passed: number; total: number; blocked?: { status: number | null }; tech?: Tech; pageQuality?: Pages }
type Pages = { pages: number; clean: number; checks: number; findings: { code: string; text: string; count: number; pages: string[] }[] }

/** Page by page, from the weekly check: what to fix and on which pages. */
export function pageBlocks(p?: Pages): Block[] {
  if (!p || !p.pages) return []
  if (!p.findings.length) return [{ kind: "text", text: `Your pages: I read ${p.pages} this week and found nothing to fix.` }]
  return [{ kind: "sources", title: `Your pages  ·  ${p.clean} of ${p.pages} have nothing to fix`, limit: 6, items: p.findings.map((f) => ({ name: f.text, detail: `${f.count} page${f.count === 1 ? "" : "s"}: ${f.pages.join(", ")}${f.count > f.pages.length ? " and more" : ""}`, status: "Fix", ok: false })) }]
}

/** Technical health under the three AI groups: what failed, worst first. */
export function techBlocks(tech?: Tech): Block[] {
  if (!tech || !tech.total) return []
  if (!tech.findings.length) return [{ kind: "text", text: `Technical health: all ${tech.total} checks pass.` }]
  return [{ kind: "sources", title: `Technical health  ·  ${tech.passed} of ${tech.total}`, items: tech.findings.map((f) => ({ name: f.text, detail: f.detail, status: f.level <= 1 ? "Fix first" : "Fix when you can", ok: false })) }]
}

const srcItem = (c: Item) => ({ name: c.label, detail: c.detail, status: c.ok === true ? "Yes" : c.ok === false ? "No" : "Couldn’t check", ok: c.ok === true })
const rank = (c: Item) => (c.ok === false ? 10 - CHECK_IMPACT[c.key] : c.ok === null ? 20 : 30)

export function worstFirst(check: Check): Item[] {
  const failed = new Set(check.checks.filter((c) => c.ok === false).map((c) => c.key))
  const implied: Partial<Record<CheckKey, CheckKey>> = { schemaFacts: "schema", depth: "render", sitemap: "pages" }
  return check.checks.filter((c) => c.ok === false && !(implied[c.key] && failed.has(implied[c.key]!))).sort((a, b) => CHECK_IMPACT[b.key] - CHECK_IMPACT[a.key])
}

export function siteCheckBlocks(check: Check): Block[] {
  if (check.locked) return [{ kind: "text", text: LOCKED_STORE_NOTE, big: true }]
  if (check.blocked) {
    return [
      { kind: "text", text: "Your website blocked me, and it blocks some AI assistants the same way.", big: true },
      { kind: "text", text: "So they fall back on what other sites say about you. It’s a one line fix, and I’ll write the note for your web person." },
      { kind: "sources", items: check.checks.filter((c) => c.ok !== null).map(srcItem) },
    ]
  }
  const worst = worstFirst(check)
  const groups = (["access", "understand", "trust"] as CheckGroup[]).map((g) => ({ g, items: check.checks.filter((c) => CHECK_GROUP[c.key] === g) })).filter((x) => x.items.length)
  return [
    { kind: "text", text: `${check.passed} of ${check.total} things AI needs are in place on ${check.domain}.`, big: true },
    ...groups.map(({ g, items }) => ({ kind: "sources", title: `${GROUP_TITLE[g]}  ·  ${items.filter((c) => c.ok === true).length} of ${items.length}`, collapseOk: true, items: [...items].sort((a, b) => rank(a) - rank(b)).map(srcItem) }) as Block),
    ...techBlocks(check.tech),
    ...pageBlocks(check.pageQuality),
    worst.length
      ? { kind: "text", text: `What’s hurting you most: ${worst.slice(0, 3).map((c) => CHECK_SHORT[c.key]).join("; ")}.` }
      : { kind: "text", text: "Your website is in good shape for AI. Next is what the rest of the web says about you, which I check every week." },
  ]
}

/** Plain-English list of what the structured facts tell AI (no code on screen). */
export function describeSchemas(schemas: { type: string; jsonLd: Record<string, unknown> }[]): string[] {
  const out: string[] = []
  for (const s of schemas) {
    const j = s.jsonLd
    const bits: string[] = []
    if (j.name) bits.push(`your name (${String(j.name)})`)
    if (j.address) bits.push("your address")
    if (j.telephone) bits.push("your phone")
    if (j.openingHoursSpecification || j.openingHours) bits.push("your hours")
    if (j.areaServed) bits.push("where you work")
    if (Array.isArray(j.mainEntity)) bits.push(`${j.mainEntity.length} answers to customer questions`)
    out.push(`${s.type}${bits.length ? `: ${bits.join(", ")}` : ""}`)
  }
  return out
}
