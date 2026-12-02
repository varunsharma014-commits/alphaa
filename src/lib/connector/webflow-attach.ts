import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { encryptSecret, decryptSecret } from "@/lib/checks/bing-webmaster"
import { FOUNDER_EMAILS } from "@/lib/billing"
import {
  memoryPendingStore, openPendingWith, sealPendingWith, sitePickNote, webflowRevoke, webflowSetup, WF_PENDING_MAX_AGE as MAX_AGE,
  type PendingRecord, type PendingStore,
} from "@/lib/connector/webflow"

// A Webflow install that starts on Webflow's side (Marketplace / Install button) often arrives
// before the owner is signed in to Alphaa. The OAuth code is exchanged immediately; the token is
// kept SERVER-SIDE ONLY, encrypted (AES-256-GCM), in one short-lived database row for up to 60
// minutes, so a deploy or restart between the authorization and the sign-up doesn't lose it. The
// browser gets only an httpOnly cookie holding an encrypted random handle. After sign-up / sign-in,
// /api/connect/webflow/finish swaps the handle for the token (one use: the row is deleted as it is
// read) and attaches it. One Webflow authorization, never two. Unclaimed tokens are revoked at
// Webflow and deleted once they expire.
export const WF_PENDING_COOKIE = "wf_pending"
export const WF_PENDING_MAX_AGE = MAX_AGE // seconds

// The nonce of the authorization request this browser started (/api/connect/webflow/start). Webflow
// codes are valid for 15 minutes, so the nonce is too.
export const WF_STATE_COOKIE = "wf_state"
export const WF_STATE_MAX_AGE = 60 * 15 // seconds

// Rows live on the house (founder) account like the other no-brand records (usage_house,
// growth_waitlist): the person installing has no account yet. Never shown anywhere.
const TYPE = "wf_pending"
let house: string | null | undefined
async function houseOwner(): Promise<string | null> {
  if (house) return house
  const u = await db.user.findFirst({ where: { email: FOUNDER_EMAILS[0] }, select: { id: true } }).catch(() => null)
  house = u?.id ?? null
  return house
}

// Local development with no house account: this process's memory (lost on restart).
const g = globalThis as unknown as { __wfPending?: Map<string, PendingRecord> }
const memory = memoryPendingStore((g.__wfPending ??= new Map<string, PendingRecord>()))

const recOf = (metadata: unknown): PendingRecord | null => {
  const m = (metadata ?? {}) as { tokenEnc?: unknown; exp?: unknown }
  return typeof m.tokenEnc === "string" && typeof m.exp === "number" ? { tokenEnc: m.tokenEnc, exp: m.exp } : null
}

const dbStore: PendingStore = {
  async put(key, rec) {
    const userId = await houseOwner()
    if (!userId) return memory.put(key, rec)
    await db.mockActivity.create({ data: { userId, type: TYPE, title: "Webflow install waiting for sign-in", metadata: { key, tokenEnc: rec.tokenEnc, exp: rec.exp } } })
  },
  async take(key) {
    const row = await db.mockActivity.findFirst({ where: { type: TYPE, metadata: { path: ["key"], equals: key } }, select: { id: true, metadata: true } })
    if (!row) return memory.take(key)
    // Single use: only the request whose delete removed the row gets the token.
    const { count } = await db.mockActivity.deleteMany({ where: { id: row.id } })
    return count === 1 ? recOf(row.metadata) : null
  },
}

/** Tokens nobody claimed in time: give the access back at Webflow and delete the row. */
async function prune(now = Date.now()): Promise<void> {
  try {
    const old = await db.mockActivity.findMany({ where: { type: TYPE, createdAt: { lt: new Date(now - MAX_AGE * 1000) } }, select: { id: true, metadata: true }, take: 20 })
    for (const row of old) {
      const { count } = await db.mockActivity.deleteMany({ where: { id: row.id } })
      const rec = count === 1 ? recOf(row.metadata) : null
      if (!rec) continue
      try {
        const { accessToken } = JSON.parse(decryptSecret(rec.tokenEnc)) as { accessToken?: string }
        if (accessToken) void webflowRevoke(accessToken)
      } catch {
        /* unreadable: the row is gone, nothing to revoke */
      }
    }
  } catch (e) {
    console.error("[Webflow pending] prune", e instanceof Error ? e.message : "error")
  }
}

/** Park a freshly exchanged token server-side; returns the cookie value (an encrypted random handle). */
export async function sealPending(accessToken: string): Promise<string> {
  void prune()
  return sealPendingWith(dbStore, accessToken)
}

/** Swap the cookie's handle for the parked token (one use). Null when unknown, used or expired. */
export async function openPending(value: string | undefined): Promise<string | null> {
  return openPendingWith(dbStore, value)
}

type AttachUser = { id: string; websiteUrl: string | null; stripeSubscriptionId?: string | null; stripeCustomerId?: string | null }

export type AttachResult = { error: string } | { error?: undefined; label: string; note: string | null; needsSitePick: boolean }

const bare = (u: string) => u.replace(/^https?:\/\//i, "").replace(/\/+$/, "")
const hostOf = (u: string | null): string | null => {
  if (!u) return null
  try {
    return new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`).hostname
  } catch {
    return null
  }
}

/**
 * Connect the Webflow site behind `accessToken` to this user. `note` is an owner sentence for the
 * landing page when the connected site isn't plainly the account's own website.
 */
export async function attachWebflow(user: AttachUser, accessToken: string): Promise<AttachResult> {
  const host = hostOf(user.websiteUrl)
  const setup = await webflowSetup(accessToken, host)
  if ("error" in setup) return { error: setup.error }

  const before = await getAgentSettings(user.id).catch(() => null)
  // One website per account: connecting Webflow replaces any WordPress connection.
  await saveAgentSettings(user.id, {
    wp: undefined,
    site: {
      platform: "webflow",
      siteUrl: setup.siteUrl,
      label: setup.label,
      tokenEnc: encryptSecret(JSON.stringify({ accessToken })),
      config: setup.config,
      connectedAt: new Date().toISOString(),
    },
  })

  let note = sitePickNote(setup.label, setup.needsSitePick)
  let switched = false
  if (!user.websiteUrl) {
    await db.user.update({ where: { id: user.id }, data: { websiteUrl: bare(setup.siteUrl) } })
  } else if (!setup.matched && setup.siteCount === 1) {
    // Exactly one site was authorized and it isn't the website on the account. A brand-new account
    // (no website connection before this one, never paid) follows the authorization; an
    // established one keeps its website and is told.
    const connectedBefore = !!before && !!(before.wp || before.site || before.tagSeen)
    const paid = !!user.stripeSubscriptionId || !!user.stripeCustomerId || !!(await db.mockActivity.findFirst({ where: { userId: user.id, type: "plan_purchase" }, select: { id: true } }).catch(() => true))
    if (!connectedBefore && !paid) {
      await db.user.update({ where: { id: user.id }, data: { websiteUrl: bare(setup.siteUrl) } })
      switched = true
      note = `I connected ${setup.label} and made it your website here, because it’s the only site you authorized. It replaced ${bare(user.websiteUrl)}.`
    } else {
      note = `I connected ${setup.label}, but your website here is still ${bare(user.websiteUrl)}. If that’s the wrong site, disconnect and authorize only the site you want.`
    }
  }

  await db.mockActivity.create({
    data: {
      userId: user.id,
      type: "site_connected",
      title: `Connected your Webflow site ${setup.label}`,
      metadata: {
        platform: "webflow", siteUrl: setup.siteUrl, label: setup.label, sitesAuthorized: setup.siteCount,
        ...(setup.needsSitePick ? { needsSitePick: true } : {}),
        ...(switched ? { websiteWas: bare(user.websiteUrl ?? "") } : {}),
        ...(note ? { note } : {}),
      },
    },
  })
  return { label: setup.label, note, needsSitePick: setup.needsSitePick }
}
