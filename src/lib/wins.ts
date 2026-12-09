// Win detection + notification — after each visibility scan, compare the new
// audit against the PREVIOUS audit and record real, measured wins in the
// activity ledger (MockActivity type="win"). Reuses existing models only.
//
// Strictly honest: a win fires only when there is a prior audit to compare
// against AND the delta actually happened —
//   (a) an engine result is appeared=true now and was false/absent before, or
//   (b) visibilityScore rose by >= 5 points.
//
// Everything here is best-effort: a failure must NEVER break the scan that
// triggered it, so processWinsForAudit swallows all errors.

import { db } from "@/lib/db"
import { Prisma } from "@prisma/client"
import { logActivity } from "@/lib/activity"
import { sendWinEmail } from "@/lib/email"

const ENGINE_LABELS: Record<string, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  perplexity: "Perplexity",
}

const SCORE_JUMP_THRESHOLD = 5
// Max 1 win email per user per 7 days (tracked via MockActivity type="win_email").
const WIN_EMAIL_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

export interface DetectedWin {
  /** MockActivity row id — also the public share page id (/w/[id]). */
  id: string
  kind: "engine_appeared" | "score_jump"
  title: string
  description: string
  engine?: string
  oldScore?: number
  newScore?: number
}

interface WinUser {
  id: string
  email: string
  fullName: string | null
  businessName: string | null
  businessType: string | null
  city: string | null
}

type WinCandidate = Omit<DetectedWin, "id">

/**
 * Entry point called from the visibility scan flow right after an Audit is
 * persisted. Detects wins vs the previous audit, records them in the activity
 * ledger, and (capped) emails the user about the best one. Never throws.
 */
export async function processWinsForAudit(user: WinUser, auditId: string): Promise<DetectedWin[]> {
  try {
    const wins = await detectAndRecordWins(user, auditId)
    if (wins.length > 0) {
      await maybeSendWinEmail(user, wins, auditId)
    }
    return wins
  } catch (err) {
    console.error(`[wins] processing failed for user ${user.id}:`, err)
    return []
  }
}

// ── Detection ─────────────────────────────────────────────────────────────────

async function detectAndRecordWins(user: WinUser, auditId: string): Promise<DetectedWin[]> {
  const audit = await db.audit.findUnique({
    where: { id: auditId },
    include: { aiEngineResults: true },
  })
  if (!audit || audit.userId !== user.id) return []

  // The audit immediately before this one. No prior audit → no baseline →
  // no wins. We never fabricate a "newly appeared" claim without a comparison.
  const prevAudit = await db.audit.findFirst({
    where: {
      userId: user.id,
      id: { not: audit.id },
      createdAt: { lte: audit.createdAt },
    },
    orderBy: { createdAt: "desc" },
    include: { aiEngineResults: true },
  })
  if (!prevAudit) return []

  const businessName = user.businessName ?? "your business"
  const candidates: WinCandidate[] = []

  // (a) Engine newly appeared: appeared=true now, was false or absent before.
  for (const result of audit.aiEngineResults) {
    if (!result.appeared) continue
    const prevResult = prevAudit.aiEngineResults.find((p) => p.engine === result.engine)
    if (prevResult?.appeared) continue // already appearing last time — not new
    const label = ENGINE_LABELS[result.engine] ?? result.engine
    candidates.push({
      kind: "engine_appeared",
      engine: result.engine,
      title: `🎉 ${label} now names ${businessName}`,
      description: prevResult
        ? `My latest AI check found ${businessName} in ${label}'s answers. It wasn't there the time before.`
        : `My latest AI check found ${businessName} in ${label}'s answers. It wasn't there before.`,
    })
  }

  // (b) Visibility score rose by >= 5 points between the two audits.
  const scoreDelta = audit.visibilityScore - prevAudit.visibilityScore
  if (scoreDelta >= SCORE_JUMP_THRESHOLD) {
    candidates.push({
      kind: "score_jump",
      oldScore: prevAudit.visibilityScore,
      newScore: audit.visibilityScore,
      title: `Your visibility score jumped ${prevAudit.visibilityScore} → ${audit.visibilityScore}`,
      description: `Measured across my last two AI checks, up ${scoreDelta} points.`,
    })
  }

  const wins: DetectedWin[] = []
  for (const candidate of candidates) {
    const win = await recordWin(user.id, audit.id, candidate)
    if (win) wins.push(win)
  }
  return wins
}

// Creates the ledger row directly (not via logActivity) so we get the row id
// back — that id IS the public share URL id (/w/[id]) — then stamps it into
// the row's own metadata as winId.
async function recordWin(
  userId: string,
  auditId: string,
  candidate: WinCandidate,
): Promise<DetectedWin | null> {
  const metadata: Record<string, unknown> = {
    kind: candidate.kind,
    auditId,
  }
  if (candidate.engine !== undefined) metadata.engine = candidate.engine
  if (candidate.oldScore !== undefined) metadata.oldScore = candidate.oldScore
  if (candidate.newScore !== undefined) metadata.newScore = candidate.newScore

  try {
    const row = await db.mockActivity.create({
      data: {
        userId,
        type: "win",
        title: candidate.title,
        description: candidate.description,
        metadata: metadata as Prisma.InputJsonValue,
      },
    })
    try {
      await db.mockActivity.update({
        where: { id: row.id },
        data: { metadata: { ...metadata, winId: row.id } as Prisma.InputJsonValue },
      })
    } catch {
      // Stamping winId into metadata is best-effort — the row id itself is canonical.
    }
    return { ...candidate, id: row.id }
  } catch (err) {
    console.error(`[wins] failed to record win for user ${userId}:`, err)
    return null
  }
}

// ── Email ─────────────────────────────────────────────────────────────────────

async function maybeSendWinEmail(user: WinUser, wins: DetectedWin[], auditId: string): Promise<void> {
  try {
    // Cap: max 1 win email per user per 7 days.
    const since = new Date(Date.now() - WIN_EMAIL_COOLDOWN_MS)
    const recent = await db.mockActivity.findFirst({
      where: { userId: user.id, type: "win_email", createdAt: { gte: since } },
      select: { id: true },
    })
    if (recent) return

    // Prefer an engine win (the most shareable story), else the score jump.
    const win = wins.find((w) => w.kind === "engine_appeared") ?? wins[0]
    if (!win) return
    const scoreWin = wins.find((w) => w.kind === "score_jump")

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://agentwinnie.ai"
    const winUrl = `${appUrl}/w/${win.id}`
    const headline = win.title.replace(/^🎉\s*/u, "")
    const engine = win.kind === "engine_appeared" ? ENGINE_LABELS[win.engine ?? ""] ?? null : null

    // "Measured on" is the scan's date, not the send date.
    const audit = await db.audit.findUnique({ where: { id: auditId }, select: { createdAt: true } })
    const measuredOn = (audit?.createdAt ?? new Date()).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })

    await sendWinEmail(user.email, {
      firstName: user.fullName?.trim().split(/\s+/)[0] || null,
      businessName: user.businessName,
      engine,
      city: user.city,
      scoreRise:
        scoreWin && typeof scoreWin.oldScore === "number" && typeof scoreWin.newScore === "number"
          ? { from: scoreWin.oldScore, to: scoreWin.newScore }
          : null,
      measuredOn,
      winUrl,
    }, { userId: user.id })

    // Ledger marker that enforces the 7-day cap (and reads honestly in the feed).
    await logActivity(
      user.id,
      "win_email",
      "Emailed you a win alert",
      `"${headline}". I send at most one of these a week.`,
      { winId: win.id },
    )
  } catch (err) {
    console.error(`[wins] win email failed for user ${user.id}:`, err)
  }
}

// ── Milestones (2026-11-30, retention audit #12) ──────────────────────────────
// Beyond "an AI newly names you": first lead tracked, named by all 4, rating up, 10/50/100 review
// replies, 10/25/50 posts live, a post at 3x its usual reach, a competitor dropped from an answer,
// the first page 1 ranking, and 1/3/6/12 months together. The RULES are pure
// (lib/proof/rules.ts milestonesDue, tested in scripts/test-proof.ts); this reads the real state
// and records each one once as a `win` row, so the Briefing card, the next briefing email line and
// the public share card (/w/[id] + its OG image) all work from the same row. The share card shows
// the title only: the business's own data, never a competitor's name (that stays in `description`).

/** Milestones an account already had before this existed are noted here, never celebrated late. */
const MILESTONE_SEEN = "milestone_seen"
const DAY_MS = 86_400_000

export type MilestoneCard = { id: string; kind: string; title: string; text: string; at: string; shareUrl: string }

async function milestoneState(userId: string): Promise<import("@/lib/proof/rules").MilestoneState | null> {
  const [{ ensureBaseline }, m, { rivalDropped, median, ENGINES }, { listPosts }] = await Promise.all([import("@/lib/proof/baseline"), import("@/lib/proof/measure"), import("@/lib/proof/rules"), import("@/lib/social/store")])
  const user = await db.user.findUnique({ where: { id: userId }, select: { businessName: true } })
  const base = await ensureBaseline(userId)
  if (!user || !base) return null
  const now = new Date()
  const [leads, replies, posts, ratingNow, scans, best, social] = await Promise.all([
    m.leadsEver(userId),
    m.repliesBetween(userId, null, now),
    m.postsBetween(userId, null, now),
    m.ratingPart(userId, now),
    db.mockActivity.findMany({ where: { userId, type: "question_scan", createdAt: { gte: new Date(now.getTime() - 21 * DAY_MS) } }, orderBy: { createdAt: "desc" }, take: 2, select: { metadata: true, createdAt: true } }),
    m.bestPageOne(userId),
    listPosts(userId, 60).catch(() => []),
  ])

  // Named by: the newest weekly question scan, per AI (an AI that did not answer is not "named").
  const tally = scans[0] ? m.tallyScan(scans[0].metadata) : null
  const namedBy = tally ? ENGINES.filter((e) => (tally.engines[e]?.named ?? 0) > 0) : []

  const baseRating = base.parts.rating?.v
  const rating = baseRating?.avg != null && ratingNow?.v.avg != null && ratingNow.v.count >= baseRating.count
    ? { base: Number(baseRating.avg.toFixed(1)), now: Number(ratingNow.v.avg.toFixed(1)), count: ratingNow.v.count }
    : null

  // Reach: the best single-platform reach per published post (never summed across platforms).
  const reached = social
    .filter((p) => p.publishedAt)
    .map((p) => ({ id: p.id, at: Date.parse(p.publishedAt!), reach: Math.max(0, ...(p.results ?? []).map((r) => (r.ok ? r.stats?.reach ?? 0 : 0))) }))
    .filter((p) => p.reach > 0)
  const recent = reached.filter((p) => now.getTime() - p.at < 21 * DAY_MS).sort((a, b) => b.reach - a.reach)[0]
  const others = recent ? reached.filter((p) => p.id !== recent.id).map((p) => p.reach) : []
  const reach = recent ? { postId: recent.id, reach: recent.reach, usual: Math.round(median(others)), others: others.length } : null

  let rival: import("@/lib/proof/rules").MilestoneState["rival"] = null
  if (scans.length === 2) {
    type S = Parameters<typeof rivalDropped>[0]
    const gone = rivalDropped(scans[1].metadata as unknown as S, scans[0].metadata as unknown as S)
    if (gone) rival = { ...gone, scanAt: scans[0].createdAt.toISOString() }
  }

  return {
    business: user.businessName?.trim() || "your business",
    startedAt: base.startedAt,
    now: now.getTime(),
    leads,
    namedBy,
    replies,
    posts: posts.total,
    rating,
    reach,
    rival,
    pageOne: best ? { ...best, hadAtStart: base.parts.gsc ? base.parts.gsc.v.page1 > 0 : null } : null,
  }
}

/**
 * Detect and record new milestones for one brand. Never throws. The first pass for an account
 * that is already more than two weeks old only NOTES what it has reached (no late celebration).
 */
export async function processMilestones(userId: string): Promise<MilestoneCard[]> {
  try {
    const { milestonesDue } = await import("@/lib/proof/rules")
    const state = await milestoneState(userId)
    if (!state) return []
    const rows = await db.mockActivity.findMany({ where: { userId, type: { in: ["win", MILESTONE_SEEN] } }, select: { type: true, metadata: true, createdAt: true }, take: 500 })
    const had = rows.map((r) => ({ key: (r.metadata as { key?: string } | null)?.key ?? "", at: r.createdAt.getTime() })).filter((h) => h.key)
    const firstPass = !rows.some((r) => r.type === MILESTONE_SEEN || (r.metadata as { milestone?: boolean } | null)?.milestone)
    const old = state.now - Date.parse(state.startedAt) > 14 * DAY_MS
    const due = milestonesDue(state, had)
    let fresh = due
    if (firstPass) {
      // An account already older than two weeks: what it reached before today is noted, not
      // celebrated late. Anniversaries are date-gated by the rule itself, so they still count.
      const late = old ? due.filter((d) => d.kind !== "months") : []
      if (old) fresh = due.filter((d) => d.kind === "months")
      // Always leave the marker (young accounts too), so only THIS pass is ever "first".
      await db.mockActivity.createMany({ data: [{ key: "seeded", kind: "seed", title: "Milestones tracked from here" }, ...late].map((d) => ({ userId, type: MILESTONE_SEEN, title: d.title, metadata: { key: d.key, kind: d.kind } })) })
    }
    const out: MilestoneCard[] = []
    for (const d of fresh) {
      const row = await db.mockActivity.create({ data: { userId, type: "win", title: d.title, description: d.description, metadata: { kind: d.kind, key: d.key, milestone: true } as Prisma.InputJsonValue } })
      await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { kind: d.kind, key: d.key, milestone: true, winId: row.id } as Prisma.InputJsonValue } }).catch(() => undefined)
      out.push(milestoneCard(row))
    }
    return out
  } catch (err) {
    console.error(`[wins] milestones failed for user ${userId}:`, err)
    return []
  }
}

const shareBase = () => process.env.NEXT_PUBLIC_APP_URL ?? "https://agentwinnie.ai"
function milestoneCard(row: { id: string; title: string; description: string | null; metadata: unknown; createdAt: Date }): MilestoneCard {
  return { id: row.id, kind: (row.metadata as { kind?: string } | null)?.kind ?? "win", title: row.title.replace(/^🎉\s*/u, ""), text: (row.description ?? "").replace(/\s+[—–]\s+/g, ", "), at: row.createdAt.toISOString(), shareUrl: `${shareBase()}/w/${row.id}` }
}

/** Milestones (and first AI mentions) from the last `days` days: the Briefing card and the email line. */
export async function recentMilestones(userId: string, days = 14, take = 3): Promise<MilestoneCard[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "win", createdAt: { gte: new Date(Date.now() - days * DAY_MS) } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, title: true, description: true, metadata: true, createdAt: true } })
  return rows.filter((r) => { const m = r.metadata as { kind?: string; milestone?: boolean } | null; return !!m?.milestone || m?.kind === "engine_appeared" }).slice(0, take).map(milestoneCard)
}
