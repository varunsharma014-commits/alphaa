export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { CONNECT_CODE_MS, codeHash, connectionKey, helloKey, keyUserId, verifyConnectCode, indexNowKey } from "@/lib/connector/keys"
import { maskEmail } from "@/lib/connector/wp-links"
import { realEmail } from "@/lib/sites"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { publicUrl, bareHost, assertPublicHost } from "@/lib/connector/user"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

// Called by the WordPress plugin when the owner pastes their key (every plugin version), or when
// they arrive with a connect link (plugin 1.7.0+: `code`, a 10 minute, single-use stand-in for the
// key; the answer carries the key so nothing is pasted). Public route: the key or the code is the proof.
//
// `peek: true` with a code (plugin 1.8.0+) connects nothing and uses nothing up: it answers with
// WHOSE Agent Winnie account the link belongs to (masked email + business name), which the plugin shows
// on its confirming screen. Without it, anyone could put a stranger's domain on their own account
// and send that site's admin a link that binds the site to the sender on one click.
// Plugin 1.7.0 sends no `peek` and connects as before.
const body = z.object({ key: z.string().min(10).max(200).optional(), code: z.string().min(10).max(200).optional(), peek: z.boolean().optional(), siteUrl: z.string().max(500), restUrl: z.string().max(500), version: z.string().max(20) })

const REKEY_MSG = "This key no longer works for this site. Go back to Agent Winnie and tap Connect my site again."
const USED = "wp_code_used"
const USED_MSG = "That connect link was already used. If Agent Winnie shows your site as connected, you’re done. If not, go back to Agent Winnie and tap Connect my site again."
// Claimed in this process first (two requests can't both pass the database look-up), then on record.
const claimed = new Map<string, number>()

/** True when this call is the first to use the code. */
async function claimCodeOnce(userId: string, code: string): Promise<boolean> {
  const hash = codeHash(code)
  const now = Date.now()
  for (const [h, at] of claimed) if (now - at > CONNECT_CODE_MS * 2) claimed.delete(h)
  if (claimed.has(hash)) return false
  claimed.set(hash, now)
  const seen = await db.mockActivity.findFirst({ where: { userId, type: USED, createdAt: { gte: new Date(now - CONNECT_CODE_MS * 2) }, metadata: { path: ["hash"], equals: hash } }, select: { id: true } })
  if (seen) return false
  await db.mockActivity.create({ data: { userId, type: USED, title: "WordPress connect link used", metadata: { hash } } })
  return true
}

export async function POST(req: Request) {
  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return apiError("bad_request", { extra: { ok: false } })
  }
  const byCode = !input.key && !!input.code
  if (byCode && !verifyConnectCode(input.code)) return NextResponse.json({ ok: false, error: "That connect link has expired. Go back to Agent Winnie and tap Connect my site again." }, { status: 401 })
  const userId = byCode ? verifyConnectCode(input.code) : keyUserId(input.key)
  if (!userId) return NextResponse.json({ ok: false, error: "That key isn’t valid. Copy it again from your Agent Winnie agent." }, { status: 401 })
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return NextResponse.json({ ok: false, error: "That key isn’t valid. Copy it again from your Agent Winnie agent." }, { status: 401 })
  // The brand's key version: 0 until the owner resets the key (POST /api/connect/wp/key).
  const keyV = (await getAgentSettings(user.id)).wpKey?.v ?? 0
  // A pasted key must be this brand's key at that version. `rekey` tells the plugin (1.8.1+) its
  // key is no longer good, so it shows "Connect again" instead of a dead key.
  const pasted = byCode ? null : helloKey(input.key, keyV, input.version)
  if (!byCode && !pasted) return NextResponse.json({ ok: false, rekey: true, error: REKEY_MSG }, { status: 401 })
  const held = pasted?.held ?? { keyV, legacy: false }

  const site = publicUrl(input.siteUrl)
  const rest = publicUrl(input.restUrl)
  if (!site || !rest || bareHost(site.hostname) !== bareHost(rest.hostname)) {
    return NextResponse.json({ ok: false, error: "This site’s address can’t be reached from the internet." }, { status: 400 })
  }
  try {
    await assertPublicHost(rest.hostname)
  } catch {
    return NextResponse.json({ ok: false, error: "This site’s address can’t be reached from the internet." }, { status: 400 })
  }
  const own = user.websiteUrl ? publicUrl(user.websiteUrl.startsWith("http") ? user.websiteUrl : `https://${user.websiteUrl}`) : null
  if (own && bareHost(own.hostname) !== bareHost(site.hostname)) {
    return NextResponse.json({ ok: false, error: `This ${byCode ? "Agent Winnie account" : "key"} is for ${bareHost(own.hostname)}, but this site is ${bareHost(site.hostname)}.` }, { status: 400 })
  }

  const account = maskEmail(realEmail(user.email))
  if (byCode && input.peek) {
    return NextResponse.json({ ok: true, peek: true, account, business: (user.businessName ?? "").trim().slice(0, 80), site: bareHost(site.hostname) })
  }
  if (byCode && !(await claimCodeOnce(user.id, input.code!))) return NextResponse.json({ ok: false, error: USED_MSG }, { status: 401 })

  const now = new Date().toISOString()
  await saveAgentSettings(user.id, { site: undefined, wp: { siteUrl: site.toString(), restUrl: rest.toString(), version: input.version, connectedAt: now, lastSeenAt: now, ...held } })
  await db.mockActivity.create({ data: { userId: user.id, type: "site_connected", title: `Connected to ${bareHost(site.hostname)} (WordPress)`, metadata: { siteUrl: site.toString() } } })
  // Pays off right away: I check the site and line up the first fix (lib/agent/payoff.ts).
  await startPayoff(user.id, ["site"]).catch(() => null)
  void track(user.id, "connected", { what: ["site"], platform: "wordpress" })
  // The key goes back with a connect code, and when a site that came with a key from the earlier
  // server secret can save its new one (the plugin keeps whatever key this answer carries).
  const key = byCode ? connectionKey(user.id, keyV) : pasted?.send ?? null
  return NextResponse.json({ ok: true, indexnow: indexNowKey(user.id, held.legacy), account, ...(key ? { key } : {}) })
}
