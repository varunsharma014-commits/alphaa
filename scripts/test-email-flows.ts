// Flow specs, the flow validator and the SMS pack. Offline: no AI call, no DB write.
//   npx tsx scripts/test-email-flows.ts
import assert from "node:assert/strict"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"
process.env.ANTHROPIC_API_KEY ||= "sk-test"
process.env.RESEND_API_KEY ||= "re_test"
let n = 0
const t = (name: string, f: () => void | Promise<void>) => Promise.resolve(f()).then(() => { n++; console.log("  ok ", name) }, (e) => { console.error("FAIL", name); throw e })

;(async () => {
  const { FLOWS, recommendFlows, flowList } = await import("../src/lib/email-campaigns/flows/specs")
  const { flowProblem, howTo } = await import("../src/lib/email-campaigns/flows/rules")
  const { buildSms, smsProblems, inQuietHours, smsPack } = await import("../src/lib/sms/write")

  const mk = (i: number, over: Record<string, unknown> = {}) => ({ key: `k${i}`, delayDays: 0, ask: "visit", subject: `Spring slots open (${"abcd"[i]})`, subjectB: `Book before the rush (${"abcd"[i]})`, preview: "A short preview line", paragraphs: ["We opened three extra days in March for tune-ups. Most people book by phone and it takes five minutes. Tell us what your system is doing and we plan the visit around it."], button: "See the days", ps: null, ...over })
  const allowed = new Set(["1"])

  await t("every flow has ordered emails and a trigger", () => {
    for (const f of Object.values(FLOWS)) { assert.ok(f.emails.length >= 1 && f.trigger && f.exit, f.id); assert.equal(new Set(f.emails.map((e) => e.key)).size, f.emails.length) }
    assert.equal(FLOWS.welcome.emails.length, 4)
  })
  await t("recommend: store gets cart, service gets nurture, bookings add reminders", () => {
    assert.ok(recommendFlows({ hasStore: true, hasList: false, takesBookings: false }).includes("cart"))
    const s = recommendFlows({ hasStore: false, hasList: true, takesBookings: true })
    assert.ok(s.includes("nurture") && s.includes("appointment") && s.includes("winback") && !s.includes("cart"))
    assert.ok(!flowList("service").some((f) => f.id === "cart"))
  })
  await t("valid flow passes", () => {
    const spec = FLOWS.nurture
    assert.equal(flowProblem(spec, spec.emails.map((_, i) => mk(i) as never), allowed), null)
  })
  await t("flow rejects wrong count, offers, numbers, filler, dashes, missing button, same subjects", () => {
    const spec = FLOWS.nurture
    const ok = spec.emails.map((_, i) => mk(i))
    assert.match(flowProblem(spec, ok.slice(0, 2) as never, allowed)!, /needs 4/)
    const bad = (over: Record<string, unknown>) => flowProblem(spec, ok.map((e, i) => (i === 1 ? { ...e, ...over } : e)) as never, allowed)
    assert.match(bad({ paragraphs: ["Take 20% off. ".repeat(10)] })!, /offer|number/)
    assert.match(bad({ paragraphs: ["We won 12 awards over the years and we love to share that with every customer who reads this email today, because it shows how much care goes into each visit we make."] })!, /number 12/)
    assert.match(bad({ paragraphs: ["Just checking in to see how things are going with your home and your plans for the spring season ahead of us, and whether anything needs a look before the weather turns."] })!, /filler/)
    assert.match(bad({ subject: "A dash — here" })!, /dash/)
    assert.match(bad({ button: "" })!, /button/)
    assert.match(bad({ subjectB: "Spring slots open (b)" })!, /same/)
    assert.match(bad({ paragraphs: ["Short."] })!, /length/)
    assert.equal(flowProblem(spec, ok.map((e, i) => (i === 1 ? { ...e, paragraphs: ["Take 20% off the first visit if you book this week, and we will fit the work around your day and your schedule at home."] } : e)) as never, new Set(["1", "20"]), true), null)
  })
  await t("howTo is one plain paragraph with timing", () => {
    const h = howTo(FLOWS.cart)
    assert.match(h, /adds to the cart/i); assert.match(h, /about an hour later/); assert.match(h, /3 days later/)
    assert.match(howTo(FLOWS.appointment), /1 day before/)
  })
  await t("SMS: name first, one link, STOP on marketing, 160", () => {
    const w = buildSms({ business: "Acme Plumbing", kind: "welcome", link: "https://acme.com/join", firstName: "Sam" })
    assert.ok(w.text.startsWith("Acme Plumbing:")); assert.match(w.text, /STOP/); assert.equal(w.marketing, true); assert.deepEqual(w.problems, [])
    const a = buildSms({ business: "Acme Plumbing", kind: "appointment", when: "Tue 3 Mar at 2pm" })
    assert.equal(a.marketing, false); assert.doesNotMatch(a.text, /STOP/); assert.equal(a.segments, 1)
    assert.ok(smsProblems("Hey there, 20% off!", { business: "Acme", marketing: true }).length >= 2)
    assert.match(smsProblems("Acme: see https://a.co/1 and https://b.co/2 Reply STOP to opt out", { business: "Acme", marketing: true }).join(), /one link|More than one/)
  })
  await t("SMS: flash sale only with the owner's offer; quiet hours; pack", () => {
    assert.ok(!smsPack("Acme").some((s) => s.kind === "flash_sale"))
    assert.ok(smsPack("Acme", { offer: "Cleanings 20% off until Friday" }).some((s) => s.kind === "flash_sale" && /20%/.test(s.text)))
    assert.equal(inQuietHours(7), true); assert.equal(inQuietHours(12), false); assert.equal(inQuietHours(21), true)
  })
  console.log(`\n${n} passed`)
})()
