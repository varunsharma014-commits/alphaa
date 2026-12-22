// Same 8 photo briefs through each generated-photo provider (OpenAI image vs Google Gemini image), then drawn into the
// new layouts, as one contact sheet. A provider without its key is skipped and shown as an empty tile.
//   OPENAI_API_KEY=... GEMINI_API_KEY=... run this, argument = output.jpg. Costs one image per brief per provider (16 at most).
// Text is never drawn by the model: the layouts set it in code.
import sharp, { type OverlayOptions } from "sharp"
import { writeFileSync } from "node:fs"
import { takePhoto, type PhotoProvider } from "@/lib/post-photo"
import { deriveProfile, photoBrief } from "@/lib/image-style/profile"
import { renderStyled } from "@/lib/image-style/render"

const BRIEFS: { type: string; primary: string; secondary: string; font: string; headline: string; photo: string }[] = [
  { type: "Dental clinic", primary: "#0e7490", secondary: "#f59e0b", font: "Nunito", headline: "Kids smile without fear", photo: "A toothbrush standing in a glass on a sunlit bathroom shelf, hard morning light, a crumb of toothpaste on the rim" },
  { type: "Restaurant", primary: "#7f1d1d", secondary: "#fbbf24", font: "Playfair Display", headline: "Fresh pasta every Friday", photo: "Overhead of fresh pasta sheets dusted with flour on a worn wooden board, long window shadows" },
  { type: "Plumbing service", primary: "#1e40af", secondary: "#f97316", font: "Oswald", headline: "Stop that leak before morning", photo: "Macro of a single water drop about to fall from an old brass tap, deep blue wall behind" },
  { type: "Gift boutique", primary: "#b4637a", secondary: "#4d7c5b", font: "Cormorant Garamond", headline: "Wrapped free on every gift", photo: "A gift wrapped in cream paper and linen twine on a pale pink table, soft side light, a loose thread" },
  { type: "Law firm", primary: "#1f2a44", secondary: "#b8893b", font: "Libre Baskerville", headline: "Wills prepared in one visit", photo: "A fountain pen resting beside a closed leather folder on a dark walnut desk, warm lamp light" },
  { type: "Gym", primary: "#171717", secondary: "#a3e635", font: "Bebas Neue", headline: "Your first week is free", photo: "A worn black kettlebell on a rubber gym floor, hard overhead light, chalk dust around it" },
  { type: "Bakery", primary: "#92400e", secondary: "#16a34a", font: "Fraunces", headline: "Warm at 7am", photo: "A split sourdough loaf on a floured counter, steam rising, flour scattered, morning window light" },
  { type: "Landscaping company", primary: "#166534", secondary: "#f59e0b", font: "Poppins", headline: "Spring cleanup booking now", photo: "A freshly edged lawn border with dark mulch, low golden evening light, a single fallen leaf" },
]
const CW = 360, CH = 450

async function main() {
  const out = process.argv[2]
  if (!out) throw new Error("usage: image-provider-compare OUT.jpg")
  const providers: PhotoProvider[] = ["openai", "gemini"]
  const have: Record<PhotoProvider, boolean> = { openai: !!process.env.OPENAI_API_KEY, gemini: !!process.env.GEMINI_API_KEY }
  const cells: OverlayOptions[] = []
  const tile = async (buf: Buffer | null, col: number, row: number, label: string) => {
    const input = buf ? await sharp(buf).resize(CW, CH, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer() : await sharp({ create: { width: CW, height: CH, channels: 3, background: "#e5e7eb" } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}"><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#6b7280">${label}</text></svg>`), left: 0, top: 0 }]).jpeg().toBuffer()
    cells.push({ input, left: col * (CW + 8), top: row * (CH + 8) })
  }
  for (const [row, b] of BRIEFS.entries()) {
    const profile = deriveProfile({ name: `${b.type} sample`, businessType: b.type, brand: { primary: b.primary, colors: [b.primary, b.secondary], font: b.font } })
    const look = photoBrief(profile)
    let col = 0
    for (const prov of providers) {
      let photo: Buffer | null = null
      if (have[prov]) photo = await takePhoto(`${b.photo}. Brand colours: ${look.palette}. Feeling: ${look.mood}.`, "tall", prov)
      await tile(photo, col++, row, have[prov] ? `${prov}: no image` : `${prov}: no key, skipped`)
      const clean = photo ? await sharp(photo).rotate().jpeg({ quality: 90 }).toBuffer() : null
      const r = await renderStyled({ profile, content: { headline: b.headline, photo: clean }, size: "portrait", look: false, count: row })
      await tile(r?.jpeg ?? null, col++, row, "layout failed")
    }
  }
  const w = 4 * (CW + 8) - 8, h = BRIEFS.length * (CH + 8) - 8
  writeFileSync(out, await sharp({ create: { width: w, height: h, channels: 3, background: "#ffffff" } }).composite(cells).jpeg({ quality: 88 }).toBuffer())
  console.log("wrote", out, "providers with keys:", providers.filter((p) => have[p]).join(", ") || "none")
}
main().catch((e) => { console.error(e); process.exit(1) })
