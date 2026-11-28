// Before/after headlines from the creative pipeline on 3 sample businesses (lib/creative).
// No database, nothing saved or published: it only calls Claude and prints.
// "Before" = the single-shot social prompt exactly as it was before 2026-11-28; "after" = the v2
// pipeline (5 triggers, code checks, AI review incl. share/save + payoff, one rewrite, a body per platform). Plus one Google update and a review
// of sample ad lines.
// Run with an Anthropic key in the env only (never commit it), e.g.
//   railway run --service alphaa -- sh -c 'env -i PATH="$PATH" HOME="$HOME" ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" npx tsx scripts/creative-samples.ts'
import Anthropic from "@anthropic-ai/sdk"
import { writeSocialCreative } from "../src/lib/creative/social-writer"
import { gbpCreative, gbpSingle } from "../src/lib/gbp-poster"
import { judgeAdCopy } from "../src/lib/ad-strategy/creative"
import { numbersFrom } from "../src/lib/creative/checks"
import { businessKind, triggerName } from "../src/lib/creative/hooks"

const SAMPLES = [
  {
    name: "alphaa", type: "AI marketing software", city: "Ottawa",
    facts: `Business: alphaa\nType: AI marketing software\nLocation: Ottawa, ON\nWebsite: alphaa.app\nAbout them (their words): Alphaa checks what ChatGPT, Gemini, Claude and Perplexity say about a local business every week, fixes wrong facts, writes posts and runs social, Google listing updates and ads. Starter is $99 a month for AI search only. Pro is $499 a month.`,
    topic: "When ChatGPT gives the wrong opening hours for your business",
  },
  {
    name: "Rideau Dental Care", type: "Dental clinic", city: "Ottawa",
    facts: `Business: Rideau Dental Care\nType: Dental clinic\nLocation: Ottawa, ON\nWebsite: rideaudental.example\nAbout them (their words): Family dentist on Rideau Street. Open Saturdays 9am to 2pm and weeknights until 8pm. Emergency visits the same day when you call before noon. Direct billing to most insurance plans.`,
    topic: "Saturday and evening appointments",
  },
  {
    name: "Bluewater Plumbing", type: "Plumber", city: "Kanata",
    facts: `Business: Bluewater Plumbing\nType: Plumber\nLocation: Kanata, ON\nWebsite: bluewaterplumbing.example\nAbout them (their words): Licensed plumbers in Kanata and Stittsville. We answer the phone 24 hours a day. Service call is $89. Most water heater swaps done the same day.`,
    topic: "What to do when your water heater stops working",
  },
]

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
/** The social writer prompt exactly as it was before 2026-11-28 (lib/content.ts writeSocialFrom). */
async function before(facts: string, topic: string) {
  const res = await client.messages.create({
    model: "claude-sonnet-5-5",
    max_tokens: 800,
    messages: [{ role: "user", content: `Write one social media post (Facebook / Instagram / LinkedIn) for this business about: "${topic}".
Hook in the first line, then 2-4 short lines that give the reader something useful, then one simple call to action. Under 90 words. At most 3 hashtags at the end, only if they fit. Use only the facts below; never invent prices, numbers, awards or guarantees. Never say "best", "#1" or "leading".
Then on a last line write "HEADLINE: " and a complete 4 to 6 word headline for the image (a full phrase, never cut off), in the same language, readable in two seconds.

${facts}` }],
  })
  const out = res.content.find((c) => c.type === "text")?.text?.trim() ?? ""
  return { headline: out.match(/\n?HEADLINE:\s*(.+)\s*$/i)?.[1]?.trim() ?? "", first: out.split("\n")[0] }
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY missing")
  for (const s of SAMPLES) {
    const t0 = Date.now()
    const b = await before(s.facts, s.topic)
    const t1 = Date.now()
    const a = await writeSocialCreative(s.facts, s.topic, undefined, { brand: s.name, type: s.type })
    const t2 = Date.now()
    console.log(`\n=== ${s.name} (${s.type}) — "${s.topic}"`)
    console.log(`BEFORE headline: ${b.headline}\nBEFORE first line: ${b.first}  (${((t1 - t0) / 1000).toFixed(1)}s)`)
    if (!a) { console.log("AFTER: pipeline returned nothing (fallback would run)"); continue }
    const c = a.creative
    console.log(`AFTER headline: ${a.headline}\nAFTER first line: ${a.text.split("\n")[0]}  (${((t2 - t1) / 1000).toFixed(1)}s)`)
    if (c) {
      console.log(`  trigger: ${triggerName(c.picked.hookType) ?? c.picked.hookType}${c.rotated ? " (rotated)" : ""}`)
      console.log(`  score ${c.picked.total}/10 share/save ${c.picked.scores.shareSave} payoff ${c.picked.scores.payoff} ${JSON.stringify(c.picked.scores)} belowBar=${c.belowBar} regenerated=${c.regenerated} rejected=${c.rejected}`)
      console.log(`  why: ${c.reason}`)
      if (c.picked.visual) console.log(`  picture idea (${c.picked.visual.layout}): ${c.picked.visual.direction}`)
      for (const o of c.options) console.log(`  runner-up: ${o.headline} [${triggerName(o.hookType)}] (${o.total}) — ${o.why}`)
    }
    for (const [p, t] of Object.entries(a.texts ?? {})) {
      const lines = t.split("\n").filter(Boolean)
      console.log(`  ${p} body opens: ${lines[1] ?? ""}  (${t.split(/\s+/).length} words, ${(t.match(/#\w+/g) ?? []).length} hashtags)`)
    }
    for (const [p, t] of Object.entries(a.texts ?? {})) console.log(`  full ${p} post:\n${t.replace(/^/gm, "    ")}`)
  }

  const d = SAMPLES[1]
  console.log(`\n=== Google update: ${d.name}`)
  const gb = await gbpSingle(d.name, d.type, d.city, "UPDATE", "Saturday and evening appointments", d.facts)
  console.log(`BEFORE opening: ${gb.content.split(/(?<=[.?!])\s/)[0]}`)
  const ga = await gbpCreative(d.name, d.type, d.city, "UPDATE", "Saturday and evening appointments", d.facts)
  console.log(`AFTER opening: ${ga?.content.split("\n")[0] ?? "(fallback)"}${ga?.creative ? `  [${triggerName(ga.creative.picked.hookType)}] score ${ga.creative.picked.total} share/save ${ga.creative.picked.scores.shareSave} payoff ${ga.creative.picked.scores.payoff} — ${ga.creative.reason}` : ""}`)

  const p = SAMPLES[2]
  console.log(`\n=== Ad copy review: ${p.name} (sample lines in the shape the ad plan writes)`)
  const j = await judgeAdCopy({
    business: `${p.name}, a plumber in Kanata`, facts: p.facts, kind: businessKind(p.type), ctx: { allowed: numbersFrom(p.facts), brand: p.name },
    statics: [
      { primary: "No hot water this morning? A licensed plumber answers 24 hours a day.", headline: "Call Bluewater Plumbing", imageHeadlines: ["Cold shower? We answer 24/7", "Quality plumbing you can trust", "Water heater out? Same day"] },
      { primary: "Service calls are $89 in Kanata and Stittsville.", headline: "Book a $89 service call", imageHeadlines: ["$89 service calls in Kanata", "Plumbing solutions for your home", "Your plumbing partner"] },
    ],
    headlines: ["Kanata Plumbers 24/7", "Water Heater Swaps", "$89 Service Calls", "Quality Plumbing Services", "Licensed Kanata Plumbers", "Plumbing Solutions"],
    descriptions: ["Licensed plumbers in Kanata and Stittsville. We answer 24 hours a day.", "Great service for all your plumbing needs."],
    want: { statics: 2, headlines: 6, descriptions: 2 },
  })
  for (const m of j.statics) console.log(`META image headline kept: ${m.imageHeadline}${m.creative ? ` (${m.creative.picked.total}) — ${m.creative.reason}; options: ${m.creative.options.map((o) => `${o.headline} ${o.total}`).join(", ") || "none"}` : ""}`)
  console.log(`GOOGLE headlines kept (best first): ${j.headlines.join(" | ")}`)
  console.log(`GOOGLE descriptions kept: ${j.descriptions.join(" | ")}`)
  console.log(`rejected: ${j.rejected}`)
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })
