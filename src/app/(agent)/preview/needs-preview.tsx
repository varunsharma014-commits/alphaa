"use client"

import { NeedConnection } from "@/components/workspace/NeedConnection"
import { PageHeader, SectionHeader } from "@/components/workspace/ui"
import { AdsConnect } from "@/components/workspace/AdsConnect"
import { HeldNote } from "@/app/approve/ApproveButton"
import { needFor, type ConnState, type ItemKind } from "@/lib/needs-rules"

// Moment-of-need asks (lib/needs-rules.ts), every kind, from the real rules with a sample state. `&empty=1` = a member who can't connect.
export function NeedsPreview({ member }: { member: boolean }) {
  const st: ConnState = { tier: "growth", canConnect: !member, social: false, socialOpen: ["meta", "linkedin"], google: false, site: false, email: false, tracking: false, search: false, analytics: false, analyticsOpen: true }
  const kinds: ItemKind[] = ["social", "gbp", "site", "email", "review", "leads", "searches", "calls"]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <PageHeader title="Asks at the moment of need" sub="Sample state: nothing connected. Each one shows next to the work it unlocks." />
      <SectionHeader first title="Right after approving" />
      <NeedConnection need={needFor("social", st)!} approved copyText="Sample post text" />
      <NeedConnection need={needFor("site", st)!} approved count={3} items={["Sample page one", "Sample page two", "Sample page three"]} copyText="Sample page" onHandoff={() => undefined} />
      <SectionHeader title="Beside the work, before approving" />
      {kinds.map((k) => { const n = needFor(k, st); return n ? <NeedConnection key={k} need={n} compact copyText="Sample text" download={{ name: "sample.html", text: "<p>Sample</p>" }} onHandoff={() => undefined} /> : null })}
      <SectionHeader title="Waiting on a platform’s approval" />
      <NeedConnection need={needFor("social", { ...st, socialOpen: [] })!} approved copyText="Sample post text" />
      <SectionHeader title="Approved from the weekly email link (the /approve page)" />
      <div style={{ maxWidth: 512, background: "#fff", color: "#000", padding: 16, borderRadius: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <HeldNote need={needFor("gbp", st)} />
        <HeldNote need={needFor("review", st)} />
        <HeldNote need={needFor("site", st)} />
      </div>
      <SectionHeader title="Ads: where should I run them?" />
      <AdsConnect preview={{}} allowed={1} />
      <AdsConnect preview={{ google: { available: true, managerId: "664-083-6362", oauth: false, step: "start", kind: null, customerId: null, customerName: null, requestedAt: null, needs: null } }} choice="google" allowed={1} />
    </div>
  )
}
