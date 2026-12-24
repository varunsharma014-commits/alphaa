// Owner-approved writes to Meta: build a proposed campaign (everything PAUSED), turn it on only
// when the owner taps, pause it. Every write is counted (usage "ads_op") and logged (ads_change).
import { houseImageFor } from "@/lib/image-variants"
import { db } from "@/lib/db"
import { tallyUsage } from "@/lib/usage"
import { listAccounts } from "@/lib/social/store"
import { dec } from "@/lib/social/store"
import { buildPaused, graph, setStatus, type CampaignSpec } from "./graph"
import { ProviderError } from "@/lib/social/errors"
import { partnerPageToken } from "./partner"
import { decToken, getAccess, getCampaign, listCampaigns, liveCampaigns, logChange, saveCampaign, type MetaCampaign } from "./store"
import { dailyFromMonthly, metaMonthlyCap } from "./plan"
import { prepareAudiences } from "./audience-ops"
import { adsForBudget, fewerAdsNote, gateFirstLaunch, gateNote, metaInput } from "@/lib/ads-os/client"

export type OpResult = { ok: true; said: string; campaign?: MetaCampaign } | { ok: false; error: string }

async function imageB64(userId: string, imageId: string | null | undefined): Promise<string | null> {
  if (!imageId) return null
  // agentwinnie.ai's own ads: a retired black & white house card is built in the colour house style.
  const id = await houseImageFor(userId, imageId).catch(() => imageId)
  const r = await db.mockActivity.findFirst({ where: { id, userId, type: "post_image" }, select: { metadata: true } })
  return (r?.metadata as { b64?: string } | null)?.b64 ?? null
}

/** The owner approved the plan (and its daily budget): create it on Meta, paused. */
export async function approveAndBuild(userId: string, id: string, input: { dailyBudget: number; privacyUrl?: string | null }): Promise<OpResult> {
  const [c, access, user] = await Promise.all([getCampaign(userId, id), getAccess(userId), db.user.findUnique({ where: { id: userId }, select: { websiteUrl: true } })])
  if (!c || c.status !== "proposed") return { ok: false, error: "That plan isn’t waiting any more." }
  if (!access) return { ok: false, error: "Reconnect Facebook & Instagram first." }
  const acct = access.adAccounts.find((a) => a.id === c.adAccountId)
  if (!acct) return { ok: false, error: "That ad account isn’t shared with me any more. Reconnect Facebook & Instagram." }
  if (acct.account_status !== 1) return { ok: false, error: "Meta says that ad account can’t run ads right now. Check it in Meta Ads Manager (billing or a review), then try again." }
  const daily = Math.round(input.dailyBudget * 100) / 100
  if (!(daily >= 1) || daily > 100_000) return { ok: false, error: "Give me a daily amount of at least 1." }

  // Never past the owner's monthly cap, counting what's already running.
  const cap = await metaMonthlyCap(userId)
  if (cap !== null) {
    const committed = liveCampaigns(await listCampaigns(userId, 50)).reduce((t, x) => t + x.plan.dailyBudget, 0)
    const room = dailyFromMonthly(cap) - committed
    if (daily > room) return { ok: false, error: `That’s over your monthly budget. The most I can spend a day here is ${Math.max(0, Math.floor(room * 100) / 100).toLocaleString("en-US")} ${acct.currency}. Lower it, or raise your budget in “What I do without asking”.` }
  }

  const page = (await listAccounts(userId)).find((a) => a.platform === "facebook" && a.externalId === c.pageId && a.status === "active")
  const site = user?.websiteUrl?.trim() ? `https://${user.websiteUrl.replace(/^https?:\/\//, "")}` : null
  if (c.plan.goal === "OUTCOME_TRAFFIC" && !site) return { ok: false, error: "Website-visit ads need your website on your profile." }
  const privacyUrl = (input.privacyUrl ?? c.privacyUrl ?? "").trim() || null
  const pixelId = access.picks.pixelId ?? null
  const leadsOn = c.plan.goal === "OUTCOME_LEADS" && c.plan.leadsOn === "website" ? "website" : "form"
  if (leadsOn === "website") {
    if (!pixelId) return { ok: false, error: "Website leads need your Meta Pixel. Pick it above, or switch back to the Facebook form." }
    if (!site) return { ok: false, error: "Website leads need your website on your profile." }
  } else if (c.plan.goal === "OUTCOME_LEADS") {
    if (!privacyUrl || !/^https:\/\/[^\s]+\.[^\s]+/.test(privacyUrl)) return { ok: false, error: "Meta needs a link to your privacy policy (https://…) for the lead form." }
  }

  // ADS-OS: the owner may have typed a different daily amount than the plan was written for; keep only the ads it can test fairly.
  const trimNote = fewerAdsNote(daily, c.plan.ads.length)
  if (trimNote) c.plan.ads = c.plan.ads.slice(0, adsForBudget(daily))
  const ads: CampaignSpec["ads"] = []
  for (const a of c.plan.ads) {
    const b64 = await imageB64(userId, a.imageId)
    if (b64) ads.push({ primaryText: a.primaryText, headline: a.headline, description: a.description, jpegB64: b64 })
  }
  if (!ads.length) return { ok: false, error: "The ad pictures are missing. Ask me for a new plan." }

  c.status = "building"
  c.approvedAt = new Date().toISOString()
  c.privacyUrl = privacyUrl
  c.plan.dailyBudget = daily
  c.built = { ads: [] }
  c.error = null
  await saveCampaign(userId, c)
  await logChange(userId, { campaignRowId: c.id, what: `approved “${c.name}” at ${daily} ${acct.currency} a day`, why: "You approved the plan.", by: "owner", after: daily })

  const token = decToken(access)
  // Audiences first (free, never spends). If it fails the build goes on without them, with one line for the owner.
  const aud = await prepareAudiences(userId, c, access, token)
  try {
    const built = await buildPaused(token, {
      adAccountId: c.adAccountId, currency: acct.currency, name: c.name, goal: c.plan.goal, special: c.plan.special, country: c.plan.country,
      dailyBudget: daily, pageId: c.pageId, pageToken: access.kind === "partner" ? await partnerPageToken(c.pageId) : page ? dec(page.tokenEnc) : null, igUserId: access.picks.igUserId ?? null, pixelId, leadsOn,
      website: site, privacyUrl, city: c.plan.city, radiusMiles: c.plan.radiusMiles, ads, ...(aud.audience ? { audience: aud.audience } : {}),
    }, async (what, objectId) => {
      tallyUsage(userId, "ads_op")
      if (what === "campaign") c.built = { ...c.built, campaignId: objectId }
      if (what === "ad_set") c.built = { ...c.built, adSetId: objectId }
      if (what === "lead_form") c.built = { ...c.built, formId: objectId }
      await saveCampaign(userId, c)
      await logChange(userId, { campaignRowId: c.id, objectId, what: `created ${what.replace("_", " ")} (paused)`, why: "Built from the plan you approved. Nothing runs until you turn it on.", by: "owner" })
    })
    c.built = built
    c.status = "paused"
    await saveCampaign(userId, c)
    return { ok: true, said: `It’s built and paused on Meta. Nothing is spending yet. Turn it on when you’re ready.${trimNote ? ` ${trimNote}` : ""}${aud.note ? ` ${aud.note}` : ""}`, campaign: c }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Meta said no"
    console.error("[metaads] build", msg)
    // Meta names the minimum in its own words ("must be more than CA$1.45"): pass that one number on.
    const min = err instanceof ProviderError && err.kind === "budget" ? err.raw.match(/more than ([^\s]*\d[\d.,]*)/i)?.[1] : null
    const said = min ? `${msg} Meta’s minimum here is more than ${min} a day.` : msg
    // Nothing reached people yet (no ads made): remove the empty paused shell on Meta and keep the
    // plan waiting, so the owner can fix the budget or billing and tap build again.
    if (!c.built?.ads?.length) {
      if (c.built?.campaignId) await graph(c.built.campaignId, token, { method: "DELETE" }).catch(() => null)
      c.status = "proposed"
      c.built = undefined
      c.approvedAt = null
      c.error = said
      await saveCampaign(userId, c)
      return { ok: false, error: `Meta didn’t accept it: ${said}` }
    }
    // A half-built campaign (some ads made) stays paused on Meta; keep what was made so it can be paused/cleaned up.
    c.status = "paused"
    c.error = said
    await saveCampaign(userId, c)
    return { ok: false, error: `Meta didn’t accept it: ${said}` }
  }
}

/** Only ever from the owner's own tap. */
export async function setLive(userId: string, id: string, on: boolean): Promise<OpResult> {
  const [c, access] = await Promise.all([getCampaign(userId, id), getAccess(userId)])
  if (!c?.built?.campaignId || !c.built.adSetId) return { ok: false, error: "That campaign isn’t on Meta yet." }
  if (!access) return { ok: false, error: "Reconnect Facebook & Instagram first." }
  if (on && c.error) return { ok: false, error: "This one didn’t finish building. Ask me for a new plan instead." }
  if (on) {
    const cap = await metaMonthlyCap(userId)
    const others = liveCampaigns(await listCampaigns(userId, 50)).filter((x) => x.id !== c.id && x.status === "active").reduce((t, x) => t + x.plan.dailyBudget, 0)
    if (cap !== null && others + c.plan.dailyBudget > dailyFromMonthly(cap) + 0.001) return { ok: false, error: "Turning this on would go over your monthly budget. Pause another campaign or raise your budget first." }
  }
  // ADS-OS: the first turn-on is checked against the paid ads rulebook. A blocker stops it and says why; warnings ride along.
  const gate = on && !c.enabledAt ? await gateFirstLaunch(userId, (o) => metaInput(c, o)) : null
  if (gate?.block) return { ok: false, error: gate.block }
  const token = decToken(access)
  const status = on ? "ACTIVE" : "PAUSED"
  // Turn on: ads, then ad set, then campaign. Pause: the campaign stops everything under it.
  try {
    // The ads under the ad set come from Meta itself, so a missing stored ad id can't block turning on.
    let adIds = (c.built.ads ?? []).map((a) => a.adId).filter((x): x is string => !!x)
    if (on) {
      const listed = await graph<{ data?: { id: string }[] }>(`${c.built.adSetId}/ads`, token, { params: { fields: "id", limit: "50" } }).catch(() => null)
      if (listed?.data?.length) adIds = listed.data.map((a) => a.id)
      else if ((c.built.ads ?? []).some((a) => !a.adId)) console.error("[metaads] setLive: stored ad without an id", c.id)
      if (!adIds.length) return { ok: false, error: "Meta has no ads in this campaign, so there’s nothing to turn on. Ask me to build it again." }
    }
    const ids = (on ? [...adIds, c.built.adSetId, c.built.campaignId] : [c.built.campaignId]).filter((x): x is string => !!x)
    for (const oid of ids) {
      await setStatus(token, oid, status)
      tallyUsage(userId, "ads_op")
    }
  } catch (err) {
    return { ok: false, error: `Meta didn’t accept that: ${err instanceof Error ? err.message : "error"}` }
  }
  c.status = on ? "active" : "paused"
  if (on) c.enabledAt = new Date().toISOString()
  await saveCampaign(userId, c)
  await logChange(userId, { campaignRowId: c.id, objectId: c.built.campaignId, what: on ? `turned on “${c.name}”` : `paused “${c.name}”`, why: on ? "You tapped Turn it on." : "You tapped Pause.", by: "owner", before: on ? "paused" : "active", after: on ? "active" : "paused" })
  return { ok: true, said: on ? `It’s live. Meta reviews new ads first, usually within a day, then they start showing near you at up to ${c.plan.dailyBudget} ${c.currency} a day.${gateNote(gate) ? ` ${gateNote(gate)}` : ""}` : "Paused. It stops spending right away.", campaign: c }
}

/** Owner switch on a proposed leads plan: Meta's instant form, or their website (needs the pixel). */
export async function setLeadsOn(userId: string, id: string, on: "form" | "website"): Promise<OpResult> {
  const [c, access] = await Promise.all([getCampaign(userId, id), getAccess(userId)])
  if (!c || c.status !== "proposed") return { ok: false, error: "That plan isn’t waiting any more." }
  if (c.plan.goal !== "OUTCOME_LEADS") return { ok: false, error: "This plan sends people to your website already." }
  if (on === "website" && !access?.picks.pixelId) return { ok: false, error: "Pick your Meta Pixel first: it counts the leads on your website." }
  c.plan.leadsOn = on
  await saveCampaign(userId, c)
  return { ok: true, said: on === "website" ? "Done. The ads send people to your website, and your pixel counts each lead." : "Done. People fill in a short form on Facebook or Instagram.", campaign: c }
}

export async function dismissPlan(userId: string, id: string): Promise<OpResult> {
  const c = await getCampaign(userId, id)
  if (!c || c.status !== "proposed") return { ok: false, error: "That plan isn’t waiting any more." }
  c.status = "dismissed"
  await saveCampaign(userId, c)
  return { ok: true, said: "Dropped it. Ask me any time for a new one." }
}
