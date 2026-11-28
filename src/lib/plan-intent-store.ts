import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { cleanIntent, mergeIntent, validScanId, type PlanChoice, type PlanIntent } from "@/lib/plan-intent"

// Where the picked plan lives on the account: agent settings `intent` (lib/plan-intent.ts).
// Every write is best effort: losing an intent only means the default plan (Pro monthly) shows.

export async function getIntent(userId: string): Promise<PlanIntent | null> {
  try {
    return cleanIntent((await getAgentSettings(userId)).intent)
  } catch {
    return null
  }
}

/** Save a new plan choice and/or scan; returns what is stored afterwards. */
export async function rememberIntent(userId: string, patch: { choice?: PlanChoice | null; scan?: string | null }, known?: PlanIntent | null): Promise<PlanIntent | null> {
  try {
    const stored = known === undefined ? await getIntent(userId) : known
    const next = mergeIntent(stored, patch)
    if (!next) return stored
    await saveAgentSettings(userId, { intent: next })
    return next
  } catch (e) {
    console.error("[intent] save failed", userId, e instanceof Error ? e.message : e)
    return known ?? null
  }
}

/**
 * A signed-in account that has not finished setup just started a scan (the onboarding chat):
 * remember which one, so a return visit resumes from it instead of asking for the website again,
 * and the convert emails can reach someone who never tapped "Get started". Never throws.
 */
export async function noteScanForAccount(scanId: string): Promise<void> {
  try {
    if (!validScanId(scanId)) return
    const { auth } = await import("@/lib/auth")
    const { userId: clerkId } = await auth()
    if (!clerkId) return
    const user = await db.user.findUnique({ where: { clerkId }, select: { id: true, onboardingCompleted: true } })
    if (!user || user.onboardingCompleted) return
    await rememberIntent(user.id, { scan: scanId })
  } catch {
    // signed out, or auth unavailable on this route: nothing to remember
  }
}

/** The remembered scan, once it has a result (a scan still running, or deleted, is not resumable). */
export async function finishedScanFor(intent: PlanIntent | null): Promise<string | null> {
  if (!intent?.scan) return null
  const lead = await db.scanLead.findUnique({ where: { id: intent.scan }, select: { id: true, visibilityScore: true, userId: true } }).catch(() => null)
  return lead && lead.visibilityScore !== null ? lead.id : null
}
