// Before/after contact sheet for six fictional businesses with different brands.
//   npx esbuild scripts/image-style-sheet.ts --bundle --platform=node --packages=external --alias:@=./src --outfile=/tmp/x.mjs && node /tmp/x.mjs OUT.jpg
// "Before" is the old look (words top-left on a flat colour, words over a photo). "After" is four
// posts in a row from the new layouts, in each brand's own palette and typeface. Photos here are
// drawn placeholders; no network image model is called.
import sharp from "sharp"
import { writeFileSync } from "node:fs"
import { fontFor, renderPhotoPost, renderWordsPost } from "@/lib/photo-type"
import { deriveProfile } from "@/lib/image-style/profile"
import { renderStyled } from "@/lib/image-style/render"
import type { Content } from "@/lib/image-style/kit"

type Biz = { key: string; name: string; type: string; primary: string; secondary: string; font: string; modes?: ("light" | "dark" | "brand")[]; posts: Omit<Content, "photo">[]; photoAt: number[]; tint: [string, string] }
const BIZ: Biz[] = [
  { key: "dentist", name: "Maple Smile Dental", type: "Dental clinic", primary: "#0e7490", secondary: "#f59e0b", font: "Nunito", tint: ["#cfe8ee", "#5aa7b8"], photoAt: [1],
    posts: [{ headline: "Book your cleaning this week" }, { headline: "Kids smile without fear" }, { headline: "Open Saturdays until 4", sub: "Evening and weekend visits, no waiting room.", items: ["Cleanings and checkups", "Same-week emergencies", "Direct insurance billing"] }, { headline: "Gentle care, and they showed it", quote: { text: "I used to dread the dentist. Now my kids ask when the next visit is.", who: "Priya, Kanata" } }] },
  { key: "restaurant", name: "Casa Fuego", type: "Restaurant", primary: "#7f1d1d", secondary: "#fbbf24", font: "Playfair Display", tint: ["#6b1d12", "#d97706"], photoAt: [0],
    posts: [{ headline: "Fresh pasta every Friday night" }, { headline: "Two for one on Tuesday", offer: { big: "2 for 1", small: "every Tuesday" }, cta: "Book a table" }, { headline: "Wood fired since 6pm" }, { headline: "Best table in the Market", quote: { text: "The charred octopus alone is worth the trip downtown.", who: "A Friday regular" } }] },
  { key: "plumber", name: "Ironside Plumbing", type: "Plumbing service", primary: "#1e40af", secondary: "#f97316", font: "Oswald", tint: ["#9db6e0", "#27407a"], photoAt: [2],
    posts: [{ headline: "Stop that leak before morning" }, { headline: "Booked within 2 hours", sub: "Call before noon and a licensed plumber is at your door the same day." }, { headline: "Before you call us, check these", items: ["Find the main shut-off", "Turn off the hot tank", "Move things off the floor"] }, { headline: "Water heater swap, done in a day", before: { text: "Cold showers and a rusty tank" }, after: { text: "Hot water in 4 hours, tank hauled away" } }] },
  { key: "boutique", name: "Blush & Linen", type: "Gift boutique", primary: "#b4637a", secondary: "#4d7c5b", font: "Cormorant Garamond", tint: ["#f3d9de", "#c98a9b"], photoAt: [0, 3],
    posts: [{ headline: "New winter candles are here" }, { headline: "Wrapped free on every gift", cta: "Visit the shop" }, { headline: "Small things, chosen well", sub: "Candles, linens and cards made by makers within an hour of Ottawa." }, { headline: "Our customers say it best", quote: { text: "Everything arrived wrapped and ready. I never shop for gifts anywhere else.", who: "Marie, Westboro" } }] },
  { key: "lawfirm", name: "Hartwell & Reed LLP", type: "Law firm", primary: "#1f2a44", secondary: "#b8893b", font: "Libre Baskerville", modes: ["light", "dark", "light"], tint: ["#2b3a5c", "#8a7a5a"], photoAt: [],
    posts: [{ headline: "Selling your business starts a year ahead" }, { headline: "Wills prepared in one visit" }, { headline: "What to bring to your first meeting", items: ["Government photo ID", "Your most recent will", "A list of your questions"] }, { headline: "Plain answers, fixed fees", sub: "You know the full price before we start, and you can call us directly." }] },
  { key: "gym", name: "Forge Fitness", type: "Gym", primary: "#171717", secondary: "#a3e635", font: "Bebas Neue", tint: ["#2a2a2a", "#a3e635"], photoAt: [3],
    posts: [{ headline: "No contracts. Just show up" }, { headline: "6am crew starts Monday", stat: { value: "6AM" }, sub: "Coached class, free for new members this week." }, { headline: "Your first week is free", offer: { big: "7 days", small: "free to try" }, cta: "Claim your week" }, { headline: "Strong is a habit" }] },
]

const photo = async (a: string, b: string, n: number) => {
  const shapes = Array.from({ length: 5 }, (_, i) => `<ellipse cx="${(i * 311 + n * 190) % 1024}" cy="${(i * 523 + n * 90) % 1536}" rx="${220 + i * 40}" ry="${160 + i * 60}" fill="${i % 2 ? b : a}" opacity="0.55"/>`).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1536"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><filter id="f"><feGaussianBlur stdDeviation="70"/></filter></defs><rect width="100%" height="100%" fill="url(#g)"/><g filter="url(#f)">${shapes}</g></svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer()
}

async function main() {
  const out = process.argv[2]
  if (!out) throw new Error("usage: node x.mjs OUT.jpg")
  const CW = 300, CH = 375, GAP = 8
  const cols = 6
  const cells: { input: Buffer; left: number; top: number }[] = []
  let row = 0
  for (const b of BIZ) {
    const profile = deriveProfile({ name: b.name, businessType: b.type, brand: { primary: b.primary, colors: [b.primary, b.secondary], font: b.font } })
    if (b.modes) profile.modes = b.modes
    const put = async (buf: Buffer, col: number) => cells.push({ input: await sharp(buf).resize(CW, CH).jpeg({ quality: 88 }).toBuffer(), left: col * (CW + GAP), top: row * (CH + GAP) })
    // before
    const ph = await photo(b.tint[0], b.tint[1], row)
    const font = fontFor(b.type)
    const w = await renderWordsPost({ words: b.posts[0].headline, font, bg: b.primary, size: "portrait" })
    if (w) await put(w, 0)
    const p = await renderPhotoPost({ photo: ph, px: { w: 1024, h: 1536 }, words: b.posts[1].headline, font, spot: null, size: "portrait" })
    await put(p.jpeg, 1)
    // after: four posts in a row, never the same layout twice
    const recent: string[] = []
    let n = 0
    for (let i = 0; i < b.posts.length; i++) {
      const content: Content = { ...b.posts[i], photo: b.photoAt.includes(i) ? await photo(b.tint[0], b.tint[1], row + i) : null }
      const r = await renderStyled({ profile, content, size: "portrait", recent, count: n++, look: false })
      if (!r) { console.log("no render", b.key, i); continue }
      recent.unshift(r.layout)
      console.log(b.key, i, r.layout, r.mode, r.verdict.ok ? "ok" : r.verdict.flaws.join(","))
      await put(r.jpeg, 2 + i)
    }
    row++
  }
  const sheet = sharp({ create: { width: cols * (CW + GAP) - GAP, height: row * (CH + GAP) - GAP, channels: 3, background: "#ffffff" } })
  writeFileSync(out, await sheet.composite(cells).jpeg({ quality: 90 }).toBuffer())
  console.log("wrote", out)
}
main().catch((e) => { console.error(e); process.exit(1) })
