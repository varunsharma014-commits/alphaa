// The brand's own headline typeface. A Google Fonts family is fetched once, cached on disk, and
// drawn as paths like our bundled ones; when it can't be fetched or can't draw the words, the
// bundled face for the kind of business is used, and Inter after that (photo-type.ts setFor).
import path from "path"
import os from "os"
import { mkdir, readFile, writeFile } from "fs/promises"
import opentype from "opentype.js"
import type { Face, Font } from "@/lib/photo-type"
import { FACE, face as bundledFace, type PostFont } from "@/lib/photo-type"
import type { StyleProfile } from "./profile"

const DIR = path.join(os.tmpdir(), "winnie-brand-fonts")
// An old-style user agent makes Google answer with plain TrueType files, which opentype.js reads.
const UA = "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1"
const memo = new Map<string, Promise<Font | null>>()
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const parse = (b: Buffer) => opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)

async function fetchFamily(family: string, weight: number): Promise<Font | null> {
  const file = path.join(DIR, `${slug(family)}-${weight}.ttf`)
  try { return parse(await readFile(file)) } catch { /* not cached yet */ }
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weight}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) })
    let text = css.ok ? await css.text() : ""
    // Some families have no such weight: ask for the regular one.
    if (!text) text = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) })).text()
    const url = text.match(/src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/)?.[1]
    if (!url) return null
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) return null
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length > 3_000_000) return null
    const f = parse(buf)
    await mkdir(DIR, { recursive: true }).then(() => writeFile(file, buf)).catch(() => null)
    return f
  } catch {
    return null
  }
}

/** A Google Fonts family at one weight, or null (offline, unknown family). Never throws. */
export function googleFont(family: string, weight = 700): Promise<Font | null> {
  const k = `${family}:${weight}`
  const hit = memo.get(k)
  if (hit) return hit
  const p = fetchFamily(family, weight)
  memo.set(k, p)
  p.then((f) => { if (!f) memo.delete(k) }) // a miss is retried on the next render
  return p
}

/** Heavier, tighter faces take more room: the biggest headline size on a 1080 canvas for the brand's face. */
const CUSTOM_FACE: Face = { file: "", size: 168, lead: 0.98, track: -0.015 }

export type Head = { f: Font; m: Face; /** Which face was really used. */ source: "brand" | "bundled" }

/** The headline face for a profile: the brand's own when it loads, else the bundled one for the business. */
export async function headFace(p: Pick<StyleProfile, "font">): Promise<Head> {
  if (p.font.head) {
    const f = await googleFont(p.font.head, 700)
    if (f) return { f, m: { ...CUSTOM_FACE, upper: /^(anton|bebas|oswald|league gothic|archivo black|fjalla|teko)/i.test(p.font.head) || undefined }, source: "brand" }
  }
  return { f: await bundledFace(p.font.bundled), m: FACE[p.font.bundled], source: "bundled" }
}
export type { PostFont }
