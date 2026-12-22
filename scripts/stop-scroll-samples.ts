// Sample pictures for the stop-scroll patterns (no number in the facts), and a check that each pattern picks its own layout.
//   npx esbuild scripts/stop-scroll-samples.ts --bundle --platform=node --packages=external --alias:@=./src --outfile=/tmp/x.mjs && node /tmp/x.mjs OUT_DIR
// Fictional businesses. No network image model is called.
import assert from "node:assert/strict"
import { writeFileSync, mkdirSync } from "node:fs"
import type { Visual } from "@/lib/creative/hooks"
import { patternContent } from "@/lib/image-style/pattern"
import { rank } from "@/lib/image-style/packs"
import { deriveProfile } from "@/lib/image-style/profile"
import { renderStyled } from "@/lib/image-style/render"

type Case = { key: string; want: string; name: string; type: string; primary: string; secondary: string; font: string; headline: string; visual: Visual }
const CASES: Case[] = [
  { key: "cross-out-salon", want: "crossOut", name: "Juniper Hair Studio", type: "Hair salon", primary: "#3f3d56", secondary: "#e07a5f", font: "Playfair Display", headline: "More bookings", visual: { layout: "split_screen", direction: "", pattern: "cross_out", parts: { wrong: "More followers" } } },
  { key: "cross-out-plumber", want: "crossOut", name: "Ironside Plumbing", type: "Plumbing service", primary: "#1e40af", secondary: "#f97316", font: "Oswald", headline: "Fixed the first time", visual: { layout: "split_screen", direction: "", pattern: "cross_out", parts: { wrong: "Cheapest quote" } } },
  { key: "notification-dentist", want: "notification", name: "Maple Smile Dental", type: "Dental clinic", primary: "#0e7490", secondary: "#f59e0b", font: "Nunito", headline: "Your next patient, no voicemail", visual: { layout: "screen_recording", direction: "", pattern: "familiar_object", parts: { from: "Missed call" } } },
  { key: "notification-cafe", want: "notification", name: "Casa Fuego", type: "Restaurant", primary: "#7f1d1d", secondary: "#fbbf24", font: "Playfair Display", headline: "Is the patio open tonight", visual: { layout: "screen_recording", direction: "", pattern: "familiar_object", parts: { from: "New message" } } },
  { key: "blank-boutique", want: "fillBlank", name: "Blush & Linen", type: "Gift boutique", primary: "#b4637a", secondary: "#4d7c5b", font: "Cormorant Garamond", headline: "My best customers found me on", visual: { layout: "quote_card", direction: "", pattern: "fill_blank" } },
  { key: "blank-gym", want: "fillBlank", name: "Forge Fitness", type: "Gym", primary: "#171717", secondary: "#a3e635", font: "Bebas Neue", headline: "I skip the gym when", visual: { layout: "quote_card", direction: "", pattern: "fill_blank" } },
  { key: "before-after-law", want: "beforeAfter", name: "Hartwell & Reed LLP", type: "Law firm", primary: "#1f2a44", secondary: "#b8893b", font: "Libre Baskerville", headline: "One meeting changes it", visual: { layout: "before_after", direction: "", pattern: "before_after_split", parts: { before: "No will, no plan", after: "Signed in one visit" } } },
  { key: "their-words-salon", want: "saidCard", name: "Juniper Hair Studio", type: "Hair salon", primary: "#3f3d56", secondary: "#e07a5f", font: "Playfair Display", headline: "I'll post when it's quiet", visual: { layout: "quote_card", direction: "", pattern: "their_words" } },
]

async function main() {
  const out = process.argv[2]
  if (!out) throw new Error("usage: node x.mjs OUT_DIR")
  mkdirSync(out, { recursive: true })
  for (const c of CASES) {
    const profile = deriveProfile({ name: c.name, businessType: c.type, brand: { primary: c.primary, colors: [c.primary, c.secondary], font: c.font } })
    const content = patternContent(c.headline, c.visual)
    assert.ok(content, c.key)
    const order = rank({ profile, content, hasPhoto: false, recent: [c.want] })
    if (c.want !== "beforeAfter") assert.equal(order[0], c.want, `${c.key}: drawn even when it was the last layout`)
    const r = await renderStyled({ profile, content, size: "portrait", recent: [], count: 0, look: false })
    assert.ok(r, `${c.key}: no render`)
    console.log(c.key, "->", r.layout, r.retried ? "(retried)" : "")
    assert.equal(r.layout, c.want, c.key)
    writeFileSync(`${out}/${c.key}.jpg`, r.jpeg)
  }
  const plain = deriveProfile({ name: "Ironside Plumbing", businessType: "Plumbing service", brand: { primary: "#1e40af", colors: ["#1e40af", "#f97316"], font: "Oswald" } })
  assert.ok(!rank({ profile: plain, content: { headline: "Stop that leak before morning" }, hasPhoto: false, recent: [] }).some((id) => ["crossOut", "notification", "fillBlank", "saidCard"].includes(id)), "plain posts never get a pattern layout")
  console.log("ok")
}
main().catch((e) => { console.error(e); process.exit(1) })
