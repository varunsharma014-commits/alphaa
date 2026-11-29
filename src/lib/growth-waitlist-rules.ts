// Pure rules for the Growth early-access list (lib/growth-waitlist.ts stores the rows).

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/

export function cleanWaitlistEmail(v: unknown): string | null {
  if (typeof v !== "string") return null
  const e = v.trim().toLowerCase()
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null
}

/** The business name typed on the form: one line, no control characters, 120 at most. Null when empty. */
export function cleanBusiness(v: unknown): string | null {
  if (typeof v !== "string") return null
  const b = v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)
  return b || null
}

// Public form: a few per visitor and a ceiling across everyone, per UTC day, in memory.
const PER_IP = 5
const PER_DAY = 300
let day = ""
let total = 0
const byIp = new Map<string, number>()
export function waitlistRoom(ip: string, now = new Date()): boolean {
  const d = now.toISOString().slice(0, 10)
  if (d !== day) { day = d; total = 0; byIp.clear() }
  const n = byIp.get(ip) ?? 0
  if (n >= PER_IP || total >= PER_DAY) return false
  byIp.set(ip, n + 1)
  total++
  return true
}
