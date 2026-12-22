// Minimal types for opentype.js (only what lib/social-card.ts and lib/photo-type.ts use).
declare module "opentype.js" {
  export interface Path { toPathData(decimals?: number): string; getBoundingBox(): { x1: number; y1: number; x2: number; y2: number } }
  export interface Glyph { index: number; advanceWidth?: number; getPath(x: number, y: number, fontSize: number): Path }
  export interface Font {
    unitsPerEm: number
    getPath(text: string, x: number, y: number, fontSize: number): Path
    getAdvanceWidth(text: string, fontSize: number): number
    charToGlyph(ch: string): Glyph
    getKerningValue(left: Glyph, right: Glyph): number
  }
  export function parse(buffer: ArrayBuffer): Font
  const opentype: { parse: typeof parse }
  export default opentype
}
