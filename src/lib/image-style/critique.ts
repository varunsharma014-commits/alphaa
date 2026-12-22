// A look at the FINISHED image, the way a picky art director would, before it goes to anyone.
// Two checks: pixel checks in code (free, always on) and a Claude look at the picture (one cheap
// call, skipped when there is no key or IMAGE_CRITIC=off). A failed image is redrawn once in a different layout.
import jpeg from "jpeg-js"
import { z } from "zod/v4"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { claudeFor } from "@/lib/claude"
import { contrast } from "@/lib/card-layouts"
import type { Metrics } from "./kit"

export type Flaw = "empty_half" | "edge" | "too_much_text" | "small_type" | "unreadable" | "cut_off" | "off_brand" | "cluttered" | "no_name"
export type Verdict = { ok: boolean; flaws: Flaw[]; note?: string }

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`

/** Pixel checks of a finished JPEG, plus what the layout reported about itself. */
export function checkPixels(buf: Buffer, m: Metrics): Verdict {
  const { data, width: W, height: H } = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true })
  const N = 12
  const cw = W / N, ch = H / N
  const busy: boolean[][] = []
  for (let cy = 0; cy < N; cy++) {
    busy.push([])
    for (let cx = 0; cx < N; cx++) {
      let lo = 255, hi = 0
      for (let y = Math.floor(cy * ch); y < Math.floor((cy + 1) * ch); y += 3) for (let x = Math.floor(cx * cw); x < Math.floor((cx + 1) * cw); x += 3) {
        const i = (y * W + x) * 4
        const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
        if (l < lo) lo = l
        if (l > hi) hi = l
      }
      busy[cy].push(hi - lo > 40)
    }
  }
  const share = (f: (x: number, y: number) => boolean) => { let a = 0, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (f(x, y)) { a++; if (busy[y][x]) b++ } return b / a }
  const flaws: Flaw[] = []
  // "No empty half": each half of the picture has some content.
  const halves = [share((x) => x < N / 2), share((x) => x >= N / 2), share((_x, y) => y < N / 2), share((_x, y) => y >= N / 2)]
  m.empty = Math.min(...halves)
  if (m.empty < 0.04) flaws.push("empty_half")
  // The edge: the outer ring must differ from white and black by 1.5:1, or carry a border line.
  let r = 0, g = 0, b = 0, n = 0
  for (let x = 0; x < W; x += 6) for (const y of [0, H - 1]) { const i = (y * W + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++ }
  for (let y = 0; y < H; y += 6) for (const x of [0, W - 1]) { const i = (y * W + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++ }
  const edge = hex(r / n, g / n, b / n)
  let ringOk = contrast(edge, "#ffffff") >= 1.5 && contrast(edge, "#000000") >= 1.5
  if (!ringOk) { // a hairline border at 2px in counts
    let d = 0, t = 0
    for (let x = 0; x < W; x += 6) { const a = (2 * W + x) * 4, c = (12 * W + x) * 4; d += Math.abs(data[a] - data[c]); t++ }
    ringOk = d / t > 12
  }
  if (!ringOk) flaws.push("edge")
  if (m.headSize && m.headSize < 72 * (Math.min(W, H) / 1080) - 0.5) flaws.push("small_type")
  if (m.textShare > 0.3) flaws.push("too_much_text")
  return { ok: flaws.length === 0, flaws }
}

const Look = z.object({
  legible: z.boolean().describe("Every word is easy to read at phone size: no text over busy detail, nothing too small or faint."),
  cut_off: z.boolean().describe("Any word, letter, logo or photo cut off by an edge, or text running into another element or its box."),
  empty: z.boolean().describe("A whole side or half of the picture is empty for no reason, or the picture feels unfinished."),
  on_brand: z.boolean().describe("It looks like it belongs to this business (its kind, colours and feel), not like a generic template."),
  has_name: z.boolean().describe("The business name or logo is visible."),
  note: z.string().describe("One short sentence on the worst problem, or an empty string."),
})

/** A Claude look at the finished image. Null when it can't be done (no key, off, or an error): that never blocks a post. */
export async function lookAtFinished(buf: Buffer, who: { name: string; kind: string; mood: string }): Promise<Verdict | null> {
  if (process.env.IMAGE_CRITIC === "off" || !process.env.ANTHROPIC_API_KEY) return null
  try {
    const msg = await claudeFor("social").messages.parse({
      model: "claude-sonnet-5-5",
      max_tokens: 1200,
      output_config: { effort: "low", format: zodOutputFormat(Look) },
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: buf.toString("base64") } }, { type: "text", text: `A finished social post picture for "${who.name}", a ${who.kind}. Their feel: ${who.mood}. Judge it like a picky art director. Be fair: a plain, clear picture passes; only real problems count.` }] }],
    })
    const o = msg.parsed_output
    if (!o) return null
    const flaws: Flaw[] = []
    if (!o.legible) flaws.push("unreadable")
    if (o.cut_off) flaws.push("cut_off")
    if (o.empty) flaws.push("empty_half")
    if (!o.on_brand) flaws.push("off_brand")
    if (!o.has_name) flaws.push("no_name")
    return { ok: flaws.length === 0, flaws, note: o.note || undefined }
  } catch (err) {
    console.error("[image-style] critic", err instanceof Error ? err.message : err)
    return null
  }
}
