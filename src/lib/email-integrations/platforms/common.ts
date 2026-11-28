// Shared helpers for the platform request builders / parsers (pure).
import type { Contact } from "@/lib/email-campaigns/store"
import type { Provider } from "../types"

export const EMAIL_RE = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[a-z]{2,}$/i
export const clip = (s: unknown, n: number) => (typeof s === "string" ? s : "").trim().slice(0, n)
export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
export const cleanEmail = (e: unknown): string | null => {
  const x = typeof e === "string" ? e.trim().toLowerCase() : ""
  return x && EMAIL_RE.test(x) ? x : null
}
export function contact(email: string, first: unknown, last: unknown, at: string, src: Provider): Contact {
  const n = clip([clip(first, 40), clip(last, 40)].filter(Boolean).join(" "), 60) || undefined
  return { e: email, n, at, src }
}
/** ISO without milliseconds, in UTC ("2026-12-01T15:00:00Z"). */
export const isoZ = (iso: string) => new Date(iso).toISOString().replace(/\.\d{3}Z$/, "Z")
