"use client"

// Tracking → "Your numbers" (lib/customer-value ← /api/workspace/economics): the owner's own
// figures for cost per customer, what a customer is worth, payback and the lowest margin a
// promotion may leave. Nothing is estimated: a missing number shows as what I need.
import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import { toast } from "@/lib/workspace/events"
import { Button, EmptyState, Field, FieldGrid, Glyph, SectionHeader, Skeleton, StatRow, StatTile, TextInput } from "./ui"

type Keys = "adSpend30" | "newCustomers30" | "customerValue" | "monthlyRevenue" | "marginPct" | "monthlyChurnPct" | "marginFloorPct"
type Inputs = Record<Keys, number | null>
type Reply = {
  inputs: Inputs
  spendFrom: "ad_accounts" | "owner" | null
  customersFrom: "tracked_sales" | "owner" | null
  economics: { cac: number | null; ltv: number | null; ltvToCac: number | null; paybackMonths: number | null; need: string[]; lines: string[]; currency: string }
  promos: { need: string[] }
  error?: string
}

const FIELDS: { key: Keys; label: string; hint: string; prefix?: string; suffix?: string }[] = [
  { key: "adSpend30", label: "Ad spend, last 30 days", hint: "Leave empty if your ad accounts are connected. I read it from there.", prefix: "$" },
  { key: "newCustomers30", label: "New customers, last 30 days", hint: "People who bought for the first time." },
  { key: "customerValue", label: "Average sale", hint: "What one customer pays in total, if they buy once.", prefix: "$" },
  { key: "monthlyRevenue", label: "Monthly payment per customer", hint: "Only if customers pay you every month.", prefix: "$" },
  { key: "marginPct", label: "Margin", hint: "The share of each sale you keep after the cost to deliver it.", suffix: "%" },
  { key: "monthlyChurnPct", label: "Customers who leave each month", hint: "Only for monthly payers.", suffix: "%" },
  { key: "marginFloorPct", label: "Lowest margin a promotion may leave", hint: "I keep every discount above this line.", suffix: "%" },
]
const money = (n: number | null, cur: string) => (n == null ? null : `${cur === "USD" || cur === "CAD" ? "$" : `${cur} `}${n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2).replace(/\.00$/, "")}`)

export function OwnerNumbers() {
  const [d, setD] = useState<Reply | null>(null)
  const [failed, setFailed] = useState(false)
  const [form, setForm] = useState<Record<Keys, string>>({} as Record<Keys, string>)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const fill = (r: Reply) => { setD(r); setForm(Object.fromEntries(FIELDS.map((f) => [f.key, r.inputs[f.key] == null ? "" : String(r.inputs[f.key])])) as Record<Keys, string>) }
  async function load() {
    const r = await fetch("/api/workspace/economics").catch(() => null)
    const j = (await r?.json().catch(() => null)) as Reply | null
    if (!r?.ok || !j?.inputs) return setFailed(true)
    setFailed(false); fill(j)
  }
  useEffect(() => { void load() }, [])

  async function save() {
    const body: Record<string, number | null | string> = { op: "save" }
    for (const f of FIELDS) {
      const raw = form[f.key]?.trim() ?? ""
      if (raw === "") { body[f.key] = null; continue }
      const n = Number(raw.replace(/[$,%\s,]/g, ""))
      if (!Number.isFinite(n) || n <= 0) { const m = `“${f.label}” needs a number above 0, or leave it empty.`; setErr(m); return }
      body[f.key] = n
    }
    setBusy(true); setErr(null)
    const r = await fetch("/api/workspace/economics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as Reply | null
    setBusy(false)
    if (!r?.ok || !j?.inputs) { const m = friendlyError(j?.error, "That didn’t save. Check the numbers and try again."); setErr(m); return toast(m) }
    fill(j); toast("Saved. Your numbers are updated.")
  }

  if (failed && !d) return <EmptyState icon={<Glyph name="spark" size={22} />} title="Your numbers are one tap away" text="They didn’t load, and that’s on my side." actions={<Button onClick={() => void load()}>Try again</Button>} />
  if (!d) return <Skeleton kind="tile" />
  const e = d.economics, cur = e.currency
  const topic = (x: string) => x.split(":")[0].trim()
  const need = [...e.need, ...d.promos.need.filter((x) => !e.need.some((y) => topic(y) === topic(x)))]

  return (
    <div>
      <SectionHeader first title="Your numbers" sub="Give me what you know and I’ll work out what a customer costs and what they’re worth. I never guess a number." />
      <StatRow>
        <StatTile label="Cost per customer" value={money(e.cac, cur)} empty="I need ad spend and new customers" />
        <StatTile label="What a customer is worth" value={money(e.ltv, cur)} hint="Margin over their time with you" empty="I need your margin and sale size" />
        <StatTile label="Worth vs cost" value={e.ltvToCac != null ? `${e.ltvToCac}x` : null} hint="3x or more is a healthy line" empty="I need both numbers above" />
        <StatTile label="Payback" value={e.paybackMonths == null ? null : e.paybackMonths === 0 ? "First sale" : `${e.paybackMonths} mo`} empty="I need cost and margin" />
      </StatRow>
      {e.lines.length > 0 && <div className="ax-card" style={{ padding: 14, marginTop: 12 }}>{e.lines.map((l) => <p key={l} className="ax-p" style={{ margin: "0 0 6px" }}>{l}</p>)}</div>}
      {(d.spendFrom === "ad_accounts" || d.customersFrom === "tracked_sales") && <p className="ax-note">{d.spendFrom === "ad_accounts" ? "Ad spend comes from your connected ad accounts. " : ""}{d.customersFrom === "tracked_sales" ? "Customers come from leads you marked as won. " : ""}A figure you type for customers wins.</p>}
      {need.length > 0 && <p className="ax-note">Still missing: {need.join("; ")}.</p>}

      <SectionHeader title="Edit your numbers" sub="Leave a box empty to clear it. Only what you type is used." />
      <div className="ax-card xp-tform">
        <FieldGrid min={220}>
          {FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint} optional>
              <TextInput inputMode="decimal" prefix={f.prefix} suffix={f.suffix} value={form[f.key] ?? ""} onChange={(ev) => setForm({ ...form, [f.key]: ev.target.value })} />
            </Field>
          ))}
        </FieldGrid>
        {err && <p className="ax-note" role="alert">{err}</p>}
        <div><Button variant="primary" loading={busy} onClick={() => void save()}>Save my numbers</Button></div>
      </div>
    </div>
  )
}
