// Pre-send QA, sender rules, DNS check and send-time suggestion. Offline, no network, no DB.
//   npx tsx scripts/test-email-qa.ts
import assert from "node:assert/strict"
import { checkEmail, checkSender, fixes } from "../src/lib/email-campaigns/qa"
import { checkDns } from "../src/lib/email-campaigns/dns-check"
import { judge, preflight } from "../src/lib/email-campaigns/preflight"
import { suggestSendTime } from "../src/lib/email-campaigns/timing"

let n = 0
const t = (name: string, f: () => void | Promise<void>) => Promise.resolve(f()).then(() => { n++; console.log("  ok ", name) }, (e) => { console.error("FAIL", name); throw e })
const codes = (l: { code: string }[]) => l.map((x) => x.code)

;(async () => {
  await t("clean email passes", () => {
    const r = checkEmail({ subject: "Your spring tune-up slots", preview: "Three open days before the rush", paragraphs: ["We have three open days in March."], links: ["https://acme.com/book"], ownDomains: ["acme.com"], hasUnsubscribe: true, hasAddress: true })
    assert.deepEqual(fixes(r), [])
  })
  await t("long subject, caps, spam words", () => {
    const r = checkEmail({ subject: "ACT NOW!! The BEST deal for you this entire month of the year", paragraphs: ["Click here to win."], hasUnsubscribe: true, hasAddress: true })
    for (const c of ["subject_long", "subject_caps", "subject_punct", "spam_words"]) assert.ok(codes(r).includes(c), c)
  })
  await t("shortener, http, other domain, missing unsubscribe and address", () => {
    const r = checkEmail({ subject: "Hello there", paragraphs: ["x"], links: ["https://bit.ly/abc", "http://acme.com/a", "https://other.org/x"], ownDomains: ["acme.com"], hasUnsubscribe: false, hasAddress: false })
    for (const c of ["link_shortener", "link_http", "link_other_domain", "unsubscribe", "address"]) assert.ok(codes(r).includes(c), c)
  })
  await t("html: alt text, ratio, dark mode, script", () => {
    const r = checkEmail({ subject: "Hello there", paragraphs: ["hi"], html: '<div style="background:#ffffff"><img src="a.png"><img src="b.png" alt="Logo"><script>1</script></div>', hasUnsubscribe: true, hasAddress: true })
    for (const c of ["alt_text", "text_image_ratio", "dark_mode", "unsafe_markup"]) assert.ok(codes(r).includes(c), c)
  })
  await t("sender: freemail, noreply, generic name", () => {
    const r = checkSender({ fromName: "info", fromEmail: "noreply@gmail.com", ownDomains: ["acme.com"] })
    for (const c of ["from_freemail", "from_noreply", "from_name_generic"]) assert.ok(codes(r).includes(c), c)
    assert.deepEqual(fixes(checkSender({ fromName: "Sam at Acme", fromEmail: "sam@acme.com", ownDomains: ["acme.com"] })), [])
    assert.ok(codes(checkSender({ fromName: "Sam", fromEmail: "sam@mail.other.com", ownDomains: ["acme.com"] })).includes("from_other_domain"))
  })
  await t("DNS: nothing set", async () => {
    const r = await checkDns("https://www.acme.com/", async () => [])
    assert.equal(r.filter((x) => !x.ok).length, 3)
    assert.match(r.find((x) => x.check === "dmarc")!.text, /v=DMARC1; p=none/)
  })
  await t("DNS: all set, SPF open, duplicate SPF", async () => {
    const ok = await checkDns("acme.com", async (n) => n === "acme.com" ? ["v=spf1 include:_spf.google.com ~all"] : n === "_dmarc.acme.com" ? ["v=DMARC1; p=none"] : n === "google._domainkey.acme.com" ? ["v=DKIM1; k=rsa; p=ABC"] : [])
    assert.ok(ok.every((x) => x.ok))
    const open = await checkDns("acme.com", async (n) => n === "acme.com" ? ["v=spf1 +all"] : [])
    assert.equal(open.find((x) => x.check === "spf")!.ok, false)
    const dup = await checkDns("acme.com", async (n) => n === "acme.com" ? ["v=spf1 ~all", "v=spf1 -all"] : [])
    assert.match(dup[0].text, /only one/)
  })
  await t("send time: own data wins, typical otherwise", () => {
    assert.equal(suggestSendTime({ businessType: "plumber" }).basis, "typical")
    const a = suggestSendTime({ businessType: "plumber", ownBestDays: [3], ownBestHours: [14] })
    assert.equal(a.day, "Wednesday"); assert.equal(a.hour, 14); assert.equal(a.basis, "your data"); assert.match(a.label, /2pm/)
    assert.match(suggestSendTime({ businessType: "consulting firm" }).frequency, /2 to 4 weeks/)
  })
  await t("preflight: fixes block, partial DNS only warns, nothing set up blocks", async () => {
    const good = { subject: "Your spring tune-up slots are open", preview: "Three weeks of Tuesday mornings", paragraphs: ["Hi, we opened Tuesday mornings for spring tune-ups at the shop on Main Street. Reply to this email and tell us which morning suits you, and we will hold it for you.", "Thanks for being a customer. It means a lot to a small team."] }
    const full = async (n: string) => n === "acme.com" ? ["v=spf1 include:_spf.google.com ~all"] : n === "_dmarc.acme.com" ? ["v=DMARC1; p=none"] : n === "google._domainkey.acme.com" ? ["v=DKIM1; k=rsa; p=ABC"] : []
    const spfOnly = async (n: string) => n === "acme.com" ? ["v=spf1 include:_spf.google.com ~all"] : []
    const none = async () => [] as string[]
    const base = { fromName: "Acme Shop", fromEmail: "hello@acme.com", siteUrl: "https://acme.com", businessName: "Acme Shop" }
    const a = await preflight(good, { ...base, resolver: full })
    assert.equal(a.block, null)
    const b = await preflight(good, { ...base, resolver: spfOnly })
    assert.equal(b.block, null); assert.ok(b.warnings.length > 0)
    const c = await preflight(good, { ...base, resolver: none })
    assert.match(c.block ?? "", /authentication/)
    const d = await preflight({ ...good, subject: "FREE!!! ACT NOW" }, { ...base, resolver: full })
    assert.match(d.block ?? "", /Fix this/)
    assert.equal(judge([], []).block, null)
  })
  console.log(`\n${n} passed`)
})()
