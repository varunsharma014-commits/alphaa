"use client"

import { useCallback, useEffect, useState } from "react"
import { friendlyError } from "@/lib/errors"
import { toast } from "@/lib/workspace/events"
import { Button, EmptyState, Field, Glyph, List, ListRow, Pill, SectionHeader, Sheet, Skeleton, TextInput } from "./ui"
import "./p3.css"

// Ads > LinkedIn (only when LINKEDIN_ADS is on). Pick a company Page post, say who should see it
// (job titles, functions, seniority, company size, industries, places, companies to keep out), set a
// daily budget, and I build the campaign PAUSED. It spends only when the owner taps Turn it on.
// Same route as "Promote a post": /api/workspace/promote (li_build, li_on, li_off).
type Post = { socialPostId: string; accountId: string; platform: string; accountName: string; text: string; publishedAt: string; blocked: string | null }
type Promo = { id: string; status: string; daily: number; currency: string; days: number; endsAt?: string | null; error?: string | null }
type Data = {
  linkedin: { flag: boolean; connected: boolean; usable: boolean; accounts: { id: string; name: string }[]; pick: string | null; promos: Promo[] }
  ranked: Post[]; recent: Post[]; days: number[]
  defaults: { daily: number; maxDaily: number | null; days: number; currency: string } | null
}

export const SENIORITY_OPTIONS = [["entry", "Entry"], ["senior", "Senior"], ["manager", "Manager"], ["director", "Director"], ["vp", "VP"], ["cxo", "C-level"], ["owner", "Owner"]] as const
export const SIZE_OPTIONS = ["1", "2-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001-10000", "10001+"] as const

/** Pure: "CFO, Head of finance" to ["CFO", "Head of finance"]. */
export const splitList = (v: string) => [...new Set(v.split(/[,\n;]/).map((x) => x.trim()).filter(Boolean))].slice(0, 10)

async function call(body?: unknown): Promise<(Data & { said?: string }) | null> {
  const res = await fetch("/api/workspace/promote", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined).catch(() => null)
  const d = (await res?.json().catch(() => null)) as (Data & { error?: string; said?: string }) | null
  if (!res?.ok) { toast(friendlyError(d?.error, "That didn’t work. Nothing changed.")); return null }
  if (d?.said) toast(d.said)
  return d
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function LinkedInAds() {
  const [d, setD] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<Post | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [daily, setDaily] = useState(10)
  const [days, setDays] = useState(7)
  const [notPolitical, setNotPolitical] = useState(false)
  const [titles, setTitles] = useState("")
  const [functions, setFunctions] = useState("")
  const [industries, setIndustries] = useState("")
  const [locations, setLocations] = useState("")
  const [exclude, setExclude] = useState("")
  const [seniority, setSeniority] = useState<string[]>([])
  const [sizes, setSizes] = useState<string[]>([])

  const load = useCallback(() => { setFailed(false); void call().then((x) => { setD(x); setFailed(!x); if (x?.defaults) { setDaily(Math.max(10, x.defaults.daily)); setDays(x.defaults.days) } }) }, [])
  useEffect(() => { load() }, [load])

  if (!d && failed) return <EmptyState title="I couldn’t load LinkedIn" text="That’s on my side, and nothing changed." actions={<Button onClick={load}>Try again</Button>} />
  if (!d) return <div className="x3-col x3-top"><Skeleton kind="card" /><Skeleton kind="card" /></div>
  if (!d.linkedin.usable) {
    return (
      <div className="x3-col x3-top">
        <EmptyState icon={<Glyph name="link" size={22} />} title="Connect your LinkedIn ad account" text="Then I can promote your company Page posts to the job titles and companies you pick. I build each one paused and it spends only when you turn it on." actions={<Button variant="primary" href="/api/linkedin-ads/connect">Connect LinkedIn</Button>} />
      </div>
    )
  }

  const posts = [...d.ranked, ...d.recent].filter((p) => p.platform === "linkedin")
  const maxDaily = d.defaults?.maxDaily ?? null
  const currency = d.defaults?.currency ?? ""
  const tooLow = daily < 10
  const tooHigh = maxDaily != null && daily > maxDaily
  const build = async () => {
    if (!open) return
    setBusy("build")
    const targeting = { titles: splitList(titles), functions: splitList(functions), industries: splitList(industries), locations: splitList(locations), excludeCompanies: splitList(exclude), seniority, sizes }
    const r = await call({ op: "li_build", socialPostId: open.socialPostId, accountId: open.accountId, daily, days, notPolitical, targeting })
    setBusy(null)
    if (r) { setD(r); setOpen(null) }
  }
  const post = async (body: unknown, key: string) => { setBusy(key); const r = await call(body); setBusy(null); if (r) setD(r) }

  return (
    <div className="x3-col x3-top">
      {d.linkedin.accounts.length > 1 && (
        <Field label="LinkedIn ad account">
          <select className="ax-input" value={d.linkedin.pick ?? ""} onChange={(e) => void post({ op: "li_pick", id: e.target.value }, "pick")}>
            <option value="" disabled>Pick one</option>
            {d.linkedin.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}

      {d.linkedin.promos.length > 0 && (
        <List card label="Your LinkedIn ads">
          {d.linkedin.promos.map((p) => (
            <ListRow
              key={p.id}
              title={`${p.daily} ${p.currency} a day for ${p.days} days`}
              meta={p.error ? `Didn’t finish building: ${p.error}` : p.status === "active" ? `Running${p.endsAt ? ` until ${new Date(p.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}` : p.status === "paused" ? "Built and paused. Turn it on when you’re ready." : p.status}
              wrapEnd
              end={!p.error && p.status === "paused" ? <Button size="sm" variant="primary" loading={busy === p.id} onClick={() => void post({ op: "li_on", id: p.id }, p.id)}>Turn it on</Button>
                : p.status === "active" ? <Button size="sm" loading={busy === p.id} onClick={() => void post({ op: "li_off", id: p.id }, p.id)}>Pause</Button>
                : p.error ? <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Pill tone="warn">Didn’t build</Pill><Button size="sm" variant="ghost" loading={busy === p.id} onClick={() => void post({ op: "li_remove", id: p.id }, p.id)}>Remove</Button></span>
                : p.error ? <Pill tone="warn">Didn’t build</Pill> : undefined}
            />
          ))}
        </List>
      )}

      <SectionHeader first title="Pick a company Page post" sub="I build it paused for the people you choose. It spends only when you turn it on." />
      {posts.length === 0 ? (
        <EmptyState title="Your LinkedIn Page posts will show up here" text="Once a company Page post is live, you can put it in front of the right job titles." actions={<Button variant="primary" href="/dashboard/social">Open Social Studio</Button>} />
      ) : (
        <List card label="Posts">
          {posts.map((p) => (
            <ListRow key={`${p.socialPostId}:${p.accountId}`} title={p.text.slice(0, 120) || "A LinkedIn post"} meta={p.blocked ?? `${p.accountName} · ${new Date(p.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`} wrapEnd end={<Button size="sm" variant="primary" disabled={!!p.blocked} onClick={() => setOpen(p)}>Choose who sees it</Button>} />
          ))}
        </List>
      )}

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title="Who should see this?"
        sub={open?.accountName}
        footer={open && <>
          <Button onClick={() => setOpen(null)}>Cancel</Button>
          <Button variant="primary" loading={busy === "build"} disabled={tooLow || tooHigh || !notPolitical} onClick={() => void build()}>Build it paused</Button>
        </>}
      >
        {open && (
          <div className="x3-col">
            <p className="ax-p ax-clamp x3-ink">{open.text}</p>
            <Field label="Job titles" hint="Separate with commas, like CFO, Head of finance."><TextInput value={titles} onChange={(e) => setTitles(e.target.value)} maxLength={400} /></Field>
            <Field label="Job functions" hint="Like Finance, Marketing."><TextInput value={functions} onChange={(e) => setFunctions(e.target.value)} maxLength={400} /></Field>
            <fieldset className="x3-col">
              <legend className="x3-k">Seniority</legend>
              <div className="x3-acts">{SENIORITY_OPTIONS.map(([k, l]) => <label key={k} className="x3-check"><input type="checkbox" checked={seniority.includes(k)} onChange={() => setSeniority(toggle(seniority, k))} /> {l}</label>)}</div>
            </fieldset>
            <fieldset className="x3-col">
              <legend className="x3-k">Company size (people)</legend>
              <div className="x3-acts">{SIZE_OPTIONS.map((k) => <label key={k} className="x3-check"><input type="checkbox" checked={sizes.includes(k)} onChange={() => setSizes(toggle(sizes, k))} /> {k}</label>)}</div>
            </fieldset>
            <Field label="Industries"><TextInput value={industries} onChange={(e) => setIndustries(e.target.value)} maxLength={400} /></Field>
            <Field label="Places" hint="Leave empty and I use your city."><TextInput value={locations} onChange={(e) => setLocations(e.target.value)} maxLength={400} /></Field>
            <Field label="Companies to keep out" hint="Like your competitors."><TextInput value={exclude} onChange={(e) => setExclude(e.target.value)} maxLength={400} /></Field>
            <Field label={`A day (${currency})`} hint={`LinkedIn needs at least 10 a day.${maxDaily != null ? ` Up to ${maxDaily} fits your monthly limit.` : ""}`}>
              <TextInput type="number" min={10} max={maxDaily ?? undefined} value={String(daily)} onChange={(e) => setDaily(Number(e.target.value))} className="x3-amt" />
            </Field>
            <div className="x3-acts">{d.days.map((x) => <Button key={x} size="sm" variant={x === days ? "primary" : undefined} onClick={() => setDays(x)}>{x} days</Button>)}</div>
            <label className="x3-check"><input type="checkbox" checked={notPolitical} onChange={(e) => setNotPolitical(e.target.checked)} /> This isn’t political advertising under the law of the countries it targets, including EU law.</label>
            <p className="ax-note x3-flat">I build it paused. If I can’t find one of the names above on LinkedIn, I stop and tell you instead of showing it to more people.</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
