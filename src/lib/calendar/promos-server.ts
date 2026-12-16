// The promotion calendar for one owner: shopping dates plus their own key dates, each with the
// biggest discount that keeps the margin floor they set. Reads settings only; changes nothing.
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { getFactStore } from "@/lib/learning/facts"
import { countryFor } from "@/lib/dataforseo-parse"
import { promoPlan, type PromoPlan } from "./promos"

export async function getPromoPlan(userId: string): Promise<PromoPlan & { marginPct: number | null; floorPct: number | null }> {
  const [user, s, store] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessType: true, city: true, state: true, websiteUrl: true } }),
    getAgentSettings(userId),
    getFactStore(userId).catch(() => null),
  ])
  const marginPct = s.economics?.marginPct ?? null
  const floorPct = s.economics?.marginFloorPct ?? null
  if (!user) return { slots: [], need: ["your business details"], marginPct, floorPct }
  const p = promoPlan({ country: countryFor(user), businessType: user.businessType, ownerDates: store?.dates ?? [], marginPct, floorPct })
  return { ...p, marginPct, floorPct }
}
