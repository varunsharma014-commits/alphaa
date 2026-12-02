// Pure parts of the day-90 report (no DB): its shape and its wording. Tests: scripts/test-proof.ts
import type { SinceRow } from "./rules"

export type Day90 = {
  at: string
  startedAt: string
  /** Before → now, every row I can say something about. */
  rows: SinceRow[]
  engines: { name: string; before: string | null; now: string | null }[]
  /** Across the whole 90 days. */
  named: number
  asked: number
  /** "AI named you in 11 of the 480 answers I checked in your first 90 days." */
  line: string
  /** null = no paid plan (a comped account): the guarantee does not come into it. */
  guarantee: { applies: boolean; credited: string | null; via: "stripe" | "shopify" | "wix" | null; text: string } | null
  next: string[]
  emailed: boolean
}

/** Pure: the sentence about the guarantee. Short and plain, either way. */
export function guaranteeText(o: { applies: boolean; credited: string | null; via: "stripe" | "shopify" | "wix" | null }): string {
  if (!o.applies) return "That’s 1 in 10 or more, so the guarantee does not apply. You are being named, and I keep working to raise it."
  if (!o.credited) return "That’s fewer than 1 in 10, so the guarantee applies. Your credit is on its way."
  if (o.via === "wix") return `That’s fewer than 1 in 10, so the guarantee applies. Your next month is free: I’m sending $${o.credited} back to you through your Wix billing within 5 business days. There’s nothing you need to do.`
  return o.via === "shopify"
    ? `That’s fewer than 1 in 10, so the guarantee applies. Your next month is free: I’m applying a $${o.credited} credit through your Shopify billing within 5 business days. There’s nothing you need to do.`
    : `That’s fewer than 1 in 10, so the guarantee applies. Your next month is free: I’ve applied a $${o.credited} credit to your account. There’s nothing you need to do.`
}

export function day90Subject(r: Day90): string {
  return r.guarantee?.credited ? "Your first 90 days, and your next month is free" : "Your first 90 days: where you started and where you are"
}
