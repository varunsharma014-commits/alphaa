"use client"

import { friendlyError } from "@/lib/errors"
import { useCallback, useState } from "react"
import type { AdsData, FirstAd } from "@/lib/workspace/ads"
import { askAlphaa, toast } from "@/lib/workspace/events"
import { Button, EmptyState, Glyph, ListRow, List, PageHeader, Pill, PlanGate, SectionHeader, Segmented, Spinner, StatRow, StatTile, Timeline, PlatformIcons, ChannelMark, useInspector, type Channel } from "./ui"
import { RoasCampaigns, RoasKpis, RoasLeads } from "./RoasPanel"
import { AdRulesPanel, PromotePanel, ReportPanel } from "./AdsExtras"
import { LinkedInAds } from "./LinkedInAds"
import { AudiencesPanel } from "./AudiencesPanel"
import { AdPreview } from "./AdPreview"
import { CreativeWhy } from "./CreativeWhy"
import { LimitCard } from "./LimitCard"
import { AdsTabs, type AdsTab } from "./AdsTabs"
import { AdsConnect } from "./AdsConnect"
import "./p3.css"

// Ads: show the ads before asking for money. Tabs (5 at most): Ads (first ads from the plan, then
// what's built and running) next to the one monthly limit; Results (account numbers only);
// Automations (the owner's rules, what I changed with Undo, the guardrails I keep); Share (a
// read-only report link); Your plan (/dashboard/ads/plan). Promote a post sits under Ads.

const LEGACY: Record<string, AdsTab> = { f: "ads", a: "ads", r: "results", t: "auto", x: "auto", p: "promote", s: "share" }
const KEYS: AdsTab[] = ["ads", "results", "auto", "share", "promote", "linkedin"]

// What I always keep to, in plain words (the code enforces each one).
const GUARDRAILS = [
  { icon: "check", t: "Never above your monthly limit.", d: "I work daily budgets out from it and round down." },
  { icon: "clock", t: "New campaigns start paused.", d: "Nothing spends until you or Autopilot say go." },
  { icon: "x", t: "I pause ads that spend without results.", d: "After about 2 days of budget with nothing back. Never every ad in a campaign." },
  { icon: "spark", t: "Money moves toward what works.", d: "20% at a time, to the campaign that gets results for less. Once real sales are tracked, I follow the sales." },
  { icon: "link", t: "Every line passes my claims check.", d: "No guarantees, no “best”, numbers only from your own facts." },
] as const

const channelsFor = (p: FirstAd["platform"] | string): Channel[] => (p === "Google search" || /google/i.test(p) ? ["google"] : p === "LinkedIn" ? ["linkedin"] : ["facebook", "instagram"])

export function AdsView({ data, initialTab, note, connect = null, connectPreview }: { data: AdsData | null; initialTab?: string | null; note?: string | null; connect?: string | null; connectPreview?: Parameters<typeof AdsConnect>[0]["preview"] }) {
  const { node, open } = useInspector()
  const start = (initialTab && (LEGACY[initialTab] ?? (KEYS.includes(initialTab as AdsTab) ? (initialTab as AdsTab) : null))) || (data?.live && !connect ? "results" : "ads")
  const [tab, setTabState] = useState<AdsTab>(start)
  const [undone, setUndone] = useState<Record<number, boolean>>({})
  const [undoing, setUndoing] = useState<number | null>(null)
  const [win, setWin] = useState<"7" | "30">("30")
  // "Try another headline" on a first ad (lib/creative): the swapped headline, picture and review.
  const [adOver, setAdOver] = useState<Record<number, Partial<FirstAd>>>({})
  const [adBusy, setAdBusy] = useState<string | null>(null)
  async function swapAd(i: number, a: FirstAd, option: number) {
    if (a.swap === undefined) return
    setAdBusy(`${i}:swap:${option}`)
    const res = await fetch("/api/workspace/creative", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "ad_swap", which: a.swap, option }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string; headline?: string; image?: string | null; view?: FirstAd["creative"] } | null
    setAdBusy(null)
    if (!res?.ok || !d) return toast(friendlyError(d?.error, "That didn’t work. Try again."))
    setAdOver((o) => ({ ...o, [i]: { ...o[i], ...(a.swap === "google" && d.headline ? { headline: d.headline } : {}), ...(d.image ? { image: d.image } : {}), creative: d.view ?? null } }))
    toast(a.swap === "google" ? "New first headline is in." : "New headline is in. I redrew the picture to match.")
  }
  const setTab = useCallback((k: AdsTab) => {
    setTabState(k)
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete("note")
      if (k === "ads") url.searchParams.delete("tab")
      else url.searchParams.set("tab", k)
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
    } catch { /* URL sync is a convenience */ }
  }, [])

  const pill = <Pill tone="info">Growth · early access</Pill>
  if (!data) {
    return (
      <>
        <PageHeader title="Ads" sub="I build, run and tune your Facebook, Instagram and Google ads. You set the monthly limit, and I stay inside it." pill={pill} />
        <PlanGate plan="Growth" title="Run your ads with Growth" text="Growth is in early access while Google and Meta approve my ads access. Once it opens, I build your ads from what your competitors run, stay inside your limit, and pause what stops working." />
      </>
    )
  }

  async function undo(i: number, body: Record<string, string>) {
    setUndoing(i)
    // A change one of the owner's rules made has its own undo (lib/ad-rules); the rest is Google's.
    const res = body.op === "rule_undo"
      ? await fetch("/api/workspace/ad-rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "undo", key: body.key }) }).catch(() => null)
      : await fetch("/api/agent/ads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setUndoing(null)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t undo. Nothing changed."))
    setUndone((u) => ({ ...u, [i]: true }))
    toast("Undone. It’s back the way it was.")
  }

  const w = Number(win) as 7 | 30
  const checked = data.firstAds.filter((a) => !a.inPlanOnly).length

  const firstAds = (
    <>
      <SectionHeader first title="Your first ads" sub="Read them over. Once your limit is saved, they launch on your OK." end={checked > 0 ? <Pill tone="ok" dot>{checked === 1 ? "Checked against your facts" : `All ${checked} checked against your facts`}</Pill> : undefined} />
      {data.planState === "running" && !data.firstAds.length ? (
        <EmptyState icon={<Spinner size={20} />} title="I’m writing your first ads" text="I’m reading your competitors’ live ads, then writing yours. Give me a few minutes and they’ll be right here." />
      ) : data.firstAds.length ? (
        <div className="x3-adlist">
          {data.firstAds.map((a0, i) => { const a = { ...a0, ...adOver[i] }; return (
            <article key={i} className="ax-card x3-adcard">
              <div className="x3-adcard__h">
                <span className="x3-adcard__p"><PlatformIcons channels={channelsFor(a.platform)} size={16} />{a.platform}</span>
                {a.inPlanOnly && <Pill tone="idle">I write these, you run them</Pill>}
              </div>
              <AdPreview frame={a.platform === "Google search" ? "google" : a.platform === "LinkedIn" ? "linkedin" : "meta"} page={data.brand.page} site={data.brand.site} headline={a.headline} primary={a.primary} image={a.image} />
              {a.audience && <div className="x3-adcard__aud"><Glyph name="globe" size={14} />{a.audience}</div>}
              {a.creative && (
                <CreativeWhy
                  view={a.creative}
                  compact
                  busy={adBusy?.startsWith(`${i}:`) ? adBusy.slice(String(i).length + 1) : adBusy ? "other" : null}
                  onSwap={a.swap !== undefined ? (k) => void swapAd(i, a, k) : undefined}
                />
              )}
            </article>
          ) })}
        </div>
      ) : (
        <EmptyState
          title="Ready for your first ads"
          text="Tap below and I’ll study what your competitors run, then write yours. You see every ad before anything spends."
          bullets={["2 Facebook & Instagram ads, pictures included", "1 Google search ad", "Every line checked against your facts"]}
          actions={<Button variant="primary" onClick={() => askAlphaa({ chip: { label: "Write my first ads", action: { type: "agent-op", endpoint: "adplan", body: { op: "make" } } } })}>Write my first ads</Button>}
        />
      )}
    </>
  )

  const campaigns = data.campaigns.length > 0 && (
    <>
      <SectionHeader first={data.live} title={data.live ? "Your campaigns" : "Built and waiting for your OK"} sub={data.live ? "What’s running and what’s paused, straight from your ad accounts." : "Everything starts paused. Nothing spends until you turn it on."} />
      <List card label="Campaigns">
        {data.campaigns.map((a) => (
          <ListRow
            key={a.id}
            thumb={a.image}
            lead={a.image ? undefined : <span className="xd-row__ic"><ChannelMark channel={channelsFor(a.platform)[0]} size={18} /></span>}
            title={a.name}
            meta={<>{a.platform}{a.daily ? ` · ${a.daily}` : ""}</>}
            end={<Pill tone={a.pc === "g" ? "ok" : a.pc === "a" ? "warn" : a.pc === "b" ? "info" : "idle"}>{a.status}</Pill>}
            wrapEnd
            onClick={() => open({ eb: a.platform, title: a.name, rows: [...(a.image ? [{ k: "Image", v: "", image: a.image }] : []), { k: "Status", v: a.status }, { k: "Ad text", v: a.text, box: true }, ...(a.daily ? [{ k: "Budget", v: a.daily }] : [])], cta: { label: "Ask me about it", topic: "ads" } })}
          />
        ))}
      </List>
    </>
  )

  const results = (() => {
    const has = data.results.length > 0 || !!data.roas
    if (!has) {
      return (
        <>
          <EmptyState
            hero
            icon={<Glyph name="spark" size={26} />}
            title="Your results start with your first ad"
            text="Every number comes straight from your Facebook and Google ad accounts. Real results, never a forecast."
            bullets={["Spend, leads and cost per lead", "Return on ad spend from real sales", "Tired ads flagged early"]}
            actions={<Button variant="primary" onClick={() => setTab("ads")}>See your first ads</Button>}
          />
          <StatRow>
            <StatTile label="Spent" value={null} empty="Starts with your first ad" />
            <StatTile label="Leads" value={null} empty="Starts with your first ad" />
            <StatTile label="Cost per lead" value={null} empty="Starts with your first ad" />
          </StatRow>
        </>
      )
    }
    return (
      <>
        <div className="x3-row">
          {data.fetchFailed ? <p className="ax-note x3-flat">{data.fetchFailed}</p> : <span />}
          <Segmented label="Period" size="sm" value={win} onChange={setWin} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }]} />
        </div>
        {data.tired.length > 0 && (
          <section className="ax-card x3-pad">
            <SectionHeader first title={data.tired.length === 1 ? "1 ad is wearing out" : `${data.tired.length} ads are wearing out`} end={<Pill tone="warn">Flagged, nothing changed</Pill>} />
            {data.tired.map((t, i) => (
              <div key={i} className="x3-tired">
                <div>{t.why}</div>
                {t.headline && <div className="ax-t11">Headline “{t.headline}”. I’d test a fresh opening over the same offer.</div>}
              </div>
            ))}
            <div><Button size="sm" onClick={() => askAlphaa({ topic: "ads", label: "Write fresh openings for my tired ads" })}>Write fresh openings</Button></div>
          </section>
        )}
        {data.roas && <RoasKpis roas={data.roas} win={w} />}
        {data.results.map((r) => {
          const x = r.windows?.find((y) => y.days === w)
          const conv = r.platform === "Google Ads" ? "conversion" : "lead"
          return (
            <section key={r.platform} className="ax-card x3-pad" aria-label={r.platform}>
              <SectionHeader first title={<span className="x3-ttl"><PlatformIcons channels={channelsFor(r.platform)} size={16} />{r.platform}</span>} sub={`Last ${x ? w : r.days} days${r.extra ? ` · ${r.extra}` : ""}`} />
              <StatRow>
                <StatTile soft label="Spent" value={x?.spend ?? r.spend} />
                <StatTile soft label={r.platform === "Google Ads" ? "Conversions" : "Leads"} value={(x ? x.leads : r.leads) ?? null} empty="Waiting on the first" />
                <StatTile soft label={`Cost per ${conv}`} value={(x ? x.perLead : r.perLead) ?? null} empty="Waiting on the first" />
              </StatRow>
              {x ? (
                <details className="x3-fold">
                  <summary>See more numbers</summary>
                  <StatRow min={130}>
                    <StatTile soft label="Times shown" value={x.impressions} />
                    {x.reach != null && <StatTile soft label="People reached" value={x.reach} />}
                    <StatTile soft label={r.platform === "Google Ads" ? "Clicks" : "Link clicks"} value={x.clicks} />
                    <StatTile soft label="Click rate" value={x.ctr} empty="Needs more views" />
                    <StatTile soft label="Cost per click" value={x.cpc} empty="Needs a first click" />
                    <StatTile soft label="Per 1,000 views" value={x.cpm} empty="Needs more views" />
                    <StatTile soft label={`Clicks that became ${conv}s`} value={x.convRate} empty={x.clicks === "0" ? "Needs a first click" : `Waiting on the first ${conv}`} />
                  </StatRow>
                </details>
              ) : <div className="ax-t11">{r.clicks} clicks</div>}
            </section>
          )
        })}
        {data.roas && <RoasCampaigns roas={data.roas} win={w} />}
        {data.roas && <RoasLeads roas={data.roas} />}
        {!data.sevenDays && data.watching.length > 0 && (
          <>
            <SectionHeader title="Competitor ads I’m watching" sub={data.watching.some((c) => c.where !== "google") ? "Their live ads on Google, Facebook, Instagram and LinkedIn, from the public ad libraries." : "Their live Google search ads, from Google’s public ad library."} />
            <div className="ax-g2 x3-flat">
              {data.watching.map((c, i) => (
                <article key={i} className="ax-card x3-pad">
                  <div className="x3-row"><b>{c.page}</b>{c.days != null && <Pill tone={c.working ? "ok" : "idle"}>{c.working ? `${c.days} days · probably working` : `Running ${c.days} days`}</Pill>}</div>
                  {c.text ? <p className="ax-p ax-clamp x3-ink">“{c.text}”</p> : c.angle ? <p className="ax-p x3-ink">{c.where === "linkedin" ? "LinkedIn" : "Facebook and Instagram"}: {c.angle}</p> : <p className="ax-p">A {c.format === "video" ? "video" : c.format === "image" ? "picture" : ""} ad on {c.where === "google" ? "Google" : c.where === "linkedin" ? "LinkedIn" : "Facebook and Instagram"}.</p>}
                  {data.beatIt.length > 0 && <p className="ax-p"><b className="x3-ink">How I’d beat it: </b>{data.beatIt[i % data.beatIt.length]}</p>}
                  <Button size="sm" href={c.url} external>{c.where === "google" ? "See it on Google" : "See it in the Ad Library"}</Button>
                </article>
              ))}
            </div>
          </>
        )}
      </>
    )
  })()

  const groups = (() => {
    const out: { day: string; items: Parameters<typeof Timeline>[0]["groups"][number]["items"] }[] = []
    data.changes.forEach((c, i) => {
      const day = c.when || "Earlier"
      let g = out.find((x) => x.day === day)
      if (!g) { g = { day, items: [] }; out.push(g) }
      g.items.push({
        id: String(i),
        icon: <ChannelMark channel={channelsFor(c.platform)[0]} size={14} />,
        title: undone[i] ? <s>{c.text}</s> : c.text,
        why: `${c.by === "Me" ? "I did this" : "You did this"} on ${c.platform}`,
        end: undone[i] ? <Pill tone="idle">Undone</Pill> : c.undo ? <Button size="sm" variant="undo" loading={undoing === i} onClick={() => void undo(i, c.undo!)} icon={<Glyph name="undo" size={14} />}>Undo</Button> : undefined,
      })
    })
    return out
  })()

  return (
    <>
      <PageHeader title="Ads" sub="I write your ads from your ad plan and run them inside your monthly limit. Results, my changes and a report you can share are one tab away." pill={pill} tabs={<AdsTabs value={tab} onChange={setTab} linkedin={!!data.linkedinOn} />} />

      {tab === "ads" && (
        <div className="x3-adsgrid">
          <div className="x3-col">
            <AdsConnect focus={connect} preview={connectPreview} choice={data.adsChoice ?? null} connected={{ meta: data.metaConnected, google: data.googleConnected }} allowed={data.adAllowed === undefined ? 1 : data.adAllowed} ready={!!connect || data.planState === "ready" || data.firstAds.length > 0 || data.live} />
            {data.live ? campaigns : firstAds}
            {!data.live && campaigns}
            <List card label="More">
              {data.plan && <ListRow lead={<span className="xd-row__ic"><Glyph name="spark" size={16} /></span>} title="See your full ad plan" meta="Every script, opening line and ad these came from, plus the budget split" href="/dashboard/ads/plan" />}
              <ListRow lead={<span className="xd-row__ic"><Glyph name="link" size={16} /></span>} title="Promote a post you already published" meta="Put your best post in front of more people nearby. It starts paused, on your OK." onClick={() => setTab("promote")} />
            </List>
            {data.metaConnected && <AudiencesPanel />}
          </div>
          <LimitCard budget={data.budget} inputs={data.planInputs} />
        </div>
      )}

      {tab === "promote" && (
        <>
          <div className="x3-back"><Button size="sm" variant="undo" onClick={() => setTab("ads")}>Back to Ads</Button></div>
          <SectionHeader first title="Pick a post to promote" sub="I build the promotion paused. It spends only when you turn it on." />
          <PromotePanel note={note} />
        </>
      )}

      {tab === "linkedin" && data.linkedinOn && <LinkedInAds />}

      {tab === "results" && <div className="x3-col x3-top">{results}</div>}

      {tab === "auto" && (
        <div className="x3-col x3-top">
          <AdRulesPanel />
          <section>
            <SectionHeader title="What I changed" sub={data.changes.length ? "Newest first. Undo puts it back the way it was." : undefined} />
            {data.changes.length ? (
              <div className="ax-card x3-pad"><Timeline groups={groups} /></div>
            ) : (
              <EmptyState icon={<Glyph name="clock" size={22} />} title="Every change will show here" text="When I or one of your rules changes an ad, you’ll see what changed, why, and an Undo." />
            )}
          </section>
          <details className="ax-card x3-guard">
            <summary>The rules I always keep</summary>
            <ul>
              {GUARDRAILS.map((g) => (
                <li key={g.t}><span className="x3-guard__ic"><Glyph name={g.icon} size={15} /></span><span><b>{g.t}</b> {g.d}</span></li>
              ))}
            </ul>
          </details>
        </div>
      )}

      {tab === "share" && <div className="x3-top"><ReportPanel /></div>}
      {node}
    </>
  )
}
