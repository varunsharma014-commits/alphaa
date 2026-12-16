// The testimonial store: MockActivity rows of type "testimonial" (no schema change). One row per
// quote; consent changes and withdrawals update the same row. Rules: ./testimonials-rules.ts
import { db } from "@/lib/db"
import { normalize, type Consent, type Testimonial, type TestimonialInput } from "./testimonials-rules"

export const TESTIMONIAL_TYPE = "testimonial"

const toT = (r: { id: string; createdAt: Date; metadata: unknown }): Testimonial => {
  const m = (r.metadata ?? {}) as Partial<Testimonial>
  return { id: r.id, quote: m.quote ?? "", name: m.name ?? null, source: m.source ?? "", sourceUrl: m.sourceUrl ?? null, date: m.date ?? r.createdAt.toISOString().slice(0, 10), consent: (m.consent as Consent) ?? "none", consentNote: m.consentNote ?? null, withdrawn: !!m.withdrawn, savedAt: r.createdAt.toISOString() }
}

export async function listTestimonials(userId: string, take = 100): Promise<Testimonial[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: TESTIMONIAL_TYPE }, orderBy: { createdAt: "desc" }, take })
  return rows.map(toT).filter((t) => t.quote)
}

export async function saveTestimonial(userId: string, input: TestimonialInput): Promise<{ ok: true; testimonial: Testimonial } | { ok: false; error: string }> {
  const n = normalize(input)
  if (!n.ok) return n
  const dupe = (await listTestimonials(userId, 200)).find((t) => t.quote.toLowerCase() === n.value.quote.toLowerCase() && !t.withdrawn)
  if (dupe) return { ok: true, testimonial: dupe }
  const row = await db.mockActivity.create({ data: { userId, type: TESTIMONIAL_TYPE, title: `Saved a customer quote${n.value.name ? ` from ${n.value.name}` : ""}`, metadata: { ...n.value, withdrawn: false } } })
  return { ok: true, testimonial: toT(row) }
}

/** Record the customer's answer ("granted" / "asked" / "none") or withdraw a quote (consent taken back). */
export async function updateConsent(userId: string, id: string, patch: { consent?: Consent; consentNote?: string | null; withdrawn?: boolean }): Promise<Testimonial | null> {
  const row = await db.mockActivity.findFirst({ where: { id, userId, type: TESTIMONIAL_TYPE } })
  if (!row) return null
  const next = { ...(row.metadata as object), ...(patch.consent ? { consent: patch.consent } : {}), ...(patch.consentNote !== undefined ? { consentNote: patch.consentNote } : {}), ...(patch.withdrawn !== undefined ? { withdrawn: patch.withdrawn } : {}) }
  const u = await db.mockActivity.update({ where: { id: row.id }, data: { metadata: next } })
  return toT(u)
}
