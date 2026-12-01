"use client"

import { AI_ANSWERS_LABEL } from "@/lib/ai-measure"
import type { CitationsData, EngineCell, QuestionRow } from "@/lib/workspace/citations"
import { TONE_LABEL, type SourceKind } from "@/lib/ai-sources"
import { ShareOfVoiceChart } from "./ShareOfVoiceChart"
import { askAlphaa } from "@/lib/workspace/events"
import { Button, EmptyState, Glyph, List, ListRow, PageHeader, Pill, SectionHeader, StatRow, StatTile, When, useInspector, type InspRow } from "./ui"
import "./detail.css"

// "Where AI gets its answers": the pages each AI cites for the owner's customer questions, the top
// sites across the niche, how the answers talk about the owner, Google AI Overviews, and share of
// voice against competitors over time. Real stored rows only (lib/workspace/citations.ts).

const KIND_TONE: Record<SourceKind, "ok" | "warn" | "info" | "idle"> = { own: "ok", competitor: "warn", directory: "info", social: "idle", forum: "idle", media: "idle", reference: "idle", other: "idle" }

/** A cited page as a person reads it: its title (or the last part of its path), then the site. */
function pageName(url: string, title: string | null): { title: string; host: string } {
  let host = "", path = ""
  try { const u = new URL(url); host = u.hostname.replace(/^www\./, ""); path = u.pathname.replace(/\/$/, "") } catch { /* keep empty */ }
  const last = path.split("/").filter(Boolean).pop() ?? ""
  let slug = last
  try { slug = decodeURIComponent(last) } catch { /* keep raw */ }
  return { title: title?.trim() || slug.replace(/[-_]+/g, " ").replace(/\.[a-z]{2,4}$/i, "") || host, host }
}

function cellRows(c: EngineCell): InspRow[] {
  const rows: InspRow[] = [{ k: "Verdict", v: c.state === "named" ? `Names you${c.rank ? ` · #${c.rank} of the businesses it named` : ""}` : c.state === "error" ? "Didn’t answer this time" : "Doesn’t name you yet" }]
  if (c.tone) rows.push({ k: `How it talks about you · ${TONE_LABEL[c.tone]}`, v: c.quote ? `“${c.quote}”` : TONE_LABEL[c.tone], box: true })
  if (c.ranks.length) rows.push({ k: c.state === "named" ? "Also named" : "Who it names today", v: c.ranks.map((r) => `#${r.rank} ${r.name}`).join(" · ") })
  const cited = c.pages.filter((p) => p.cited)
  const read = c.pages.filter((p) => !p.cited)
  cited.forEach((p, i) => rows.push({ k: i === 0 ? `Pages it used (${cited.length})` : " ", v: `${p.title ? `${p.title} · ` : ""}${p.site}${p.kind === "own" ? " (your site)" : p.kind === "competitor" ? " (competitor)" : ""}`, href: p.url }))
  read.slice(0, 4).forEach((p, i) => rows.push({ k: i === 0 ? "Also read" : " ", v: `${p.title ? `${p.title} · ` : ""}${p.site}`, href: p.url }))
  if (!c.pages.length) rows.push({ k: "Pages it used", v: c.engine === "gemini" ? "Gemini answered this one without searching Google, so it listed no pages." : "It answered from memory, so it listed no pages." })
  return rows
}

export function CitationsView({ data }: { data: CitationsData }) {
  const { node, open } = useInspector()
  const own = data.sov?.series[0]
  const lastShare = own?.points[own.points.length - 1]?.share ?? null
  const named = data.tones.positive + data.tones.neutral + data.tones.negative + data.tones.mixed
  const ov = data.overviews?.checks.filter((c) => c.shown !== null) ?? []
  const ovShown = ov.filter((c) => c.shown)
  const totalKinds = Math.max(1, data.kinds.reduce((a, k) => a + k.count, 0))

  const openQuestion = (q: QuestionRow) => {
    const rows: InspRow[] = []
    for (const c of q.engines) {
      rows.push({ k: c.name, v: c.state === "named" ? `Names you${c.tone ? ` · ${TONE_LABEL[c.tone].toLowerCase()}` : ""}${c.rank ? ` · #${c.rank}` : ""}` : c.state === "error" ? "Didn’t answer" : "Doesn’t name you yet", box: true })
      rows.push(...cellRows(c).slice(1))
    }
    open({ eb: "Behind the answers", title: q.q, rows, cta: { label: "See every answer", topic: "answers" } })
  }

  const header = (
    <PageHeader
      title="Where AI gets its answers"
      sub={`The pages each AI uses when your customers ask, and who it names today. The gaps here are what I write for ${data.business} next.`}
      meta={data.at ? <When at={data.at} mode="ago" prefix="Checked " fallback="" /> : undefined}
    />
  )

  if (!data.scanned) {
    return (
      <>
        {header}
        <EmptyState
          hero
          icon={<Glyph name="link" size={26} />}
          title="Ready to map where AI gets its answers"
          text="Tap below and I’ll ask the four AIs your customers’ questions. After that I ask again every week."
          bullets={["The pages each AI uses", "Who each AI names today", "Your share of answers, week by week"]}
          actions={<Button variant="primary" onClick={() => askAlphaa({ chip: { label: "Ask them now", action: { type: "questions-run" }, primary: true } })}>Ask them now</Button>}
        />
        {node}
      </>
    )
  }

  return (
    <>
      {header}

      <StatRow>
        <StatTile label={AI_ANSWERS_LABEL} value={own && lastShare != null ? `${own.points[own.points.length - 1].count} of ${data.sov!.weeks[data.sov!.weeks.length - 1].answers}` : null} hint={lastShare != null ? `${lastShare}% of the answers in my latest weekly check` : "Starts after two weekly checks"} />
        <StatTile label="Your site as a source" value={data.at ? `${data.ownCited} of ${data.totalCitations}` : null} hint={data.at ? "Pages the AIs used in my latest check" : "Starts with my next weekly check"} />
        <StatTile label="How they talk about you" value={named ? `${data.tones.positive} positive` : null} empty="Starts with your first mention" hint={named ? `${data.tones.neutral} neutral, ${data.tones.mixed} mixed, ${data.tones.negative} negative` : "I’m writing the pages that get you named"} />
        <StatTile label="Google AI Overviews" value={ov.length ? `${ovShown.length} of ${ov.length}` : null} empty={data.overviewsOn ? "Not measured yet" : "Not in my checks yet"} hint={ov.length ? `questions show one, ${ov.filter((c) => c.cited).length} use your site` : data.overviewsOn ? "Checked with my next weekly check" : undefined} />
      </StatRow>

      <SectionHeader title="You, next to your competitors" sub="Out of every answer to your customer questions, how many named you and each top competitor." />
      {data.sov ? (
        <section className="xp-card">
          <ShareOfVoiceChart data={data.sov} />
          {lastShare === 0 && <p className="xp-note">Your line moves the first time an AI names you. I’m writing the pages for that now.</p>}
        </section>
      ) : (
        <EmptyState title="Your trend starts after two weekly checks" text={`I have ${data.sovWeeks} week${data.sovWeeks === 1 ? "" : "s"} of answers so far, and I ask again every week.`} />
      )}

      <SectionHeader title="Top sources in your niche" sub="The sites the AIs used most for your customer questions. These are the places worth being on." />
      {!data.at ? (
        <EmptyState title="Your sources land here on Wednesday" text="That’s my next weekly check. You’ll see which pages each AI used for its answer." />
      ) : !data.topSites.length ? (
        <EmptyState title="The AIs answered from memory this week" text="They listed no pages this time. I look again every week." />
      ) : (
        <section className="xp-card">
          {data.kinds.length > 0 && (
            <>
              <div className="xp-kindbar" role="img" aria-label={data.kinds.map((k) => `${k.label} ${Math.round((k.count / totalKinds) * 100)}%`).join(", ")}>
                {data.kinds.map((k) => <i key={k.kind} className={`k-${k.kind}`} style={{ width: `${(k.count / totalKinds) * 100}%` }} />)}
              </div>
              <div className="xp-kindkey">{data.kinds.map((k) => <span key={k.kind}><i className={`xp-sw k-${k.kind}`} />{k.label} <b>{Math.round((k.count / totalKinds) * 100)}%</b></span>)}</div>
            </>
          )}
          {data.topSites.map((s) => (
            <div key={s.site} className="xp-site">
              <div className="xp-site__b">
                <div className="xp-site__n">{s.site}<Pill tone={KIND_TONE[s.kind]}>{s.kindLabel}</Pill></div>
                <div className="xp-site__pages">
                  {s.pages.map((p) => { const n = pageName(p.url, p.title); return <a key={p.url} className="xp-src" href={p.url} target="_blank" rel="noopener noreferrer"><span>{n.title}</span><span className="xp-host">↗</span></a> })}
                </div>
              </div>
              <div className="xp-site__end"><b>{s.answers} answer{s.answers === 1 ? "" : "s"}</b><span className="ax-t11">{s.engines.join(", ")}</span></div>
            </div>
          ))}
        </section>
      )}

      {data.at && (
        <>
          <SectionHeader title="By AI" sub="The sites each one used most in my latest check." />
          <div className="xp-byai">
            {data.byEngine.filter((e) => e.answers > 0).map((e) => (
              <section key={e.engine} id={e.engine} className="xp-card">
                <b>{e.name}</b><div className="ax-t11">{e.pages} page{e.pages === 1 ? "" : "s"} used in {e.answers} answers</div>
                {e.sites.length ? (
                  <ul>{e.sites.map((s) => <li key={s.site}><span>{s.site}<span className="ax-t11"> · {s.kindLabel}</span></span><span className="xp-num">{s.count}</span></li>)}</ul>
                ) : <p className="ax-p xp-gap">{e.engine === "gemini" ? "Gemini answered from memory. It lists pages only when it searches Google." : e.engine === "chatgpt" ? "ChatGPT answered from memory. It lists pages only when it decides to search." : "It answered from memory this time, so it listed no pages."}</p>}
              </section>
            ))}
          </div>
        </>
      )}

      {data.overviews && (
        <>
          <SectionHeader title="Google AI Overviews" sub={<>The summary Google shows above the results for your top questions · <When at={data.overviews.at} mode="ago" prefix="checked " fallback="" /></>} />
          <List card label="Google AI Overviews">
            {data.overviews.checks.map((c) => (
              <ListRow
                key={c.q}
                title={c.q}
                meta={c.shown === null ? <Pill tone="idle">Couldn’t check</Pill> : c.shown ? <><Pill tone="info">AI Overview shown</Pill>{c.cited ? <Pill tone="ok">Uses your site</Pill> : c.named ? <Pill tone="ok">Names you</Pill> : <Pill tone="warn">Not yet</Pill>}</> : <Pill tone="idle">No AI Overview</Pill>}
                onClick={c.shown ? () => open({ eb: "Google AI Overview", title: c.q, rows: [...(c.excerpt ? [{ k: "What Google’s AI Overview said", v: c.excerpt, box: true }] : []), ...c.sources.map((s, i) => ({ k: i === 0 ? `Pages it used (${c.sources.length})` : " ", v: s.title ?? pageName(s.url, null).title, href: s.url }))] }) : undefined}
                chevron={!!c.shown}
              />
            ))}
          </List>
        </>
      )}

      {data.questions.length > 0 && (
        <>
          <SectionHeader title="Question by question" sub="Tap a question for each AI’s answer, the pages behind it and who it names first." />
          <List card label="Customer questions">
            {data.questions.map((q) => {
              const namedBy = q.engines.filter((c) => c.state === "named")
              const pages = q.engines.reduce((a, c) => a + c.pages.filter((p) => p.cited).length, 0)
              return (
                <ListRow
                  key={q.q}
                  title={q.q}
                  onClick={() => openQuestion(q)}
                  meta={<>
                    <span className="xp-dots" role="img" aria-label={`${namedBy.length} of ${q.engines.length} AIs name you`}>{q.engines.map((c) => <i key={c.engine} className={c.state === "named" ? "on" : c.state === "error" ? "err" : ""} title={`${c.name}: ${c.state === "named" ? "names you" : c.state === "error" ? "didn’t answer" : "doesn’t name you yet"}`} />)}</span>
                    <span>{namedBy.length ? `Named by ${namedBy.map((c) => c.name).join(", ")}` : "Not named yet, I’m on it"}</span>
                    <span>· {pages} page{pages === 1 ? "" : "s"} used</span>
                  </>}
                />
              )
            })}
          </List>
        </>
      )}
      {node}
    </>
  )
}
