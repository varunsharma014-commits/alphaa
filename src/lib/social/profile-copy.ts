// Bio limits per platform and a check on a bio the owner (or Winnie) wrote. Pure. Tests: scripts/test-marketing-checks.ts
import type { SocialPlatform } from "./types"
export const BIO_LIMIT: Record<SocialPlatform, number> = { instagram: 150, x: 160, tiktok: 80, linkedin: 220, facebook: 101 }
export function bioProblems(platform: SocialPlatform, bio: string, o: { business?: string; city?: string | null } = {}): string[] {
  const p: string[] = [], t = bio.trim()
  if (!t) return ["The bio is empty."]
  if ([...t].length > BIO_LIMIT[platform]) p.push(`Over the ${BIO_LIMIT[platform]} character limit.`)
  if (o.business && !t.toLowerCase().includes(o.business.toLowerCase().slice(0, 10))) p.push("The business name is not in the bio.")
  if (o.city && !t.toLowerCase().includes(o.city.toLowerCase())) p.push("Say where you work. People search by place.")
  if (!/\b(book|call|visit|shop|order|message|dm|link|get|see)\b/i.test(t)) p.push("No next step. Tell people what to do.")
  if (/[—–]/.test(t)) p.push("A dash is used as punctuation.")
  return p
}
