// Testimonial rules, unlinked-mention rules, duplicate listing watch, weekly notes. Pure.
// npx tsx scripts/test-reputation.ts
import assert from "node:assert/strict"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"

async function main() {
  // nap.ts reaches auth.ts through ai-engines; outside Next, React has no cache(). Pure tests never call it.
  const react = (await import("react")) as unknown as { cache?: unknown; default?: { cache?: unknown } }
  const rc = require("react") as { cache?: unknown }
  if (!rc.cache) rc.cache = (f: unknown) => f
  void react
  const R = await import("../src/lib/reputation/testimonials-rules")
  const M = await import("../src/lib/backlinks/mentions-rules")
  const N = await import("../src/lib/checks/nap")
  const { reputationNotes } = await import("../src/lib/reputation/notes")
  const T = await import("../src/lib/chat/tools")
  let n = 0
  const t = (name: string, fn: () => void) => { fn(); n++; console.log(`  ok  ${name}`) }
  const mk = (o: Partial<import("../src/lib/reputation/testimonials-rules").Testimonial> = {}): import("../src/lib/reputation/testimonials-rules").Testimonial => ({ id: "t1abcde", quote: "They fixed our boiler the same day and were kind about it.", name: "Sam K.", source: "Google review", sourceUrl: null, date: "2026-11-20", consent: "granted", consentNote: null, withdrawn: false, savedAt: "2026-11-21T00:00:00Z", ...o })

  t("normalize needs real words, a source and a sane date", () => {
    assert.equal(R.normalize({ quote: "great", source: "Email", consent: "granted" }).ok, false)
    assert.equal(R.normalize({ quote: "They fixed our boiler the same day.", source: "", consent: "granted" }).ok, false)
    assert.equal(R.normalize({ quote: "They fixed our boiler the same day.", source: "Email", date: "2099-01-01", consent: "granted" }, new Date("2026-12-16")).ok, false)
    const ok = R.normalize({ quote: "  They fixed our boiler   the same day. ", source: "Email", consent: "asked" }, new Date("2026-12-16"))
    assert.ok(ok.ok && ok.value.quote === "They fixed our boiler the same day." && ok.value.date === "2026-12-16")
  })
  t("only consented, not withdrawn quotes are usable", () => {
    const u = R.usable([mk(), mk({ id: "a", consent: "asked" }), mk({ id: "b", consent: "none" }), mk({ id: "c", withdrawn: true })])
    assert.deepEqual(u.map((x) => x.id), ["t1abcde"])
  })
  t("prompt block lists only usable quotes, and forbids inventing when there are none", () => {
    assert.match(R.testimonialsBlock([mk()]), /Sam K\., Google review, Nov 2026/)
    assert.ok(!R.testimonialsBlock([mk({ consent: "none" })]).includes("boiler"))
    assert.match(R.testimonialsBlock([]), /Do not quote, paraphrase or invent/)
  })
  t("a quote not in the store is caught", () => {
    const list = [mk()]
    assert.deepEqual(R.unstoredQuotes(`We love “They fixed our boiler the same day and were kind about it.”`, list), [])
    assert.equal(R.unstoredQuotes(`“Best plumbers in the whole city, truly amazing work.”`, list).length, 1)
    assert.equal(R.unstoredQuotes(`“They fixed our boiler the same day and were kind about it.”`, [mk({ consent: "asked" })]).length, 1)
  })
  t("a review becomes a draft testimonial with no consent; low stars are not offered", () => {
    assert.equal(R.fromReview({ text: "Lovely, quick and fair prices all round.", stars: 5 })?.consent, "none")
    assert.equal(R.fromReview({ text: "Lovely, quick and fair prices all round.", stars: 2 }), null)
  })

  t("mention query excludes the brand's own site", () => assert.equal(M.mentionQuery("Acme Plumbing", "www.acme.com"), `"Acme Plumbing" -site:acme.com`))
  t("linksTo sees links to the brand, not look-alikes", () => {
    assert.equal(M.linksTo(`<a href="https://www.acme.com/x">a</a>`, "acme.com"), true)
    assert.equal(M.linksTo(`<a href="https://notacme.com/">a</a>`, "acme.com"), false)
    assert.equal(M.linksTo(null, "acme.com"), null)
  })
  t("unlinked keeps third-party, readable, unlinked pages only", () => {
    const ms = [
      { url: "https://blog.example.org/a", host: "blog.example.org", title: "A", snippet: null, linked: false },
      { url: "https://blog.example.org/b", host: "blog.example.org", title: "B", snippet: null, linked: true },
      { url: "https://www.facebook.com/x", host: "facebook.com", title: "F", snippet: null, linked: false },
      { url: "https://acme.com/about", host: "acme.com", title: "own", snippet: null, linked: false },
      { url: "https://news.example.net/c", host: "news.example.net", title: "C", snippet: null, linked: null },
    ]
    assert.deepEqual(M.unlinked(ms, "acme.com").map((m) => m.url), ["https://blog.example.org/a"])
  })
  t("link request is polite, names only what is known, and is a draft for the owner", () => {
    const d = M.linkRequestDraft({ url: "https://blog.example.org/a", host: "blog.example.org", title: "Local picks" }, { business: "Acme", website: "https://acme.com" })
    assert.match(d.body, /Thank you for mentioning Acme/)
    assert.match(d.body, /https:\/\/acme\.com/)
    assert.ok(d.todo.some((x) => /send it yourself/.test(x)))
  })

  const base = { readable: true, nameFound: true, phoneMatches: null, addressMatches: null, issue: null, phoneOnPage: null }
  t("duplicate watch: same directory twice, other name, other phone, other address", () => {
    const f = [
      { ...base, url: "https://www.yelp.com/biz/acme-1", domain: "yelp.com" },
      { ...base, url: "https://www.yelp.com/biz/acme-2", domain: "yelp.com" },
      { ...base, url: "https://www.bbb.org/acme", domain: "bbb.org", nameOnPage: "Acme Plumbing & Heating LLC" },
      { ...base, url: "https://www.mapquest.com/acme", domain: "mapquest.com", phoneMatches: false, phoneOnPage: "(555) 010-2222", addressMatches: false },
    ]
    const d = N.duplicateWatch(f, { name: "Acme Plumbing", street: "12 Main St" })
    assert.deepEqual(d.map((x) => x.kind).sort(), ["other_address", "other_name", "other_phone", "same_site_twice"])
  })
  t("duplicate watch: spelling only differing by punctuation or LLC is not flagged; unreadable pages are ignored", () => {
    const f = [
      { ...base, url: "https://www.bbb.org/acme", domain: "bbb.org", nameOnPage: "ACME Plumbing, LLC" },
      { ...base, url: "https://www.yelp.com/acme", domain: "yelp.com", readable: false, nameFound: false },
    ]
    assert.deepEqual(N.duplicateWatch(f, { name: "Acme Plumbing", street: null }), [])
  })

  t("weekly notes: duplicates, mentions, quotes waiting; nothing invented", () => {
    const o = reputationNotes({ duplicates: [{ text: "Yelp seems to have 2 pages for you." }], mentions: 2, quotes: [mk({ consent: "asked" })] })
    assert.equal(o.length, 3)
    assert.ok(o.every((x) => !/alphaa/i.test(x)))
    assert.match(reputationNotes({ duplicates: [], mentions: 0, quotes: [] })[0], /no customer quotes/)
    assert.deepEqual(reputationNotes({ duplicates: [], mentions: 0, quotes: [mk()] }), [])
  })

  t("chat tool: reputation is registered, read-only, paid, never sends", () => {
    assert.ok(T.TOOL_NAMES.includes("reputation"))
    assert.equal(T.needsConfirm("reputation", { topic: "pr_kit" }), false)
    assert.ok(T.gate("reputation", { topic: "testimonials" }, { role: "owner", plan: { paid: false, pro: false, growth: false } }))
    assert.equal(T.gate("reputation", { topic: "testimonials" }, { role: "owner", plan: { paid: true, pro: false, growth: false } }), null)
    assert.equal(T.parseInput("reputation", { topic: "pr_kit", kit: "press_release", detail: "We opened a second shop" }).ok, true)
    assert.equal(T.parseInput("reputation", { topic: "send_email" }).ok, false)
  })
  console.log(`${n} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })
