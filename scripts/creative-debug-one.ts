// One social post through the creative pipeline with CREATIVE_DEBUG=1 (prints why a round was
// rewritten). No database, nothing saved. Anthropic key in the env only, e.g.
//   railway run --service alphaa -- sh -c 'env -i PATH="$PATH" HOME="$HOME" ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" CREATIVE_DEBUG=1 npx tsx scripts/creative-debug-one.ts'
import { writeSocialCreative } from "../src/lib/creative/social-writer"

const facts = `Business: Bluewater Plumbing\nType: Plumber\nLocation: Kanata, ON\nWebsite: bluewaterplumbing.example\nAbout them (their words): Licensed plumbers in Kanata and Stittsville. We answer the phone 24 hours a day. Service call is $89. Most water heater swaps done the same day.`

async function main() {
  const t = Date.now()
  const a = await writeSocialCreative(facts, "What to do when your water heater stops working", undefined, { brand: "Bluewater Plumbing", type: "Plumber" })
  console.log(`${((Date.now() - t) / 1000).toFixed(1)}s`, a?.headline, a?.creative?.picked.total, "regenerated", a?.creative?.regenerated)
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })
