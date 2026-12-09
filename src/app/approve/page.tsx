import type { Metadata } from "next"
import Link from "next/link"
import { readApproveToken } from "@/lib/approve-token"
import { LINK_WAIT, linkPreview } from "@/lib/approve-links"
import { ApproveButton, HeldNote } from "./ApproveButton"
import { db } from "@/lib/db"
import { can, goLiveMode, isMemberRole, type Role } from "@/lib/team/permissions"
import { getAgentSettings } from "@/lib/agent/settings"
import { connState } from "@/lib/needs"
import { WAIT_ITEM, isWaiting, needFor, type Need, type WaitKind } from "@/lib/needs-rules"


/** Already approved through this link (or in the app) and still waiting for its connection: the Need to show, else null. */
async function heldNeed(brandId: string, kind: WaitKind, id: string, canConnect: boolean): Promise<Need | null> {
  const s = await getAgentSettings(brandId)
  if (!isWaiting(s.waiting, kind, id)) return null
  const brand = await db.user.findUnique({ where: { id: brandId } })
  return brand ? needFor(WAIT_ITEM[kind], await connState(brand, { settings: s, canConnect })) : null
}

// Where "Approve & publish" in the weekly briefing email lands. The link names
// one item; the owner sees exactly what goes live and taps once more to publish
// (a page, not a GET action, so mail scanners that open links publish nothing).

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Approve", robots: { index: false, follow: false } }

export default async function ApprovePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams
  const claim = readApproveToken(t)
  const item = claim ? await linkPreview(claim.u, claim.k, claim.i).catch(() => null) : null
  // A team member's link (lib/approve-token.ts `m`): their CURRENT role decides the button; the
  // POST checks it again. An owner's link keeps "Approve & publish".
  let role: Role | null = claim ? "owner" : null
  if (claim?.m) {
    const m = await db.teamMember.findFirst({ where: { id: claim.m, brandId: claim.u, status: "active" }, select: { role: true } }).catch(() => null)
    role = m && isMemberRole(m.role) ? m.role : null
  }
  const mode = goLiveMode(role)
  // Approved earlier with its connection missing: say so instead of asking again (lib/needs.ts).
  const held = claim && claim.k !== "plan" && item && !item.done && mode === "publish" ? await heldNeed(claim.u, LINK_WAIT[claim.k], claim.i, role ? can(role, "connect") : false).catch(() => null) : null
  // The week's plan publishes several things: only someone who may publish gets that button.
  const planDenied = claim?.k === "plan" && mode !== "publish"

  return (
    <main className="min-h-screen flex items-start justify-center px-4 py-12 bg-white text-black">
      <div className="w-full max-w-lg">
        {!claim || !item || mode === "none" || mode === "submit" || planDenied ? (
          <>
            <h1 className="text-2xl font-semibold mb-3">This link has expired.</h1>
            <p className="text-neutral-600">Nothing was published. It’s still waiting for your OK at the top of your Briefing.</p>
            <p className="mt-5"><Link href="/dashboard" className="inline-block rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-medium text-white">Open my Briefing</Link></p>
          </>
        ) : (
          <>
            <p className="text-sm text-neutral-500 mb-2">Waiting for your OK</p>
            <h1 className="text-xl font-semibold mb-4">{item.title}</h1>
            <div className="whitespace-pre-wrap border border-neutral-200 rounded-2xl p-4 text-[15px] leading-relaxed mb-5 max-h-[50vh] overflow-auto">{item.text}</div>
            {item.done ? (
              <p className="font-medium">{item.doneText ?? "Already published. Nothing else to do."}</p>
            ) : held ? (
              <HeldNote need={held} />
            ) : (
              <ApproveButton token={t} kind={claim.k} id={claim.i} {...(mode === "approve" ? { label: "Approve (a teammate publishes it)", busyLabel: "Approving…" } : item.label ? { label: item.label, busyLabel: item.busyLabel ?? "Approving…" } : {})} />
            )}
          </>
        )}
        <p className="mt-8 text-sm">
          <Link href="/dashboard" className="text-neutral-500 underline">Edit it in Agent Winnie</Link>
        </p>
      </div>
    </main>
  )
}
