"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import type { IdeaRow, ResearchData } from "@/lib/workspace/research"
import type { AttackCard, MoveCard } from "@/lib/workspace/rivals"
import { askAlphaa, ISLAND_EVENT, toast } from "@/lib/workspace/events"
import {
  Button, ChannelBadge, CopyButton, EmptyState, Field, Glyph, List, ListRow, Menu, Modal, PageHeader, Pill, SectionHeader, StaleBadge, Tabs, TextInput,
  When, useConfirm, useInspector, useTabParam, type Channel,
} from "./ui"
import { DraftSheet } from "./DraftSheet"
import { RepurposeButton } from "./RepurposeButton"
import { ReadySheet, type ReadySource } from "./ReadySheet"
import { TopicPlan } from "./TopicPlan"
import { KeywordsPanel } from "./KeywordsPanel"
import { BacklinksPanel } from "./BacklinksPanel"
import { MentionsPanel } from "./MentionsPanel"
import { TrendingPanel } from "./TrendingPanel"
import { CompetitorPaidPanel } from "./CompetitorPaidPanel"
import type { WorkingCard } from "@/lib/workspace/research"
import "./research.css"

// Research & Ideas: 5 tabs, each a deep link (?tab=). Older links (?tab=w|t|k|l|i|g|c) still land
// on the right tab. "My #1 move" sits on Ideas only, so a screen never stacks two hero cards.
type Tab = "ideas" | "plan" | "keywords" | "competitors" | "links"
const TABS: { key: Tab; label: string }[] = [
  { key: "ideas", label: "Ideas" },
  { key: "plan", label: "Topic plan" },
  { key: "keywords", label: "Keywords" },
  { key: "competitors", label: "Competitors" },
  { key: "links", label: "Who links to you" },
]
const LEGACY: Record<string, Tab> = { w: "ideas", i: "ideas", t: "plan", k: "keywords", l: "links", g: "competitors", c: "competitors" }
const ALL_KEYS = [...TABS.map((t) => t.key), ...Object.keys(LEGACY)] as const

const FORMAT_CHANNEL: Record<string, Channel | null> = { blog: "web", google: "google", social: null }

export function ResearchView({ data }: { data: ResearchData }) {
  const { node, open } = useInspector()
  const [raw, setRaw] = useTabParam<(typeof ALL_KEYS)[number]>(ALL_KEYS, "ideas")
  const tab: Tab = LEGACY[raw] ?? (raw as Tab)
  // An old link (?tab=w): show the new key in the address bar.
  useEffect(() => { if (LEGACY[raw]) setRaw(LEGACY[raw]) }, [raw, setRaw])
  const [all, setAll] = useState(false)
  const [sheet, setSheet] = useState<MoveCard | null>(null)
  const [sheetCluster, setSheetCluster] = useState<{ ref: string; pillar: string } | null>(null)
  const [ready, setReady] = useState<{ source: ReadySource; make: boolean } | null>(null)
  const [gone, setGone] = useState<Set<string>>(new Set())
  const [adding, setAdding] = useState<false | "open" | "busy">(false)
  const [addErr, setAddErr] = useState<string | null>(null)
  const [url, setUrl] = useState("")
  const [finding, setFinding] = useState(false)
  const { confirm, node: confirmNode } = useConfirm()
  const router = useRouter()
  // Videos + Google-found Instagram posts sit in "Trending in your niche"; the rest (Instagram via
  // Meta, rivals' posts, long-running ads) stay in "What's working nearby".
  const trendIds = new Set(data.trending.videos.map((w) => w.id))
  const nearby = data.working.filter((w) => !trendIds.has(w.id))
  const working = all ? nearby : nearby.slice(0, 4)
  const comps = data.comps.filter((c) => !gone.has(c.host))
  const moves = data.moves.filter((m) => !gone.has(m.rivalHost))

  // The status island says what I found here, from the real counts.
  useEffect(() => {
    if (!data.island) return
    // After the shell's own effects (a parent's run after its children's), so it's listening.
    const t = window.setTimeout(() => window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: data.island })), 0)
    return () => { window.clearTimeout(t); window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: null })) }
  }, [data.island])

  async function dismiss(c: AttackCard) {
    setGone((g) => new Set(g).add(c.host))
    const res = await fetch("/api/workspace/competitor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "dismiss", host: c.host }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { looking?: boolean } | null
    if (!res?.ok) { setGone((g) => { const n = new Set(g); n.delete(c.host); return n }); return toast("That didn’t save. Try again.") }
    toast(d?.looking ? `Removed ${c.name}. I’m finding you a better match.` : `Removed ${c.name}. I’ve stopped watching them.`)
  }
  async function add() {
    const u = url.trim()
    if (!u) return setAddErr("Type their website, like theirsite.com, and I’ll read it.")
    setAdding("busy")
    setAddErr(null)
    const res = await fetch("/api/competitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: /^https?:\/\//i.test(u) ? u : `https://${u}` }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    if (!res?.ok) { setAdding("open"); return setAddErr(friendlyError(d?.error, "I couldn’t read that site. Check the address and try again.")) }
    setAdding(false)
    setUrl("")
    toast("Added. I’ve read their site and I’m watching them for you.")
    router.refresh()
  }
  async function findAgain() {
    const ok = await confirm({ title: "Look for competitors again?", text: "I’ll search Google for businesses like yours and read their sites. My earlier finds are replaced, and the ones you added stay.", confirmLabel: "Look again" })
    if (!ok) return
    setFinding(true)
    const res = await fetch("/api/competitors/discover", { method: "POST" }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setFinding(false)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t work. Try again in a minute."))
    toast("Done. Here’s who you’re up against.")
    router.refresh()
  }

  const ideas = useMemo(() => {
    const rest = data.ideas.filter((h) => h !== data.topIdea)
    return data.topIdea ? [data.topIdea, ...rest] : rest
  }, [data.ideas, data.topIdea])
  const hookGroups = useMemo(() => {
    const m = new Map<string, IdeaRow[]>()
    for (const h of data.hooks) m.set(h.kind, [...(m.get(h.kind) ?? []), h])
    return [...m.entries()]
  }, [data.hooks])

  const sub = tab === "ideas" ? data.summary
    : tab === "plan" ? "Your main topics and the pages around each one. I write the next page, you approve it, and it goes live on your website."
      : tab === "keywords" ? "The searches your customers type, with Google’s own numbers. Tap Draft it on any of them and I’ll write the page."
        : tab === "competitors" ? (comps.length ? `I’m watching ${comps.length} competitor${comps.length === 1 ? "" : "s"} for you. Here’s where each one wins, and the page or ad I’d answer with.` : "Point me at a competitor and I’ll show where they win and what I’d answer with.")
          : "The sites that link to you, and the ones worth asking next. Every good link builds trust with Google and the four AIs."

  const footnotes = [
    data.working.length > 0 && data.working.length < 3 ? `${data.working.length === 1 ? "One post" : `${data.working.length} posts`} beat the usual numbers in your niche in my last look, so that’s what I’m showing.` : null,
    data.droppedPosts ? `I left out ${data.droppedPosts} that were off topic or below the usual numbers.` : null,
  ].filter(Boolean)

  const card = (w: WorkingCard) => (
    <article key={w.id} className="ax-card hv" style={{ display: "flex", flexDirection: "column" }}>
      <div className={`ax-art${w.thumb ? " img" : ""}`} style={{ height: 170, background: w.thumb ? `#111 url("${w.thumb}") center/cover` : w.art }}>
        <span style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "space-between" }}>
          <span className="ax-pill w">{w.where}{w.duration ? ` · ${w.duration}` : ""}</span>
          {w.format && <span className="ax-pill w">{w.format}</span>}
        </span>
        {!w.thumb && <b className="xr-art-t">{w.hook ? `“${w.hook}”` : w.title}</b>}
      </div>
      <div className="ax-cb">
        {w.thumb && w.hook && <p className="xr-hookline">“{w.hook}”</p>}
        {(w.thumb || w.hook) && w.fromGoogle && <p className="ax-p">{w.title}</p>}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {w.badge && <span className="ax-proof">{w.badge}</span>}
          {w.pace ? <span className="ax-t11">{w.pace}</span> : w.stats.length > 0 && <span className="ax-t11">{w.stats.map((x) => `${x.v} ${x.k.toLowerCase()}`).join(" · ")}</span>}
        </div>
        {w.use && <p className="ax-p"><b className="xr-ink">How I’d make it yours: </b>{w.use}</p>}
        <div className="ax-ft">
          <a className="ax-src" href={w.url} target="_blank" rel="noopener noreferrer">Source ↗</a>
          <span style={{ display: "flex", gap: 8 }}>
            <Button size="sm" onClick={() => setReady({ source: { kind: "niche", card: w }, make: false })}>Why it worked</Button>
            <Button size="sm" variant="primary" onClick={() => setReady({ source: { kind: "niche", card: w }, make: true })}>Make my version</Button>
          </span>
        </div>
      </div>
    </article>
  )

  return (
    <>
      <PageHeader
        title="Research & Ideas"
        sub={sub}
        meta={tab === "competitors" && data.lastChecked ? <StaleBadge at={data.lastChecked} scheduleDays={28} always onRerun={() => void findAgain()} rerunLabel="Look again" busy={finding} /> : tab === "ideas" && data.ideasAt ? <span>Ideas updated <When at={data.ideasAt} mode="ago" fallback="recently" /></span> : null}
        actions={tab === "competitors" ? (
          <>
            <Button href="/dashboard/citations">AI share of voice</Button>
            <Button variant="primary" onClick={() => { setAdding("open"); setAddErr(null) }}>Add a competitor</Button>
          </>
        ) : null}
        tabs={<Tabs<Tab> label="Research sections" value={tab} onChange={setRaw} tabs={TABS} />}
      />

      {tab === "ideas" && (
        <>
          <TrendingPanel data={data.trending} nicheOn={data.nicheOn} renderCard={card} onMake={(t) => setReady({ source: { kind: "trend", trend: t }, make: true })} />

          {data.top && (
            <section className="ax-card ax-move xr-move">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ax-eb xr-blue"><span className="ax-orb" style={{ width: 12, height: 12 }} />My #1 move this week</div>
                {data.top.kind === "move" ? (
                  <>
                    <p className="t">Publish “{data.top.move.title}”</p>
                    <p className="s">{data.top.move.why ? `Because ${data.top.move.why}.` : `${data.top.move.rival} has this page and gets the searches. Yours can take them.`}</p>
                  </>
                ) : (
                  <>
                    <p className="t">Make your version of: {data.top.card.title}</p>
                    <p className="s">{data.top.why}</p>
                  </>
                )}
              </div>
              {(() => { const t = data.top; return t.kind === "move"
                ? <Button variant="primary" onClick={() => { setSheetCluster(t.cluster ?? null); setSheet(t.move) }}>Draft it</Button>
                : <Button variant="primary" onClick={() => askAlphaa({ chip: t.card.makeChip })}>Make my version</Button> })()}
            </section>
          )}

          {nearby.length > 0 && (
            <>
              <SectionHeader title="What’s working nearby" sub="Posts and ads beating the usual numbers in your niche. Tap Make my version and I’ll write yours." />
              <div className="ax-g2 xr-working">{working.map(card)}</div>
              {nearby.length > 4 && <div className="xr-more"><Button onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${nearby.length}`}</Button></div>}
              {footnotes.length > 0 && <p className="ax-note">{footnotes.join(" ")}</p>}
            </>
          )}

          <SectionHeader title="Ideas from your numbers" sub="What your Google searches, visits and AI answers say to make next. Tap Write it and I’ll draft it for your OK." />
          {ideas.length ? (
            <List card label="Ideas from your numbers">
              {ideas.map((h, i) => {
                const ch = h.format ? FORMAT_CHANNEL[h.format] : null
                return (
                  <ListRow
                    key={i}
                    lead={ch ? <ChannelBadge channel={ch} label={false} size={28} /> : <span className="xr-ic"><Glyph name="spark" size={16} /></span>}
                    title={h.hook ? `“${h.hook}”` : h.text}
                    meta={<>{h === data.topIdea && <Pill tone="info">My top pick</Pill>}<span>{h.kind}</span>{h.proof && <span className="ax-proof">{h.proof}</span>}{h.hook ? <span>{h.text}</span> : null}{h.why && <span className="xr-why">{h.why}</span>}</>}
                    end={<Button size="sm" variant={h === data.topIdea ? "primary" : "secondary"} onClick={() => setReady({ source: { kind: "idea", idea: h }, make: true })}>Write it</Button>}
                    wrapEnd
                  />
                )
              })}
            </List>
          ) : (
            <EmptyState icon={<Glyph name="spark" size={22} />} title="Ready to find your first ideas" text="Tap below and I’ll read your Google searches, visits and AI answers against your competitors. You get a short list of what to make next." actions={<Button variant="primary" onClick={() => askAlphaa({ topic: "insights", label: "What’s working?" })}>Find my ideas</Button>} />
          )}

          <SectionHeader title="Hooks for your ads" sub="Opening lines from your ad plan, each one a claim I can back up. Copy any of them." end={data.strategyAt ? <Button size="sm" href="/dashboard/ad-strategy">Open the full plan</Button> : null} />
          {hookGroups.length ? (
            <div className="xr-hooks">
              {hookGroups.map(([kind, list]) => (
                <div key={kind}>
                  <div className="xr-hooks__k">{kind}</div>
                  <div className="xr-hooks__g">
                    {list.map((h, i) => (
                      <figure key={i} className="ax-card xr-quote">
                        <blockquote>“{h.text}”</blockquote>
                        <figcaption><CopyButton text={h.text} /></figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Glyph name="copy" size={22} />} title="Ready to write your ad plan" text="Tap below and I’ll write your opening lines, scripts and budget split from what your competitors run. Your best lines show up here." actions={<Button variant="primary" onClick={() => askAlphaa({ topic: "adplan", label: "My ad plan" })}>Make my ad plan</Button>} />
          )}
        </>
      )}

      {tab === "plan" && (
        <>
          <TopicPlan view={data.clusters} autopilot={data.autopilot} siteConnected={data.siteConnected} webPersonEmail={data.webPersonEmail} siteHost={data.siteHost} />
          {data.published.length > 0 && (
            <>
              <SectionHeader title="Pages I published" sub="Each page can become a social post, a Google post, an email and a video script. Tap Repurpose and the drafts wait for your OK." />
              <List card label="Pages I published">
                {data.published.map((p) => (
                  <ListRow key={p.id} lead={<ChannelBadge channel="web" label={false} size={28} />} title={p.title} meta={<>Published <When at={p.at} mode="ago" fallback="recently" />{p.url ? <> · <a className="ax-src mut" href={p.url} target="_blank" rel="noopener noreferrer">Open ↗</a></> : null}</>} end={<RepurposeButton draftId={p.id} done={p.repurposed} />} wrapEnd />
                ))}
              </List>
            </>
          )}
        </>
      )}
      {tab === "keywords" && <KeywordsPanel autopilot={data.autopilot} siteConnected={data.siteConnected} />}
      {tab === "links" && <><BacklinksPanel /><div className="ax-kw-top"><MentionsPanel /></div></>}

      {tab === "competitors" && (
        <>
          {data.compGaps.length > 0 && (
            <section className="ax-card xr-gaps" aria-label="Gaps from what they advertise">
              <div className="ax-eb xr-blue">What their ads leave out, and yours will say</div>
              <ul>{data.compGaps.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </section>
          )}
          {comps.length ? (
            <div className="xr-comps">
              {comps.map((c) => {
                const openIt = () => open({ eb: [c.tag, c.manual ? "Added by you" : null].filter(Boolean).join(" · ") || "Competitor", title: c.name, rows: [...c.detail.map((d) => (d.href ? { k: d.k, v: d.v, href: d.href } : { k: d.k, v: d.v, box: d.k === "Winning at" || d.k === "Weak spots" })), { k: "Their site", v: c.host, href: c.site }], cta: c.primary?.move ? null : c.primary?.topic ? { label: c.primary.label, topic: c.primary.topic } : c.primary?.chip ? { label: c.primary.label, chip: c.primary.chip } : null })
                return (
                  <article key={c.id} className="ax-card hv ax-rival xr-rival" onClick={openIt} role="button" tabIndex={0} aria-label={`More about ${c.name}`} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) openIt() }}>
                    <div className="xr-rival__h">
                      <img src={c.favicon} alt="" width={28} height={28} className="ax-fav" loading="lazy" />
                      <div className="xr-rival__n">
                        <b>{c.name}</b>
                        <span>{c.host}{c.manual ? " · added by you" : ""}</span>
                      </div>
                      <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        <Menu label={`More for ${c.name}`} items={[{ label: "Open their site", onClick: () => window.open(c.site, "_blank", "noopener") }, ...(c.adUrl ? [{ label: "See their ads", onClick: () => window.open(c.adUrl!, "_blank", "noopener") }] : []), "sep", { label: "Not a competitor", hint: "I’ll stop watching them", danger: true, onClick: () => void dismiss(c) }]} />
                      </span>
                    </div>
                    {c.tag && <div><Pill tone={c.tag === "Ad spender" ? "warn" : c.tag === "Content machine" ? "info" : "idle"}>{c.tag}</Pill></div>}
                    <div className="ax-lines xr-flow">
                      {c.winning && <p><b>Where they win. </b>{c.winning}</p>}
                      {c.weak && <p><b>Where they slip. </b>{c.weak}</p>}
                      {c.counter && <p><b>My move. </b>{c.counter}</p>}
                      {c.instagram && !c.winning?.startsWith("Instagram") && <p><b>On Instagram. </b>{c.instagram.line}</p>}
                      {!c.winning && !c.weak && !c.counter && !c.instagram && <p className="ax-t11">I’m still reading their site. You’ll see where they win after my next check.</p>}
                    </div>
                    <div className="xr-rival__f" onClick={(e) => e.stopPropagation()}>
                      {c.primary ? <Button size="sm" variant="primary" onClick={() => { const p = c.primary!; if (p.move) setSheet(p.move); else askAlphaa({ topic: p.topic, chip: p.chip, label: p.topic ? p.label : undefined }) }}>{c.primary.label}</Button> : <Button size="sm" onClick={openIt}>See what I found</Button>}
                      {c.instagram && <a className="ax-src" href={c.instagram.url} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}
                      {c.instagram?.make && <Button size="sm" onClick={() => askAlphaa({ chip: c.instagram!.make! })}>Make my version</Button>}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={<Glyph name="globe" size={22} />}
              title="Ready to watch your competitors"
              text={data.hiddenComps ? "The sites I found were wikis, directories or other industries, so I left them out. Add one you know and I’ll start with them." : "Tap below and I’ll find them on Google and in the answers the four AIs give your customers. Know one already? Add it."}
              bullets={["Where each one wins and slips", "Pages they have that you don’t", "The ads they’re running"]}
              actions={data.hiddenComps
                ? <><Button variant="primary" onClick={() => { setAdding("open"); setAddErr(null) }}>Add a competitor</Button><Button loading={finding} onClick={() => void findAgain()}>Look again</Button></>
                : <><Button variant="primary" loading={finding} onClick={() => void findAgain()}>Find them for me</Button><Button onClick={() => { setAdding("open"); setAddErr(null) }}>Add a competitor</Button></>}
            />
          )}
          {data.intel && comps.length > 0 && <CompetitorPaidPanel intel={data.intel} />}
          {data.hiddenComps > 0 && comps.length > 0 && <p className="ax-note">I left out {data.hiddenComps} site{data.hiddenComps === 1 ? "" : "s"} that {data.hiddenComps === 1 ? "isn’t a competitor" : "aren’t competitors"} (wikis, directories, platforms or other industries), so you only see real ones.</p>}

          <SectionHeader title="Pages they have that you don’t" sub={data.compared ? `I compared your website with ${data.compared} competitor site${data.compared === 1 ? "" : "s"}. Tap Draft it and I’ll write a better page than theirs.` : "I compare your website with your competitors’ and line up the pages worth writing. Tap Draft it on any of them."} />
          {moves.length ? (
            <List card label="Pages they have that you don’t">
              {moves.map((m) => (
                <div key={m.id} className="xr-gap" role="listitem">
                  <div className="xr-gap__b">
                    {m.signals.length > 0 && <div className="xr-gap__s">{m.signals.map((g) => <span key={g.label} className={`ax-pill ${g.tone}`}>{g.label}</span>)}</div>}
                    <div className="xr-gap__t">{m.title}</div>
                    <div className="xr-gap__m">
                      {m.source?.read && m.source.words ? `${m.rival} has a ${m.source.words.toLocaleString("en-US")}-word page on this. Yours will be better.` : `${m.rival} has this page. Yours will be better.`}{" "}
                      <a className="ax-src mut" href={m.source?.url ?? `https://${m.rivalHost}`} target="_blank" rel="noopener noreferrer">{m.source?.url ? "Their page" : m.rivalHost} ↗</a>
                    </div>
                    {m.outline.length > 0 && (
                      <details className="xr-outline">
                        <summary>The page I’d write ({m.outline.length} sections)</summary>
                        <ol>{m.outline.map((x, n) => <li key={n}>{x}</li>)}</ol>
                      </details>
                    )}
                  </div>
                  <Button size="sm" variant="primary" onClick={() => setSheet(m)}>Draft it</Button>
                </div>
              ))}
            </List>
          ) : (
            <EmptyState icon={<Glyph name="inbox" size={22} />} title="Your next pages show up here" text={data.hiddenGaps ? "The gaps I had came from sites that aren’t your competitors, so I dropped them. Add a real competitor and I’ll compare again." : comps.length ? "I’m reading your competitors’ pages now. The ones worth writing for you land here, ready to draft." : "Once I’m watching a competitor, I read their pages and line up the ones worth writing for you."} />
          )}
        </>
      )}

      <Modal
        open={!!adding}
        onClose={() => { if (adding !== "busy") setAdding(false) }}
        title="Add a competitor"
        sub="Type their website and I’ll read it. You’ll see where they win, where they slip and the pages worth answering."
        dismissible={adding !== "busy"}
        footer={<><Button onClick={() => setAdding(false)} disabled={adding === "busy"}>Cancel</Button><Button variant="primary" loading={adding === "busy"} onClick={() => void add()}>Start watching</Button></>}
      >
        <form onSubmit={(e) => { e.preventDefault(); void add() }}>
          <Field label="Their website" error={addErr} hint={adding === "busy" ? "Reading their site now. About 20 seconds." : undefined}>
            <TextInput autoFocus placeholder="theirsite.com" value={url} onChange={(e) => setUrl(e.target.value)} disabled={adding === "busy"} inputMode="url" autoComplete="off" />
          </Field>
        </form>
      </Modal>
      {confirmNode}
      {node}
      {ready && <ReadySheet source={ready.source} make={ready.make} flags={{ autopilot: data.autopilot, siteConnected: data.siteConnected, hasSocialAccounts: data.hasSocialAccounts, gmbConnected: data.gmbConnected }} onClose={() => setReady(null)} />}
      {sheet && <DraftSheet move={sheet} cluster={sheetCluster} autopilot={data.autopilot} siteConnected={data.siteConnected} onClose={() => { setSheet(null); setSheetCluster(null) }} />}
    </>
  )
}
