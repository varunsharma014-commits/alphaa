// Promotion calendar with margin rules. The dates are the shopping moments already in
// lib/learning/seasons.ts (computed per year, never typed in) plus the owner's own key dates.
// The discount ceiling comes only from the owner's margin and the floor they set: nothing is
// guessed, and a missing number comes back as "I need X". Pure. Tests: scripts/test-promos.ts
import { MOMENTS, momentDate, longDate, type SeasonCountry } from "@/lib/learning/seasons"
import type { KeyDate } from "@/lib/learning/facts-rules"

export type PromoInput = {
  country: SeasonCountry | string | null
  businessType: string | null
  now?: Date
  /** Plan this many days ahead (default 60). */
  lead?: number
  ownerDates?: KeyDate[]
  /** Gross margin before any discount, in percent. */
  marginPct: number | null
  /** The lowest margin the owner accepts on a discounted sale, in percent. */
  floorPct: number | null
}
export type PromoSlot = { key: string; name: string; when: string; days: number; kind: "shopping" | "owner"; /** Largest discount that keeps the floor; null = I cannot say yet. */ maxDiscountPct: number | null }
export type PromoPlan = { slots: PromoSlot[]; /** What I need before I can give a discount ceiling. */ need: string[] }

const DAY = 86_400_000
const pos = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0

/**
 * Largest discount (percent of the price) that still leaves the floor margin. Price 100, margin m
 * means cost 100(1-m). After discount d the margin is (m-d)/(1-d), so d <= (m-f)/(1-f).
 * Null when either number is missing or the floor is already above the margin.
 */
export function maxDiscountPct(marginPct: number | null, floorPct: number | null): number | null {
  if (!pos(marginPct) || marginPct > 100 || !pos(floorPct) || floorPct >= 100) return null
  const m = marginPct / 100, f = floorPct / 100
  if (f >= m) return 0
  return Math.floor(((m - f) / (1 - f)) * 1000) / 10
}

export type DiscountCheck = { ok: boolean; reason: string }
/** A proposed discount against the owner's floor. Refuses when the floor would break or I lack a number. */
export function checkDiscount(discountPct: number, marginPct: number | null, floorPct: number | null): DiscountCheck {
  if (!pos(marginPct)) return { ok: false, reason: "I need your margin first, the share of a sale you keep after costs. Then I can check the discount." }
  if (!pos(floorPct)) return { ok: false, reason: "I need the lowest margin you will accept on a sale. Tell me that and I will check the discount against it." }
  const max = maxDiscountPct(marginPct, floorPct)
  if (max === null) return { ok: false, reason: "Those margin numbers don’t add up. Check them and I will try again." }
  if (!(discountPct > 0)) return { ok: false, reason: "A discount has to be more than zero." }
  if (discountPct > max) return { ok: false, reason: max === 0 ? `Your margin is already at or under the ${floorPct}% floor you set, so I won’t put a discount on it.` : `${discountPct}% off takes your margin under the ${floorPct}% floor you set. The most I can offer is ${max}% off.` }
  return { ok: true, reason: `${discountPct}% off keeps your margin at or above ${floorPct}%.` }
}

export function promoPlan(i: PromoInput): PromoPlan {
  const need: string[] = []
  if (!pos(i.marginPct)) need.push("your margin: the share of a sale you keep after costs")
  if (!pos(i.floorPct)) need.push("the lowest margin you will accept on a discounted sale")
  const max = maxDiscountPct(i.marginPct, i.floorPct)
  const today = new Date(Date.UTC((i.now ?? new Date()).getUTCFullYear(), (i.now ?? new Date()).getUTCMonth(), (i.now ?? new Date()).getUTCDate()))
  const lead = i.lead ?? 60
  const country = i.country === "us" || i.country === "ca" ? i.country : null
  const type = i.businessType ?? ""
  const slots: PromoSlot[] = []
  const days = (d: Date) => Math.round((d.getTime() - today.getTime()) / DAY)
  for (const d of i.ownerDates ?? []) {
    for (const yr of d.year ? [d.year] : [today.getUTCFullYear(), today.getUTCFullYear() + 1]) {
      const date = new Date(Date.UTC(yr, d.month - 1, d.day))
      const n = days(date)
      if (n >= 7 && n <= lead) slots.push({ key: `promo:own:${d.id}`, name: d.label, when: longDate(date), days: n, kind: "owner", maxDiscountPct: max })
    }
  }
  if (country) {
    for (const m of MOMENTS) {
      // Only shopping moments: a public holiday or a clock change is not a reason to discount.
      if (m.kind !== "retail" || !m.countries.includes(country) || (m.fits && !m.fits.test(type))) continue
      for (const yr of [today.getUTCFullYear(), today.getUTCFullYear() + 1]) {
        const date = momentDate(m.id, yr)
        if (!date) continue
        const n = days(date)
        // A week's notice is the least a promotion needs to be written, approved and scheduled.
        if (n >= 7 && n <= lead) slots.push({ key: `promo:${m.id}`, name: m.name, when: longDate(date), days: n, kind: "shopping", maxDiscountPct: max })
      }
    }
  }
  slots.sort((a, b) => a.days - b.days)
  return { slots, need }
}

/** One line per slot, plain. With the ceiling when I have it; with what I need when I don't. */
export function promoLines(p: PromoPlan, max = 3): string[] {
  const out = p.slots.slice(0, max).map((s) => `${s.name} is ${s.when}.${s.maxDiscountPct === null ? "" : s.maxDiscountPct === 0 ? " Your margin leaves no room for a discount." : ` I can offer up to ${s.maxDiscountPct}% off and keep your margin floor.`}`)
  if (out.length && p.need.length) out.push(`To plan a discount I need ${p.need[0]}.`)
  return out
}
