// Content freshness: datePublished stays, dateModified moves only on a real content change, the visible
// "Updated <date>" line and changelog. Pure. npx tsx scripts/test-freshness.ts
import assert from "node:assert/strict"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"

async function main() {
  const F = await import("../src/lib/connector/freshness")
  const { articleLd } = await import("../src/lib/schema/build")
  let n = 0
  const t = (name: string, fn: () => void) => { fn(); n++; console.log(`  ok  ${name}`) }
  const A = "<h2>Hello</h2><p>Same words here.</p>"

  t("hash ignores markup and our own Updated line", () => {
    assert.equal(F.contentHash(A), F.contentHash("<h2>Hello</h2>\n<p>Same   words here.</p>"))
    assert.equal(F.contentHash(A), F.contentHash(F.withUpdatedNote(A, [{ date: "2026-12-16T10:00:00Z", note: "fixed a link" }])))
    assert.notEqual(F.contentHash(A), F.contentHash("<h2>Hello</h2><p>New words here.</p>"))
  })
  t("same text does not bump dateModified", () => {
    const f = F.freshness({ firstPublishedAt: "2026-11-01T00:00:00Z", lastHash: F.contentHash(A), lastModifiedAt: "2026-11-01T00:00:00Z" }, F.contentHash(A), new Date("2026-12-16T00:00:00Z"))
    assert.equal(f.changed, false)
    assert.equal(f.dateModified, "2026-11-01T00:00:00Z")
    assert.equal(f.datePublished, "2026-11-01T00:00:00Z")
  })
  t("changed text moves dateModified, keeps datePublished", () => {
    const f = F.freshness({ firstPublishedAt: "2026-11-01T00:00:00Z", lastHash: F.contentHash(A) }, F.contentHash(A + "<p>More.</p>"), new Date("2026-12-16T00:00:00Z"))
    assert.equal(f.changed, true)
    assert.equal(f.dateModified, "2026-12-16T00:00:00.000Z")
    assert.equal(f.datePublished, "2026-11-01T00:00:00Z")
  })
  t("no recorded first publish date is never invented", () => {
    assert.equal(F.freshness({}, "x").datePublished, null)
  })
  t("Updated line goes on top, replaces the old one, changelog after two entries", () => {
    const one = F.addChange([], { date: "2026-12-16T10:00:00Z", note: "refreshed the content" })
    const h1 = F.withUpdatedNote(A, one)
    assert.match(h1, /^<p><em>Updated Dec 16, 2026: refreshed the content<\/em><\/p>/)
    assert.ok(!h1.includes("<details"))
    const two = F.addChange(one, { date: "2026-12-20T10:00:00Z", note: "fixed the links on this page" })
    const h2 = F.withUpdatedNote(h1, two)
    assert.equal((h2.match(/Updated Dec/g) ?? []).length, 1, "one Updated line")
    assert.match(h2, /<details><summary>Changes to this page<\/summary>/)
    assert.match(h2, /Dec 16, 2026: refreshed the content/)
    assert.equal(F.withUpdatedNote(h2, []), A)
  })
  t("notes are escaped and the log is capped at 5", () => {
    let log: import("../src/lib/connector/freshness").ChangeEntry[] = []
    for (let i = 1; i <= 8; i++) log = F.addChange(log, { date: `2026-12-${String(i).padStart(2, "0")}T00:00:00Z`, note: `n${i}` })
    assert.equal(log.length, 5)
    assert.ok(!F.withUpdatedNote("<p>x</p>", [{ date: "2026-12-01T00:00:00Z", note: "<b>x</b>" }]).includes("<b>"))
  })
  t("article markup carries both dates", () => {
    const ld = articleLd({ headline: "T", datePublished: "2026-11-01T00:00:00Z", dateModified: "2026-12-16T00:00:00Z", businessName: "Acme" }) as Record<string, unknown>
    assert.equal(ld.datePublished, "2026-11-01T00:00:00Z")
    assert.equal(ld.dateModified, "2026-12-16T00:00:00Z")
  })
  console.log(`${n} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
