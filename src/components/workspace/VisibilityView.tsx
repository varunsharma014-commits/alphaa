"use client"

import type { ReactNode } from "react"
import type { VisibilityData } from "@/lib/workspace/visibility"
import { VisibilityTrend } from "@/components/dashboard/VisibilityTrend"
import { AI_ANSWERS_LABEL, AI_ENGINES_LABEL, answersPercent, answersValue } from "@/lib/ai-measure"
import { EngineCard } from "./EngineCard"
import { ShareOfVoiceChart } from "./ShareOfVoiceChart"
import { Button, EmptyState, Glyph, PageHeader, SectionHeader, StatRow, StatTile, When } from "./ui"
import "./detail.css"

// "AI search": what ChatGPT, Claude, Perplexity and Gemini say when customers ask. Four engine cards
// with the real question and answer, a few honest numbers, and the trend. No promises, no timelines.
export function VisibilityView({ data, action }: { data: VisibilityData; action: ReactNode }) {
  const never = data.checked === 0
  const naming = data.naming
  const delta = data.prevNaming != null && data.prevNaming !== naming
    ? { text: `${Math.abs(naming - data.prevNaming)} since last week`, dir: naming > data.prevNaming ? "up" as const : "down" as const }
    : data.prevNaming != null ? { text: "same as last week", dir: "flat" as const } : null
  const shareDelta = data.share.last != null && data.share.prev != null
    ? data.share.last === data.share.prev ? { text: "no change", dir: "flat" as const } : { text: `${Math.abs(data.share.last - data.share.prev)} pts`, dir: data.share.last > data.share.prev ? "up" as const : "down" as const }
    : null

  return (
    <>
      <PageHeader
        title="AI search"
        sub="What the four AIs say when customers ask for a business like yours. I check every week and write the pages that get you named."
        meta={data.lastAt ? <span><When at={data.lastAt} mode="ago" prefix="Last checked " fallback="" /> · I check again every week</span> : undefined}
        actions={never ? undefined : action}
      />

      {never ? (
        <EmptyState
          hero
          icon={<Glyph name="spark" size={26} />}
          title="Ready for your first AI check"
          text="Tap below and I’ll ask all four AIs what your customers ask. You’ll read every answer, word for word."
          bullets={["See which AIs name you", "See who they name today", "See the pages they use"]}
          actions={action}
        />
      ) : (
        <>
          <StatRow>
            <StatTile label={AI_ANSWERS_LABEL} value={data.answers ? answersValue(data.answers) : null} delta={data.answers ? shareDelta : null} hint={data.answers ? `${answersPercent(data.answers)}% of the answers in my latest weekly check` : "Starts with my next weekly check"} empty="My first check runs this week" />
            <StatTile label={AI_ENGINES_LABEL} value={naming ? `${naming} of 4` : "Working on all 4"} delta={delta} hint={naming ? "The same answers, counted per AI" : "I’m writing the pages that change it"} />
            <StatTile label="Your site as a source" value={data.totalCitations ? `${data.ownCited} of ${data.totalCitations}` : null} hint={data.totalCitations ? "Pages the AIs used in my latest check" : "Starts with my next weekly check"} href={data.totalCitations ? "/dashboard/citations" : undefined} />
          </StatRow>

          <SectionHeader title="What each AI says" sub="Tap one for every question I asked it and the pages it used." />
          <div className="xp-eng-grid">
            {data.cards.map((c) => <EngineCard key={c.engine} card={c} href={`/dashboard/visibility/${c.engine}`} />)}
          </div>
        </>
      )}

      <SectionHeader
        title="You, next to your competitors"
        sub={data.sov ? "How often the AIs name you, next to the competitors they name most." : "How many of the four AIs named you, week by week."}
        end={<Button size="sm" href="/dashboard/citations">See the pages behind the answers</Button>}
      />
      {data.sov ? (
        <section className="xp-card">
          <ShareOfVoiceChart data={data.sov} />
          {data.share.last === 0 && <p className="xp-note">Your line moves the first time an AI names you. I’m writing the pages for that now.</p>}
        </section>
      ) : data.trend.length >= 2 ? (
        <section className="xp-card">
          <VisibilityTrend points={data.trend} />
          <p className="xp-note">Your side by side with competitors starts after two weekly checks. I have {data.sovWeeks} so far.</p>
        </section>
      ) : (
        <EmptyState title="Your trend starts after two weekly checks" text={`I have ${Math.max(data.sovWeeks, data.trend.length)} so far, and I ask again every week.`} />
      )}
    </>
  )
}
