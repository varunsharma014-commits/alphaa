"use client"

import { friendlyError } from "@/lib/errors"
import { hasPlaceholders, withoutPlaceholders } from "@/lib/brackets"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { AGENT_EVENT, ASK_EVENT, type AgentEventDetail, type AskDetail } from "@/lib/workspace/events"
import { AgentFeed, Composer } from "./AgentFeed"
import { agent, mid, user as userMsg, type AgentOpEndpoint, type Block, type Chip, type Message, type SiteOp, type Task } from "@/lib/agent/types"
import { voiceRunMessage } from "@/lib/agent/voice-narration"
import { insightsRunMessage } from "@/lib/agent/insights-narration"
import { weekDoneMessages, weekRunningMessage } from "@/lib/agent/week-narration"
import type { WeekRun } from "@/lib/agent/week"

// "Hey Alphaa, run my whole marketing for this week" (typed or spoken).
const WEEK_RE = /\b(run|do|handle|take care of|plan|manage)\b[\s\S]{0,40}\b(marketing|everything|my week|this week|the week)\b/i
const WAKE_RE = /^\s*(hey|hi|ok|okay)?[\s,]*(alpha+|alfa+|alpha a)[\s,.!:]*/i

type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
function recognizer(): Recognition | null {
  if (typeof window === "undefined") return null
  const W = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition
  return C ? new C() : null
}
function speak(text: string) {
  try {
    if (!("speechSynthesis" in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = navigator.language || "en-US"
    window.speechSynthesis.speak(u)
  } catch { /* no voice output */ }
}
import { securityMessages, profileMessages, listingsMessages, bingMessages } from "@/lib/agent/check-narration"
import type { EngineKey } from "@/lib/agent/types"
import { siteCheckBlocks, describeSchemas } from "@/lib/agent/site-narration"
import { NONE_AVAILABLE, PLATFORM_NAME, platformPickerBlocks, type Availability } from "@/lib/connector/platforms"
import type { Platform } from "@/lib/connector/types"
import type { AgentStatus } from "@/lib/agent/feed"
import { openAutoApprove } from "./AutoApproveModal"
import { AUTO_APPROVE_CHANGED, type AutoApproveChangedDetail } from "@/lib/auto-approve-text"
import { NeedsConnect, pickFromDrive, pickFromDropbox, preloadPicker } from "./library-pickers"

type LiveResult = { engine: EngineKey; answer: string; appeared: boolean; mentioned: string[]; status: string }

type Prefs = { webPersonEmail: string | null; wpConnected: boolean; siteConnected: boolean; platform: Platform | null; available: Availability }
// What a connected Webflow / Shopify / Wix site can take through its API (WordPress takes everything).
const API_OPS: SiteOp[] = ["post", "page", "meta"]
type Pending =
  | { kind: "handoff"; what: SiteOp; title?: string; text?: string; url?: string }
  | { kind: "review" }
  | { kind: "review-link" }
  | { kind: "profile" }
  | { kind: "location" }
  | { kind: "bing" }
  | { kind: "questions" }
  | { kind: "shopify" }
  | { kind: "tracking" }
  | { kind: "agent-op"; endpoint: AgentOpEndpoint; body: Record<string, string | number | boolean> }

const OP_NAME: Record<SiteOp, string> = { page: "the page", schema: "your business details for AI", llms: "your llms.txt", robots: "the robots.txt fix", post: "the post", meta: "the new title and description", sitemap: "your sitemap", headers: "the security settings" }
function when(iso: string, future = false): string {
  const d = new Date(iso)
  const days = Math.round((d.getTime() - Date.now()) / 86_400_000)
  const day = d.toLocaleDateString("en-US", { weekday: "long" })
  if (future) return days <= 0 ? "today" : days === 1 ? "tomorrow" : day
  const mins = Math.floor((Date.now() - d.getTime()) / 60_000)
  if (mins < 60) return "just now"
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`
  return mins < 48 * 60 ? "yesterday" : `${Math.floor(mins / 1440)} days ago`
}

export function DashboardAgent({
  initial,
  businessName,
  autorun = [],
  current = "/dashboard",
  context,
  status,
  notice,
  setup = [],
  composerOpen = false,
}: {
  /** Workspace chat panel: start with the text box open instead of the two buttons. */
  composerOpen?: boolean
  initial: Message[]
  businessName: string
  autorun?: Task[]
  current?: string
  context?: { businessType: string | null; city: string | null }
  status?: AgentStatus
  /** Shown below the briefing on arrival (e.g. "I'm connected to your Wix site"). */
  notice?: Message
  /** Guided setup card ("3 of 7 done"), pinned above the briefing until finished. */
  setup?: Message[]
}) {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>(notice ? [...initial, notice] : initial)
  const [setupMsgs, setSetupMsgs] = useState<Message[]>(setup)
  const [setupOpen, setSetupOpen] = useState(true)
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(composerOpen)
  const why = true
  const detailIds = useRef(new Set(initial.map((m) => m.id)))
  // The view follows new messages as they arrive
  // messages once the owner has done something (or arrived with a result to see).
  const [followNew, setFollowNew] = useState(true)
  const docEdits = useRef<Record<string, string>>({})
  const prefs = useRef<Prefs>({ webPersonEmail: null, wpConnected: false, siteConnected: false, platform: null, available: NONE_AVAILABLE })
  const pending = useRef<Record<string, Pending>>({})

  async function loadPrefs() {
    const r = await fetch("/api/agent/settings").then((x) => (x.ok ? x.json() : null)).catch(() => null)
    if (r) prefs.current = { webPersonEmail: r.webPersonEmail ?? null, wpConnected: !!r.wpConnected, siteConnected: !!r.siteConnected, platform: r.platform ?? null, available: { ...NONE_AVAILABLE, ...(r.available ?? {}) } }
  }

  // Who makes a website change happen: the agent itself when the site is
  // connected; otherwise the owner's web person (by email). (Our team no longer does it: Full
  // Service was retired 2026-11-18.)
  function siteChips(op: SiteOp, extra: { title?: string; text?: string; docId?: string; url?: string; locationId?: string; draftId?: string } = {}): Chip[] {
    const handoff: Chip = { label: "Email it to my web person", action: { type: "handoff", what: op, ...extra } }
    if (prefs.current.wpConnected || (prefs.current.siteConnected && API_OPS.includes(op))) return [{ label: "Publish it to my site", action: { type: "wp-push", op, ...extra }, primary: true }, handoff]
    if (prefs.current.siteConnected) return [{ ...handoff, primary: true }]
    return [
      { ...handoff, primary: true },
      { label: "Connect my website", action: { type: "wp-connect" } },
    ]
  }
  // A blog post from a saved draft: the saved text (it may have been edited in the editor, another
  // view or another tab since this chip was made) is what gets published or emailed.
  async function savedDraftText(a: { op?: SiteOp; what?: SiteOp; draftId?: string; docId?: string }): Promise<string | null> {
    if ((a.op ?? a.what) !== "post" || !a.draftId || !a.docId) return null
    const r = await fetch(`/api/workspace/drafts/${a.draftId}`).then((x) => (x.ok ? x.json() : null)).catch(() => null)
    return (r?.draft?.markdown as string | undefined)?.trim() ? (r.draft.markdown as string) : null
  }
  const inputRef = useRef<HTMLInputElement>(null)
  // A step finished inside a thread (voice picked, tracking tested...) ticks the card on its own.
  const hasSetup = setupMsgs.length > 0
  useEffect(() => {
    if (!hasSetup) return
    const t = window.setTimeout(() => {
      void fetch("/api/agent/setup").then((r) => (r.ok ? r.json() : null)).then((d: { messages?: Message[] } | null) => { if (d?.messages?.length) setSetupMsgs(d.messages) }).catch(() => null)
    }, 1500)
    return () => window.clearTimeout(t)
  }, [messages.length, hasSetup])

  const push = useCallback((...m: Message[]) => setMessages((prev) => [...prev, ...m]), [])

  // Our earlier chats (this person, this brand, last 30 days) come back when the chat opens
  // (GET /api/agent/chat, lib/chat/memory.ts). They sit above today's greeting.
  useEffect(() => {
    if (!composerOpen) return
    let stop = false
    void fetch("/api/agent/chat").then((r) => (r.ok ? r.json() : null)).then((d: { messages?: Message[] } | null) => {
      const old = (d?.messages ?? []).slice(-24)
      if (stop || !old.length) return
      const n = Date.now().toString(36)
      setMessages((prev) => [...old.map((m, i) => ({ ...m, id: `h${i}-${n}` })), { id: `h-now-${n}`, role: "agent" as const, blocks: [{ kind: "divider" as const, text: "Now" }] }, ...prev])
    }).catch(() => null)
    return () => { stop = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Back from connecting something (?payoff=google,gsc | site | social): the first result of that
  // connection lands here as soon as it's ready (lib/agent/payoff.ts), and the setup card moves on.
  useEffect(() => {
    const keys = new URLSearchParams(window.location.search).get("payoff")
    if (!keys || !/^[a-z,]{2,40}$/.test(keys)) return
    let stop = false, tries = 0
    const shown = new Set<string>()
    const tick = async () => {
      if (stop) return
      const r = await fetch(`/api/agent/setup?payoff=${keys}`).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { payoffs?: { key: string; status: string }[]; payoffMessages?: Message[]; running?: boolean } | null
      if (stop) return
      const ready = (r?.payoffMessages ?? []).filter((m, i) => r?.payoffs?.[i]?.status !== "running" && !shown.has(m.id))
      if (ready.length) {
        ready.forEach((m) => shown.add(m.id))
        setMessages((prev) => [...prev, ...ready.map((m) => ({ ...m, id: `${m.id}~${Date.now().toString(36)}` }))])
        void fetch("/api/agent/setup").then((x) => (x.ok ? x.json() : null)).then((d: { messages?: Message[] } | null) => { if (d?.messages?.length) setSetupMsgs((cur) => (cur.length ? d.messages! : cur)) }).catch(() => null)
      }
      if ((r?.running || !r) && ++tries < 40) window.setTimeout(() => void tick(), 3000)
    }
    const t = window.setTimeout(() => void tick(), 1200)
    return () => { stop = true; window.clearTimeout(t) }
  }, [])
  // A thread's updated messages replace the old copies (same id before the "~" suffix), so a
  // choice redraws the panel instead of stacking a second one under it.
  const base = (id: string) => id.split("~")[0]
  const swapIn = (msgs: Message[]) => {
    // The setup card lives in its own slot at the top: redraw it there.
    const setupNew = msgs.filter((m) => base(m.id) === "setup")
    if (setupNew.length) setSetupMsgs(setupNew)
    msgs = msgs.filter((m) => base(m.id) !== "setup")
    if (!msgs.length) return
    const ids = new Set(msgs.map((m) => base(m.id)))
    const n = Date.now().toString(36)
    setMessages((prev) => [...prev.filter((m) => !ids.has(base(m.id))), ...msgs.map((m) => ({ ...m, id: `${m.id}~${n}` }))])
  }

  // Brand library: load the Drive / Dropbox picker scripts once their buttons show, so the
  // Dropbox pop-up opens right on the tap (browsers block pop-ups opened later).
  useEffect(() => {
    for (const m of messages) for (const b of m.blocks) if (b.kind === "chips") for (const c of b.items)
      if (c.action.type === "agent-op" && c.action.endpoint === "library" && typeof c.action.body.pick === "string") preloadPicker(c.action.body.pick === "drive" ? "drive" : "dropbox", String(c.action.body.key ?? ""))
  }, [messages])

  // Live work log: new steps I take in the background drop into the chat as they happen.
  const since = useRef(new Date().toISOString())
  useEffect(() => {
    const tick = async () => {
      if (document.hidden) return
      const r = await fetch(`/api/agent/activity?since=${encodeURIComponent(since.current)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { items?: { text: string; at: string; href: string | null }[]; now?: string } | null
      if (!r?.now) return
      since.current = r.now
      const items = r.items ?? []
      if (!items.length) return
      push(agent([{ kind: "log", title: items.length === 1 ? items[0].text : `I just did ${items.length} things`, sub: "just now", open: items.length > 1, items }]))
    }
    const t = window.setInterval(() => void tick(), 30_000)
    return () => window.clearInterval(t)
  }, [push])

  async function post<T>(url: string, body?: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
    const data = (await res.json().catch(() => ({}))) as T & { error?: string }
    return { ok: res.ok, data }
  }

  const fail = (text: string) => push(agent([{ kind: "text", text }]))
  const replace = (id: string, m: Message) => setMessages((prev) => prev.map((x) => (x.id === id ? { ...m, id } : x)))
  const setSteps = (id: string, done: number) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, done } : b)) } : m)))

  // Jobs the agent starts on its own (or on "run" chips): never a blank
  // page with a button — the thread shows progress, then the findings.
  async function runTask(task: Task) {
    if (task === "security" || task === "profiles" || task === "listings" || task === "bing") {
      const id = `${task}-run`
      const { ok, data } = await post<{ data?: unknown }>(`/api/agent/checks?kind=${task}`)
      setMessages((prev) => prev.filter((m) => m.id !== id))
      if (!ok || !data.data) {
        if (task !== "bing") push(agent([{ kind: "text", text: friendlyError(data.error, "That check didn’t finish this time. I’ll run it again in my next check.") }]))
        return
      }
      const d = data.data as never
      const msgs = task === "security" ? securityMessages(d, prefs.current.wpConnected) : task === "profiles" ? profileMessages(d) : task === "listings" ? listingsMessages(d) : bingMessages(d)
      push(...msgs.map((m) => ({ ...m, id: mid(m.id) })))
      return
    }
    if (task === "insights") {
      setMessages((prev) => [...prev.filter((m) => !["in-run", `${task}-run`].includes(base(m.id))), insightsRunMessage()])
      let n = 0
      const t = window.setInterval(() => {
        n = Math.min(n + 1, 4)
        setMessages((prev) => prev.map((m) => (base(m.id) === "in-run" ? { ...m, blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, done: n } : b)) } : m)))
      }, 8000)
      const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/insights")
      window.clearInterval(t)
      setMessages((prev) => prev.filter((m) => base(m.id) !== "in-run"))
      if (!ok) return fail(friendlyError(data.error, "I couldn’t pull your numbers just now. I’ll try again shortly."))
      swapIn(data.messages ?? [])
      return
    }
    if (task === "voice") {
      // Reading the site and writing three voices takes ~30-60s: keep the steps moving.
      setMessages((prev) => (prev.some((m) => base(m.id) === "voice-run") ? prev : [...prev, voiceRunMessage()]))
      let n = 0
      const t = window.setInterval(() => {
        n = Math.min(n + 1, 3)
        setMessages((prev) => prev.map((m) => (base(m.id) === "voice-run" ? { ...m, blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, done: n } : b)) } : m)))
      }, 9000)
      const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/voice", { op: "learn" })
      window.clearInterval(t)
      setMessages((prev) => prev.filter((m) => base(m.id) !== "voice-run"))
      if (!ok) return fail(friendlyError(data.error, "I couldn’t read your site just now. I’ll try again shortly."))
      swapIn(data.messages ?? [])
      return
    }
    if (task === "tracking") {
      const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/tracking", { op: "check" })
      setMessages((prev) => prev.filter((m) => m.id !== "tracking-run"))
      if (!ok) return fail(friendlyError(data.error, "I couldn’t check your site just now. I’ll try again shortly."))
      push(...(data.messages ?? []).map((m) => ({ ...m, id: mid(m.id) })))
      return
    }
    if (task === "site-check") {
      const id = "st-run"
      let n = 0
      const t = setInterval(() => setSteps(id, Math.min(++n, 3)), 3500)
      const { ok, data } = await post<{ check?: Parameters<typeof siteCheckBlocks>[0]; userId?: string }>("/api/agent/site-check")
      clearInterval(t)
      if (!ok || !data.check) return replace(id, agent([{ kind: "text", text: friendlyError(data.error, "I couldn’t read your site just now. I’ll try again shortly.") }, { kind: "chips", items: [{ label: "Try again", action: { type: "run", task: "site-check" }, primary: true }] }]))
      replace(id, agent(siteCheckBlocks(data.check)))
      const failed = new Set(data.check.checks.filter((c) => c.ok === false).map((c) => c.key as string))
      if (failed.has("aibots") || failed.has("robots")) {
        push(agent([
          { kind: "text", text: "First: your website is blocking some AI assistants.", big: true },
          { kind: "text", text: "I wrote the rules that let ChatGPT, Claude and Perplexity read your website. If a firewall like Cloudflare is the blocker, your web person needs to allow them there too. I include that in the instructions." },
          { kind: "chips", items: siteChips("robots") },
        ]))
      }
      if (failed.has("meta") || failed.has("headings")) {
        push(agent([
          { kind: "text", text: failed.has("meta") ? "Your homepage title and description don’t say clearly what you do and where. That’s the first thing AI and Google read." : "Your homepage’s main heading doesn’t say what you do. I’ll start with the title and description, which I can change safely." },
          { kind: "chips", items: [{ label: "Write a better title and description", action: { type: "draft", topic: "Homepage title and description", mode: "meta" }, primary: true }] },
        ]))
      }
      if (failed.has("sitemap") && prefs.current.wpConnected) {
        push(agent([{ kind: "text", text: "AI assistants can’t find a list of your pages (a sitemap). WordPress can make one for you." }, { kind: "chips", items: siteChips("sitemap") }]))
      }
      await runTask("schema")
      if (data.userId) {
        const llms = `${window.location.origin}/llms/${data.userId}`
        push(agent([
          { kind: "text", text: "I also keep the file AI assistants read first (your llms.txt) up to date for you." },
          { kind: "doc", title: "llms.txt · kept current by Alphaa", meta: "hosted by Alphaa", text: llms },
          { kind: "chips", items: [...siteChips("llms"), { label: "Copy the link", action: { type: "copy", text: llms, done: "Copied." } }] },
        ]))
      }
      if (!prefs.current.siteConnected) {
        push(agent([
          { kind: "text", text: "Connect your website once and I make these changes myself." },
          { kind: "text", text: "It works with WordPress, Shopify or Webflow (Wix is coming soon). After that, every approved fix is one tap, and every change has an Undo." },
          { kind: "chips", items: [{ label: "Connect my website", action: { type: "wp-connect" }, primary: true }] },
        ]))
      }
      return
    }
    if (task === "schema") {
      let res = await fetch("/api/schema/latest").then((r) => r.json()).catch(() => ({}))
      let schemas = res?.schemaMarkup?.schemas as { type: string; jsonLd: Record<string, unknown> }[] | undefined
      if (!schemas?.length) {
        push(agent([{ kind: "text", text: "Writing your business details in the form AI reads…" }], "schema-run"))
        const gen = await post<{ schemas?: typeof schemas }>("/api/schema/generate")
        schemas = gen.data.schemas
        setMessages((prev) => prev.filter((m) => m.id !== "schema-run"))
        if (!gen.ok || !schemas?.length) return fail(friendlyError(gen.data.error, "I couldn’t write your website’s details for AI just now. Try again in a minute."))
        res = null
      }
      const code = schemas.map((s) => `<script type="application/ld+json">\n${JSON.stringify(s.jsonLd, null, 2)}\n</script>`).join("\n\n")
      push(agent([
        { kind: "text", text: "I wrote your business details in the form AI reads.", big: true },
        { kind: "receipt", title: "What it tells AI", sub: `${schemas.length} ${schemas.length === 1 ? "block" : "blocks"} · ready to install`, items: describeSchemas(schemas) },
        { kind: "text", text: prefs.current.wpConnected ? "It goes in your site’s header once. Say the word and I’ll add it:" : "It goes in your site’s header once. You don’t touch it. Pick who installs it:" },
        { kind: "chips", items: [...siteChips("schema"), { label: "Copy the code", action: { type: "copy", text: code, done: "Copied." } }] },
      ]))
      return
    }
  }

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      await loadPrefs()
      // Nothing checked yet: do the check now instead of asking permission.
      if (status?.firstCheck) await liveCheck(status.firstCheck, true)
      for (const t of autorun) await runTask(t)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function liveCheck(question: string, own = false) {
    if (!own) {
      setFollowNew(true)
      push(userMsg(question))
    }
    setBusy(true)
    push(agent([{ kind: "text", text: "Asking all four now. Takes about 20 seconds." }, { kind: "steps", items: ["Asking ChatGPT", "Asking Gemini", "Asking Claude", "Asking Perplexity"], done: 4 }]))
    const { ok, data } = await post<{ results?: LiveResult[]; remaining?: number }>("/api/sandbox/ask", { question })
    setBusy(false)
    if (!ok || !data.results) return fail(own ? "The AIs didn’t answer just now. I’ll ask again in my next check and post it here." : friendlyError(data.error, "The AIs didn’t answer this time. Try again in a minute."))
    const results = data.results
    const answered = results.filter((r) => r.status === "appeared" || r.status === "not_appearing")
    const named = answered.filter((r) => r.appeared)
    const blocks: Block[] = [
      { kind: "verdicts", items: results.map((r) => ({ engine: r.engine, state: r.status === "appeared" ? "found" : r.status === "not_appearing" ? "missing" : "unknown" })) },
      { kind: "text", text: named.length === 0 ? `None of the ${answered.length} named you this time. That’s normal at the start. I’m writing the pages that change it.` : `${named.length} of ${answered.length} named you${named.length ? `: ${named.map((r) => r.engine === "chatgpt" ? "ChatGPT" : r.engine[0].toUpperCase() + r.engine.slice(1)).join(", ")}` : ""}.` },
    ]
    const lead = answered.find((r) => r.engine === "chatgpt" && r.answer.trim()) ?? answered.find((r) => r.answer.trim())
    if (lead) blocks.push({ kind: "answer", engine: lead.engine, query: question, answer: lead.answer, appeared: lead.appeared, mentioned: lead.mentioned, businessName })
    const rivals = Array.from(new Set(answered.flatMap((r) => r.mentioned))).filter((n) => n.toLowerCase() !== businessName.toLowerCase()).slice(0, 4)
    if (rivals.length) blocks.push({ kind: "text", text: `Who it names today: ${rivals.join(", ")}.` })
    if (typeof data.remaining === "number") blocks.push({ kind: "text", text: `${data.remaining} live checks left today. I also check on my own every week.` })
    push(agent(blocks))
  }

  async function onChip(chip: Chip, messageId: string) {
    setFollowNew(true)
    const a = chip.action
    switch (a.type) {
      case "thread":
        return pullThread(a.topic, chip.label === "Show me" ? `Show me` : chip.label)
      case "link":
        if (/^(sms|mailto|tel):/.test(a.href)) window.location.href = a.href
        else if (a.href.startsWith("http")) window.open(a.href, "_blank", "noopener")
        else if (a.href.startsWith("/api/")) window.location.href = a.href
        else router.push(a.href)
        return
      case "copy":
        try {
          await navigator.clipboard.writeText(a.text)
          push(agent([{ kind: "text", text: a.done ?? "Copied." }]))
        } catch {
          push(agent([{ kind: "doc", title: "Copy this", meta: "select all", text: a.text }]))
        }
        return
      case "run":
        push(agent([{ kind: "text", text: "On it." }, { kind: "steps", items: ["Working"], done: 0 }], a.task === "site-check" ? "st-run" : a.task === "schema" ? undefined : `${a.task}-run`))
        return runTask(a.task)
      case "draft": {
        push(userMsg(chip.label))
        setBusy(true)
        const { ok, data } = await post<{ title?: string; text?: string }>("/api/agent/draft", { topic: a.topic, competitor: a.competitor, mode: a.mode, url: a.url, locationId: a.locationId })
        setBusy(false)
        if (!ok || !data.text) return fail(friendlyError(data.error, "I couldn’t write that just now. Try again in a minute."))
        const docId = `draft-${Date.now()}`
        if (a.mode === "post") {
          const d = data as { title?: string; text?: string; draftId?: string; image?: string | null }
          push(agent([
            { kind: "text", text: "Here’s the post, written to be the answer AI quotes. The highlighted bits are facts only you know: tap Edit and fill them in, then pick who publishes it." },
            { kind: "doc", title: d.title ?? "New post", meta: "draft · not published", text: d.text, docId, editable: true, markdown: true, image: d.image ?? undefined, ...(d.draftId ? { draftId: d.draftId } : {}) },
            { kind: "chips", items: siteChips("post", { title: d.title, text: d.text, docId, draftId: d.draftId }) },
          ]))
          return
        }
        if (a.mode === "gbp") {
          const d = data as { text?: string; postId?: string }
          push(agent([
            { kind: "text", text: "Here’s the Google post for your listing. Edit anything, then approve it." },
            { kind: "doc", title: "Google post", meta: "draft · not posted", text: d.text, docId, editable: true },
            { kind: "chips", items: d.postId ? [{ label: "Approve", action: { type: "post-publish", postId: d.postId }, primary: true }, { label: "Delete", action: { type: "post-delete", postId: d.postId } }] : [] },
          ]))
          return
        }
        if (a.mode === "social") {
          push(agent([
            { kind: "text", text: "Here’s the post, in your voice. Copy it to Facebook, Instagram or LinkedIn." },
            { kind: "doc", title: "Social post", meta: "draft", text: data.text, docId, editable: true, image: (data as { image?: string | null }).image ?? undefined, square: true },
            { kind: "chips", items: [
              { label: "Copy it", action: { type: "copy", text: data.text, done: "Copied. Paste it into your post." }, primary: true },
              ...((data as { image?: string | null }).image ? [{ label: "Open the image", action: { type: "link" as const, href: (data as { image: string }).image } }] : []),
            ] },
          ]))
          return
        }
        if (a.mode === "meta") {
          const d = data as { text?: string; current?: { title?: string | null; description?: string | null } }
          push(agent([
            ...(d.current?.title ? [{ kind: "text", text: `Right now it says: “${d.current.title}”${d.current.description ? `, with the description “${d.current.description}”` : " with no description"}.` } as Block] : []),
            { kind: "doc", title: "New title & description", meta: "tap to edit", text: d.text, docId, editable: true },
            { kind: "chips", items: siteChips("meta", { text: d.text, docId, url: a.url }) },
          ]))
          return
        }
        if (a.mode === "location") {
          push(agent([
            { kind: "text", text: "Here’s the page for that location. It tells AI exactly where you are and what you do there." },
            { kind: "doc", title: data.title ?? "Location page", meta: "draft · not published", text: data.text, docId, editable: true, markdown: true },
            { kind: "chips", items: siteChips("page", { title: data.title, text: data.text, docId, locationId: a.locationId }) },
          ]))
          return
        }
        push(agent([
          { kind: "text", text: `Here’s the section I’d add to your website, written from your facts. Anything in [brackets] is a detail only you know: tap the draft to fill it in before it goes live.` },
          { kind: "doc", title: data.title ?? a.topic, meta: "draft · not published", text: data.text, docId, editable: true },
          { kind: "chips", items: [...siteChips("page", { title: data.title ?? a.topic, text: data.text, docId }), { label: "Copy it", action: { type: "copy", text: data.text, done: "Copied." } }] },
        ]))
        return
      }
      case "connect": {
        if (!prefs.current.available[a.platform]) {
          push(userMsg(chip.label), agent([{ kind: "text", text: `Connecting ${PLATFORM_NAME[a.platform]} is coming soon. Until then, tap “Email it to my web person” on any fix and I’ll send them exactly what to change.` }]))
          return
        }
        if (a.platform === "wordpress") return onChip({ label: chip.label, action: { type: "wp-connect", direct: true } }, messageId)
        if (a.platform === "shopify") {
          const formId = mid("shopify")
          pending.current[formId] = { kind: "shopify" }
          push(userMsg(chip.label), agent([
            { kind: "text", text: "What’s your Shopify store address? It ends in .myshopify.com. You’ll find it in Shopify under Settings, then Domains." },
            { kind: "form", formId, fields: [{ name: "shop", label: "Store address", type: "text", placeholder: "yourstore.myshopify.com", required: true }], cta: "Connect Shopify", fine: "Shopify will ask you to approve access. I only get permission to publish blog posts and pages. I can’t see orders or customers." },
          ]))
          return
        }
        window.location.href = `/api/connect/${a.platform}/start`
        return
      }
      case "wp-connect": {
        if (!prefs.current.wpConnected && prefs.current.siteConnected) {
          push(agent([
            { kind: "text", text: `You’re connected to your ${PLATFORM_NAME[prefs.current.platform ?? "webflow"]} site. ✓ Approved posts, pages and page titles go straight there; anything the platform doesn’t let apps change, I email to your web person.` },
            { kind: "chips", items: [{ label: "See or switch the connection", action: { type: "link", href: "/dashboard/settings/website" } }] },
          ]))
          return
        }
        if (!prefs.current.wpConnected && !a.direct) {
          push(agent(platformPickerBlocks(prefs.current.available)))
          return
        }
        setBusy(true)
        const st = await fetch("/api/connect/wp/status").then((r) => r.json()).catch(() => null) as { connected?: boolean; reachable?: boolean; siteUrl?: string; key?: string | null; error?: string } | null
        setBusy(false)
        if (!st || (!st.connected && !st.key)) return fail("I couldn’t check your connection just now. Try again in a minute.")
        if (st.connected && st.reachable) {
          prefs.current.wpConnected = true
          push(agent([
            { kind: "text", text: `I’m connected to ${new URL(st.siteUrl!).hostname}. ✓`, big: true },
            { kind: "text", text: "From now on, “Publish it to my site” puts a fix live straight away, and every change comes with an Undo. Want me to start with the basics?" },
            { kind: "chips", items: [
              { label: "Add my structured facts", action: { type: "wp-push", op: "schema" }, primary: true },
              { label: "Publish my llms.txt", action: { type: "wp-push", op: "llms" } },
              { label: "Let the AI assistants in", action: { type: "wp-push", op: "robots" } },
            ] },
          ]))
          return
        }
        if (st.connected && !st.reachable) {
          push(agent([
            { kind: "text", text: `I can’t reach the plugin on ${st.siteUrl ? new URL(st.siteUrl).hostname : "your site"} right now.` },
            { kind: "text", text: "Nothing changed on your website. A security plugin may be blocking me, or the Alphaa plugin was switched off. Check it’s active under Plugins in WordPress, then try again." },
            { kind: "chips", items: [{ label: "Check again", action: { type: "wp-connect", direct: true }, primary: true }, { label: "Email my web person instead", action: { type: "handoff", what: "schema" } }] },
          ]))
          return
        }
        // The steps live on the website settings page: a button for each, and a live check that
        // turns green the moment the plugin says hello (components/workspace/settings/WordPressConnect).
        push(agent([
          { kind: "text", text: "Connect your WordPress site. About two minutes, once.", big: true },
          { kind: "text", text: "Three short steps with a button for each: download my plugin, add it in WordPress, then tap Connect my site. No key to copy, and I see it the moment your site says hello." },
          { kind: "chips", items: [
            { label: "Show me the steps", action: { type: "link", href: "/dashboard/settings/website?connect=wordpress&from=%2Fdashboard" }, primary: true },
            { label: "Email my web person instead", action: { type: "handoff", what: "schema" } },
          ] },
          { kind: "text", text: "Nothing goes live until you approve it here. Pages are never deleted: Undo moves them to the WordPress Trash. The plugin only counts visitors who arrive from an AI assistant, with no cookies and nothing personal." },
        ]))
        return
      }
      case "wp-push": {
        const text = (a.docId && docEdits.current[a.docId]) || (await savedDraftText(a)) || a.text
        push(userMsg(`Publish ${OP_NAME[a.op]}`))
        setBusy(true)
        const { ok, data } = await post<{ url?: string; changeId?: string; indexed?: boolean; shadowed?: boolean; note?: string }>("/api/connect/wp/push", { op: a.op, title: a.title, text, url: a.url, locationId: a.locationId, draftId: a.draftId })
        setBusy(false)
        // Keep a way to retry: the chip above is spent, and the usual fix (filling in
        // [bracketed] facts) happens in the draft, which the retry re-reads via docEdits.
        if (!ok || !data.url) {
          // Placeholders left: offer to publish without the sentences that need them (one tap),
          // or to fill them in and retry. Never guess the facts.
          const trimmed = text && hasPlaceholders(text) ? withoutPlaceholders(text) : ""
          if (trimmed && !hasPlaceholders(trimmed) && trimmed.length > 200) return push(agent([
            { kind: "text", text: "A few details in this draft are facts only you know, like your city or your guarantee. I left them in [brackets] instead of guessing." },
            { kind: "text", text: "I can publish it without those sentences now, or you can tap the draft, fill them in, and publish the full version." },
            { kind: "chips", items: [
              { label: "Publish without them", action: { ...a, text: trimmed, docId: undefined }, primary: true },
              { label: "I filled them in, publish", action: a },
            ] },
          ]))
          return push(agent([
            { kind: "text", text: friendlyError(data.error, "Your site didn’t accept it. Nothing changed.") },
            { kind: "chips", items: [{ label: "Try publishing again", action: a, primary: true }] },
          ]))
        }
        const blocks: Block[] = [
          // Webflow sites that were never published only take staged CMS items (see connector note).
          ...(/isn’t published yet/.test(data.note ?? "")
            ? [{ kind: "text", text: "Done. It’s saved on your website.", big: true } as Block, { kind: "doc", title: "Goes live at", meta: "on your next site publish", text: data.url } as Block]
            : [{ kind: "text", text: "Done. It’s live on your website.", big: true } as Block, { kind: "doc", title: "Live at", meta: "published", text: data.url } as Block]),
        ]
        if (data.note) blocks.push({ kind: "text", text: data.note })
        if (data.indexed) blocks.push({ kind: "text", text: "I also told Bing it changed, so ChatGPT’s search can pick it up sooner." })
        if (data.shadowed) blocks.push({ kind: "text", text: `Heads-up: your server already has its own ${a.op === "llms" ? "llms.txt" : "robots.txt"} file, and that file wins over mine. Your web person needs to update or remove it. I can email them.` })
        blocks.push({ kind: "chips", items: [
          { label: "Open it", action: { type: "link", href: data.url } },
          ...(data.shadowed ? [{ label: "Email my web person", action: { type: "handoff", what: a.op } } as Chip] : []),
          { label: "Undo", action: { type: "wp-undo", changeId: data.changeId! } },
        ] })
        push(agent(blocks))
        return
      }
      case "wp-undo": {
        push(userMsg("Undo"))
        setBusy(true)
        const { ok, data } = await post("/api/connect/wp/undo", { changeId: a.changeId })
        setBusy(false)
        if (!ok) return fail(friendlyError(data.error, "I couldn’t undo it just now. Nothing else changed. Try again in a minute."))
        const onWp = !/^(webflow|shopify|wix):/.test(a.changeId)
        push(agent([{ kind: "text", text: onWp ? "Undone. Your site is back the way it was. (Pages go to WordPress’s Trash, so you can restore them there too.)" : "Undone. It’s unpublished on your site, and kept as a draft there in case you want it back." }]))
        return
      }
      case "handoff": {
        const text = (a.docId && docEdits.current[a.docId]) || (await savedDraftText(a)) || a.text
        const formId = mid("handoff")
        pending.current[formId] = { kind: "handoff", what: a.what, title: a.title, text, url: a.url }
        push(userMsg(chip.label), agent([
          { kind: "text", text: `I’ll email ${OP_NAME[a.what]} to your web person with exactly where it goes and how to check it. Their replies come to you.` },
          { kind: "form", formId, fields: [{ name: "email", label: "Your web person’s email", type: "email", placeholder: "name@example.com", value: prefs.current.webPersonEmail ?? "", required: true }], cta: "Send it", fine: "I’ll remember this address for next time." },
        ]))
        return
      }
      case "review-ask": {
        const formId = mid("review")
        pending.current[formId] = { kind: "review" }
        push(userMsg(chip.label), agent([
          { kind: "text", text: "Who should I ask? Everyone gets the same friendly note, because Google doesn’t allow asking only happy customers." },
          { kind: "form", formId, fields: [
            { name: "name", label: "Their first name", type: "text", placeholder: "Maria", required: true },
            { name: "contact", label: "Email or mobile number", type: "text", placeholder: "maria@example.com or (555) 123-4567", required: true },
            { name: "consent", label: "They’re a real customer and happy to hear from me.", type: "checkbox", required: true },
          ], cta: "Ask for a review", fine: "Email goes from your business name, and replies come to you. For a mobile number, I write the text and you send it from your phone. I never ask the same person twice." },
        ]))
        return
      }
      case "profile-add":
      case "location-add":
      case "bing-connect": {
        const formId = mid(a.type)
        pending.current[formId] = { kind: a.type === "profile-add" ? "profile" : a.type === "location-add" ? "location" : "bing" }
        const forms: Record<string, Block[]> = {
          "profile-add": [
            { kind: "text", text: "Paste the link to a profile you have: Facebook, Instagram, LinkedIn, Yelp, YouTube, Nextdoor or Google. I’ll check it every week and add it to the details AI reads on your website." },
            { kind: "form", formId, fields: [{ name: "url", label: "Profile link", type: "url", placeholder: "https://www.facebook.com/yourbusiness", required: true }], cta: "Add it" },
          ],
          "location-add": [
            { kind: "text", text: "Tell me about the location. I’ll write its page, add its details for AI to read, and track questions for its city." },
            { kind: "form", formId, fields: [
              { name: "name", label: "Location name", type: "text", placeholder: "Downtown", required: true },
              { name: "street", label: "Street address", type: "text", placeholder: "123 Main St", required: true },
              { name: "city", label: "City", type: "text", placeholder: "Austin", required: true },
              { name: "state", label: "State / province", type: "text", placeholder: "TX" },
              { name: "zip", label: "ZIP / postal code", type: "text", placeholder: "78701" },
              { name: "phone", label: "Phone", type: "tel", placeholder: "(512) 555-0100" },
              { name: "hours", label: "Hours", type: "text", placeholder: "Mon–Fri 8–6, Sat 9–1" },
            ], cta: "Add location" },
          ],
          "bing-connect": [
            { kind: "receipt", title: "Connect Bing Webmaster Tools", sub: "about 3 minutes", items: [
              "Go to bing.com/webmasters and sign in. If your site isn’t there, choose “Import from Google Search Console”. It’s verified instantly.",
              "Click the gear (Settings) → API access → API Key → Generate.",
              "Paste the key below. I only use it to read your Bing numbers and tell Bing about new pages.",
            ] },
            { kind: "form", formId, fields: [{ name: "apiKey", label: "Bing API key", type: "text", placeholder: "Paste your key", required: true }], cta: "Connect Bing" },
          ],
        }
        push(userMsg(chip.label), agent(forms[a.type]))
        return
      }
      case "questions-edit": {
        const r = await fetch("/api/agent/questions").then((x) => x.json()).catch(() => null) as { questions?: string[] } | null
        const formId = mid("questions")
        pending.current[formId] = { kind: "questions" }
        push(userMsg(chip.label), agent([
          { kind: "text", text: "These are the questions I ask the four AIs every week. Change any of them, one per line." },
          { kind: "form", formId, fields: [{ name: "questions", label: "Customer questions", type: "textarea", value: (r?.questions ?? []).join("\n"), required: true }], cta: "Save questions" },
        ]))
        return
      }
      case "tracking-setup": {
        const formId = mid("tracking")
        pending.current[formId] = { kind: "tracking" }
        push(userMsg(chip.label), agent([
          { kind: "text", text: "Paste what you have. One is enough to start, and you can add the other later." },
          { kind: "form", formId, fields: [
            { name: "ga4", label: "Google Analytics Measurement ID", type: "text", placeholder: "G-AB12CD34EF", value: a.ga4 ?? "" },
            { name: "pixel", label: "Meta Pixel ID", type: "text", placeholder: "123456789012345", value: a.pixel ?? "" },
            { name: "events", label: "Count phone taps, email taps and form sends as leads", type: "checkbox", value: "true" },
          ], cta: "Set it up", fine: "Nothing else on your site changes. You can turn it off here any time." },
        ]))
        return
      }
      case "agent-op": {
        if (a.form) {
          const formId = mid("op")
          pending.current[formId] = { kind: "agent-op", endpoint: a.endpoint, body: a.body }
          push(userMsg(chip.label.replace(/^✓ /, "")), agent([
            { kind: "text", text: a.form.text },
            { kind: "form", formId, fields: a.form.fields, cta: a.form.cta, fine: a.form.fine },
          ]))
          return
        }
        if (a.endpoint === "library" && typeof a.body.pick === "string") {
          // Brand library: the owner picks files in Google Drive / Dropbox, then I link them.
          const source = a.body.pick === "drive" ? "drive" : "dropbox"
          // Closing the picker leaves the panel's buttons usable (a fresh copy of the panel).
          const redraw = () => fetch("/api/agent/library").then((r) => (r.ok ? r.json() : null)).then((d: { messages?: Message[] } | null) => { if (d?.messages) swapIn(d.messages) }).catch(() => null)
          let files
          try {
            files = source === "drive" ? await pickFromDrive() : await pickFromDropbox(String(a.body.key ?? ""))
          } catch (err) {
            if (err instanceof NeedsConnect) { window.location.href = err.href; return }
            void redraw()
            return fail(err instanceof Error ? err.message : "The picker didn’t open. Try again.")
          }
          if (!files.length) return void redraw()
          push(userMsg(`Add ${files.length === 1 ? files[0].name : `${files.length} files`} from ${source === "drive" ? "Google Drive" : "Dropbox"}`), agent([{ kind: "text", text: "Reading them now." }, { kind: "steps", items: ["Making previews and tagging your photos"], done: 0 }], "lib-reading"))
          const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/library", { op: "add", source, files: JSON.stringify(files) })
          setMessages((prev) => prev.filter((m) => base(m.id) !== "lib-reading"))
          if (!ok) return fail(friendlyError(data.error, "That didn’t go through. Try again."))
          swapIn(data.messages ?? [])
          return
        }
        // "Auto-approve and post": the warning opens in the page first (components/agent/AutoApproveModal).
        if (a.endpoint === "autopilot" && a.body.op === "auto_open") return openAutoApprove()
        if (a.endpoint !== "setup") push(userMsg(chip.label.replace(/^✓ /, "")))
        if (a.endpoint === "voice" && a.body.op === "learn") return runTask("voice")
        const { ok, data } = await post<{ messages?: Message[]; needsConsent?: boolean; key?: "posts" | "reviews" | "social"; value?: string; on?: boolean }>(`/api/agent/${a.endpoint}`, a.body)
        if (!ok && data.needsConsent) {
          setMessages((prev) => prev.slice(0, -1)) // the owner's choice isn't saved until they accept
          return openAutoApprove({ key: data.key, value: data.value })
        }
        if (!ok) return fail(friendlyError(data.error, "That didn’t save. Try again."))
        if (typeof data.on === "boolean") window.dispatchEvent(new CustomEvent<AutoApproveChangedDetail>(AUTO_APPROVE_CHANGED, { detail: { on: data.on } }))
        swapIn(data.messages ?? [])
        return
      }
      case "tracking-off": {
        push(userMsg(chip.label))
        const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/tracking", { op: "off" })
        if (!ok) return fail(friendlyError(data.error, "That didn’t go through. Try again."))
        push(agent([{ kind: "text", text: "Done. The tracking I set up is off from the next page load." }]))
        return
      }
      case "questions-run": {
        push(userMsg(chip.label))
        const { ok, data } = await post("/api/agent/questions")
        if (!ok) return fail(friendlyError(data.error, "I couldn’t start that just now. Try again in a minute."))
        push(agent([{ kind: "text", text: "Asking all four AIs every question now. It takes a few minutes. The results will be here when you come back." }]))
        return
      }
      case "setting": {
        const { ok, data } = await post<{ needsConsent?: boolean }>("/api/agent/settings", { [a.key]: a.value })
        if (!ok && data.needsConsent) return openAutoApprove({ key: "posts", value: "auto" })
        if (!ok) return fail(friendlyError(data.error, "That didn’t save. Try again."))
        push(userMsg(chip.label), agent([{ kind: "text", text: a.done }]))
        return
      }
      case "chat-confirm": {
        // The chat's "Post it now?" / "Remember this?": the signed action runs on this tap only,
        // through the same checks as the page buttons (POST /api/agent/chat/confirm).
        push(userMsg(chip.label.replace(/\?$/, "")))
        setBusy(true)
        const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/chat/confirm", { t: a.token })
        setBusy(false)
        if (!ok) return fail(friendlyError(data.error, "That didn’t go through. Nothing was sent."))
        push(...(data.messages ?? []).map((m) => ({ ...m, id: mid("a") })))
        router.refresh()
        return
      }
      case "say":
        push(userMsg(chip.label), agent([{ kind: "text", text: a.text }]))
        return
      case "ask":
        return send(a.text)
      case "live":
        return liveCheck(a.question)
      case "dismiss":
        setMessages((prev) => prev.filter((m) => m.id !== messageId))
        return
      case "review-draft": {
        push(userMsg("Draft a reply"))
        setBusy(true)
        const { ok, data } = await post<{ reply?: string }>(`/api/gbp/reviews/${a.reviewId}/reply`, { action: "generate" })
        setBusy(false)
        if (!ok || !data.reply) return fail(friendlyError(data.error, "I couldn’t write a draft just now. Try again in a minute."))
        const docId = `reply-${a.reviewId}`
        push(agent([
          { kind: "text", text: "Here’s what I’d say:" },
          { kind: "doc", title: "Your reply · Google", meta: "draft", text: data.reply, docId, editable: true },
          { kind: "chips", items: [{ label: "Approve", action: { type: "review-post", reviewId: a.reviewId, text: data.reply, docId }, primary: true }, { label: "Skip", action: { type: "dismiss" } }] },
        ]))
        return
      }
      case "review-post": {
        const text = (a.docId && docEdits.current[a.docId]) || a.text
        push(userMsg("Post it"))
        setBusy(true)
        const { ok, data } = await post(`/api/gbp/reviews/${a.reviewId}/reply`, { action: "post", text })
        setBusy(false)
        if (!ok) return fail(friendlyError(data.error, "Google didn’t accept the reply. Nothing was posted."))
        push(agent([{ kind: "text", text: "Posted. It’s live on your Google listing." }]))
        setMessages((prev) => prev.filter((m) => m.id !== `review-${a.reviewId}`))
        return
      }
      case "post-publish": {
        push(userMsg("Post it"))
        setBusy(true)
        const { ok, data } = await post(`/api/gbp/posts/${a.postId}/publish`)
        setBusy(false)
        if (!ok) return fail(friendlyError(data.error, "Google didn’t accept the post. Nothing was published."))
        push(agent([{ kind: "text", text: "Published to your Google listing." }]))
        return
      }
      case "post-delete": {
        push(userMsg("Delete it"))
        await fetch(`/api/gbp/posts/${a.postId}`, { method: "DELETE" })
        push(agent([{ kind: "text", text: "Deleted. I’ll write a different one next time." }]))
        return
      }
    }
  }

  async function onForm(formId: string, values: Record<string, string | boolean>): Promise<string | null> {
    const p = pending.current[formId]
    if (!p) return "This form expired. Tap the button again."
    if (p.kind === "handoff") {
      const email = String(values.email ?? "").trim()
      const { ok, data } = await post("/api/agent/handoff", { what: p.what, email, title: p.title, text: p.text, url: p.url })
      if (!ok) return friendlyError(data.error, "It didn’t send. Try again.")
      prefs.current.webPersonEmail = email
      push(agent([{ kind: "text", text: `Sent to ${email}. Their reply comes straight to you, and I’ll check your website again next week to confirm it’s live.` }]))
      return null
    }
    if (p.kind === "shopify") {
      const shop = String(values.shop ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
      const full = shop.includes(".") ? shop : `${shop}.myshopify.com`
      if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(full)) return "That should look like yourstore.myshopify.com."
      window.location.href = `/api/connect/shopify/start?shop=${encodeURIComponent(full)}`
      return null
    }
    if (p.kind === "profile") {
      const { ok, data } = await post("/api/agent/settings", { profileUrl: String(values.url ?? "").trim() })
      if (!ok) return friendlyError(data.error, "That link didn’t work. Paste the profile’s full address, starting with https://.")
      push(agent([{ kind: "text", text: "Added. I’ll check it with the rest every week, and include it the next time I update the details AI reads on your website." }]))
      return null
    }
    if (p.kind === "location") {
      const { ok, data } = await post<{ location?: { id: string; city: string }; upgrade?: boolean }>("/api/agent/locations", values)
      if (!ok) {
        if (data.upgrade) push(agent([{ kind: "text", text: data.error ?? "" }, { kind: "chips", items: [{ label: "See plans", action: { type: "link", href: "/dashboard/upgrade" }, primary: true }] }]))
        return data.upgrade ? null : friendlyError(data.error, "That didn’t save. Nothing changed. Try again.")
      }
      const loc = data.location!
      push(agent([
        { kind: "text", text: `Added your ${loc.city} location. I’ll add questions for ${loc.city} to my weekly checks.` },
        { kind: "chips", items: [{ label: `Write the ${loc.city} page`, action: { type: "draft", topic: `${loc.city} location page`, mode: "location", locationId: loc.id }, primary: true }] },
      ]))
      return null
    }
    if (p.kind === "bing") {
      const { ok, data } = await post<{ site?: string; summary?: unknown }>("/api/agent/bing", { apiKey: String(values.apiKey ?? "").trim() })
      if (!ok) return friendlyError(data.error, "Bing didn’t accept that. Nothing changed. Copy the key again from Bing Webmaster Tools and try once more.")
      push(agent([{ kind: "text", text: `Connected to Bing for ${data.site}. ✓` }]))
      if (data.summary) push(...bingMessages(data.summary as never).map((m) => ({ ...m, id: mid(m.id) })))
      return null
    }
    if (p.kind === "agent-op") {
      const { ok, data } = await post<{ messages?: Message[] }>(`/api/agent/${p.endpoint}`, { ...p.body, ...values })
      if (!ok) return friendlyError(data.error, "That didn’t save. Nothing changed. Try again.")
      delete pending.current[formId]
      swapIn(data.messages ?? [])
      return null
    }
    if (p.kind === "tracking") {
      const { ok, data } = await post<{ messages?: Message[] }>("/api/agent/tracking", { op: "save", ga4: String(values.ga4 ?? "").trim(), pixel: String(values.pixel ?? "").trim(), events: values.events === true })
      if (!ok) return friendlyError(data.error, "That didn’t save. Nothing changed. Try again.")
      push(...(data.messages ?? []).map((m) => ({ ...m, id: mid(m.id) })))
      return null
    }
    if (p.kind === "questions") {
      const list = String(values.questions ?? "").split("\n").map((q) => q.trim()).filter(Boolean)
      const r = await fetch("/api/agent/questions", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questions: list }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) return friendlyError(data.error, "Those didn’t save. Nothing changed. Try again.")
      push(agent([{ kind: "text", text: `Saved ${list.length} questions. I’ll ask them in my next weekly check.` }, { kind: "chips", items: [{ label: "Ask them now", action: { type: "questions-run" }, primary: true }] }]))
      return null
    }
    if (p.kind === "review-link") {
      const { ok, data } = await post("/api/agent/settings", { reviewLink: String(values.link ?? "").trim() })
      if (!ok) return friendlyError(data.error, "That doesn’t look like a link. Paste the full address, starting with https://.")
      push(agent([{ kind: "text", text: "Got it. Now I can ask customers for reviews." }, { kind: "chips", items: [{ label: "Ask a customer for a review", action: { type: "review-ask" }, primary: true }] }]))
      return null
    }
    const { ok, data } = await post<{ via?: "email" | "sms"; smsHref?: string; message?: string; needLink?: boolean }>("/api/agent/review-request", { name: values.name, contact: values.contact, consent: values.consent === true })
    if (data.needLink) {
      const fid = mid("revlink")
      pending.current[fid] = { kind: "review-link" }
      push(agent([
        { kind: "text", text: "I need your Google review link first. Connect Google and I’ll fetch it, or paste it here. You’ll find it on your Google listing under “Ask for reviews”." },
        { kind: "form", formId: fid, fields: [{ name: "link", label: "Your Google review link", type: "url", placeholder: "https://g.page/r/…", required: true }], cta: "Save it" },
      ]))
      return null
    }
    if (!ok) return friendlyError(data.error, "That didn’t work. Try again.")
    const first = String(values.name).split(/\s+/)[0]
    if (data.via === "sms" && data.smsHref) {
      push(agent([
        { kind: "text", text: `Here’s the text for ${first}. It comes from your own number, so they know it’s you.` },
        { kind: "doc", title: `Text to ${first}`, meta: "ready to send", text: data.message ?? "" },
        { kind: "chips", items: [
          { label: "Open in Messages", action: { type: "link", href: data.smsHref }, primary: true },
          { label: "Copy it", action: { type: "copy", text: data.message ?? "", done: "Copied." } },
          { label: "Ask someone else", action: { type: "review-ask" } },
        ] },
      ]))
    } else {
      push(agent([{ kind: "text", text: `Sent. ${first} will get a short note from your business with your review link. Replies come to you.` }, { kind: "chips", items: [{ label: "Ask someone else", action: { type: "review-ask" }, primary: true }] }]))
    }
    return null
  }

  // Bring a topic's thread into this conversation instead of opening a page.
  async function pullThread(topic: string, label: string) {
    setFollowNew(true)
    if (label) push(userMsg(label)) // no label: arrived by link, the owner didn't ask anything
    setBusy(true)
    const res = await fetch(`/api/agent/thread?topic=${encodeURIComponent(topic)}`).catch(() => null)
    const data = res?.ok ? ((await res.json().catch(() => null)) as { messages?: Message[]; autorun?: Task[] } | null) : null
    setBusy(false)
    if (!data?.messages) return fail("I couldn’t pull that up just now. Ask me again in a moment.")
    // The setup card has its own slot at the top.
    if (topic === "setup") { setSetupMsgs(data.messages); setSetupOpen(true); document.querySelector(".ag-scroll")?.scrollTo({ top: 0, behavior: "smooth" }); return }
    // Thread message ids are stable per topic; suffix them so a second pull doesn't collide.
    const n = Date.now().toString(36)
    push(...data.messages.map((m) => ({ ...m, id: `${m.id}~${n}` })))
    for (const t of data.autorun ?? []) await runTask(t)
  }

  // Auto-approve turned on/off in the modal or header: redraw the "What I do without asking" thread
  // if it's open, else just say what changed.
  useEffect(() => {
    const on = (e: Event) => {
      const msgs = (e as CustomEvent<AutoApproveChangedDetail>).detail?.messages
      if (!msgs?.length) return
      setFollowNew(true)
      setMessages((prev) => {
        const open = prev.some((m) => m.id.split("~")[0] === "ap-intro")
        if (!open) return [...prev, msgs[0]]
        const ids = new Set(msgs.map((m) => m.id))
        const n = Date.now().toString(36)
        return [...prev.filter((m) => !ids.has(m.id.split("~")[0])), ...msgs.map((m) => ({ ...m, id: `${m.id}~${n}` }))]
      })
    }
    window.addEventListener(AUTO_APPROVE_CHANGED, on)
    return () => window.removeEventListener(AUTO_APPROVE_CHANGED, on)
  }, [])

  // Asks from the Memory panel, and ?ask=<topic> when arriving from another page.
  useEffect(() => {
    const onAsk = (e: Event) => { const d = (e as CustomEvent<AskDetail>).detail; if (d) void pullThread(d.topic, d.label) }
    window.addEventListener(ASK_EVENT, onAsk)
    const fromUrl = new URLSearchParams(window.location.search).get("ask")
    if (fromUrl) {
      void pullThread(fromUrl, "")
      router.replace(window.location.pathname)
    }
    return () => window.removeEventListener(ASK_EVENT, onAsk)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Workspace pages drive this chat (lib/workspace/events.ts): run one of my own chips, send a
  // message as the owner, or drop messages in (e.g. the result of a website connect).
  const actions = useRef({ onChip, send, push })
  actions.current = { onChip, send, push }
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<AgentEventDetail>).detail
      if (!d) return
      if (d.push?.length) { setFollowNew(true); actions.current.push(...d.push) }
      if (d.chip) void actions.current.onChip(d.chip, "")
      if (d.say) void actions.current.send(d.say)
    }
    window.addEventListener(AGENT_EVENT, on)
    return () => window.removeEventListener(AGENT_EVENT, on)
  }, [])

  // ── Run my week ─────────────────────────────────────────────────────────
  async function runWeek(spoken = false) {
    setFollowNew(true)
    const { ok, data } = await post<{ id?: string; again?: boolean; upgrade?: boolean }>("/api/agent/week")
    if (!ok || !data.id) {
      if (data.upgrade) return push(agent([{ kind: "text", text: data.error ?? "" }, { kind: "chips", items: [{ label: "See plans", action: { type: "link", href: "/dashboard/upgrade" }, primary: true }] }]))
      return fail(friendlyError(data.error, "I couldn’t start that just now. Try again in a minute."))
    }
    const id = data.id
    push(weekRunningMessage(null, id))
    if (spoken) speak("On it. I’m running your marketing for the week. I’ll show you every step.")
    for (let i = 0; i < 240; i++) {
      const r = await fetch(`/api/agent/week?id=${id}`).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { run?: WeekRun } | null
      const run = r?.run
      if (run && run.status !== "running") {
        swapIn(weekDoneMessages(run, id, (op, extra) => siteChips(op, extra), !!data.again))
        if (spoken && run.spoken) speak(run.spoken)
        return
      }
      if (run) setMessages((prev) => prev.map((m) => (base(m.id) === `week-${id}` ? { ...weekRunningMessage(run, id), id: m.id } : m)))
      await new Promise((res) => setTimeout(res, 2500))
    }
    fail("This is taking longer than usual. I’ll keep going; check back in a few minutes.")
  }

  // ── Talk to Alphaa ────────────────────────────────────────────────────────
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState("")
  const rec = useRef<Recognition | null>(null)
  const [canTalk, setCanTalk] = useState(false)
  useEffect(() => { setCanTalk(!!recognizer()) }, [])
  function talk() {
    if (listening) { rec.current?.stop(); return }
    const r = recognizer()
    if (!r) return
    rec.current = r
    r.lang = navigator.language || "en-US"
    r.interimResults = true
    r.continuous = false
    let final = ""
    r.onresult = (e) => {
      let interim = ""
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) final += res[0].transcript
        else interim += res[0].transcript
      }
      setHeard((final + interim).replace(WAKE_RE, ""))
    }
    r.onerror = (e) => { if (e.error === "not-allowed") fail("I can’t hear you: your browser blocked the microphone. Allow it in the address bar and tap the mic again.") }
    r.onend = () => {
      setListening(false)
      setHeard("")
      const said = final.replace(WAKE_RE, "").trim()
      if (said) void send(said, true)
    }
    setListening(true)
    r.start()
  }

  async function send(text?: string, spoken = false) {
    const q = (text ?? input).trim()
    if (!q) return
    if (WEEK_RE.test(q)) {
      setInput("")
      push(userMsg(q))
      return runWeek(spoken)
    }
    setFollowNew(true)
    setInput("")
    push(userMsg(q))
    setBusy(true)
    // The reply streams in (newline-delimited events, lib/chat/agent.ts ChatEvent): my words as I
    // write them, a status line while a tool works, then the cards and buttons each tool returns.
    const res = await fetch("/api/agent/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q, page: current }) }).catch(() => null)
    if (!res?.ok || !res.body || !(res.headers.get("content-type") ?? "").includes("ndjson")) {
      const data = (await res?.json().catch(() => ({}))) as { error?: string } | undefined
      setBusy(false)
      return fail(friendlyError(data?.error, "I didn’t get an answer that time. Ask me once more."))
    }
    const id = mid("a")
    const live: Block[] = []
    let status: string | null = null
    let open = false
    let said = ""
    let shown = false
    const draw = () => {
      // One text block per paragraph, like the rest of the feed; the status line sits last while a tool works.
      const blocks: Block[] = live.flatMap((b): Block[] => (b.kind === "text" ? b.text.split(/\n{2,}/).filter((t) => t.trim()).map((text) => ({ kind: "text" as const, text })) : [b]))
      if (status) blocks.push({ kind: "steps", items: [status], done: 0 })
      if (!blocks.length) return
      if (!shown) { shown = true; setBusy(false); setMessages((prev) => [...prev, { id, role: "agent", blocks }]) }
      else setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, blocks } : m)))
    }
    type Ev = { t: "text"; d: string; n?: boolean } | { t: "status"; s: string } | { t: "blocks"; b: Block[] } | { t: "done" } | { t: "error"; error: string }
    let failed: string | null = null
    const onEvent = (e: Ev) => {
      if (e.t === "text") {
        const last = live[live.length - 1]
        if (open && !e.n && last?.kind === "text") last.text += e.d
        else { live.push({ kind: "text", text: e.d }); open = true }
        said += `${e.n && said ? " " : ""}${e.d}`
        status = null
      } else if (e.t === "status") status = e.s
      else if (e.t === "blocks") { live.push(...e.b); open = false; status = null }
      else if (e.t === "error") failed = e.error
      else status = null
      draw()
    }
    try {
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ""
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        let nl: number
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim()
          buf = buf.slice(nl + 1)
          if (!line) continue
          try { onEvent(JSON.parse(line) as Ev) } catch { /* a broken line: skip it */ }
        }
      }
    } catch {
      failed = failed ?? "I lost the connection for a moment. Nothing changed. Ask me once more."
    }
    status = null
    draw()
    setBusy(false)
    if (failed) return fail(friendlyError(failed, "I didn’t get an answer that time. Ask me once more."))
    if (!shown) return fail("I didn’t get an answer that time. Ask me once more.")
    if (spoken && said) speak(said)
  }

  return (
    <>
      <div className="ag-scroll">
        {setupOpen && setupMsgs.length > 0 && (
          <AgentFeed messages={setupMsgs} animate="stagger" busy={false} onChip={onChip} onForm={onForm} onDocEdit={() => {}} autoScroll={false} />
        )}
        {status && (
          <div className="ag-status" aria-live="polite">
            <span className={`ag-dot ${busy ? "ag-dot--live" : "ag-dot--ok"}`} />
            {busy ? (
              <b>Working on it…</b>
            ) : (
              <span>
                {status.last ? <>Last: <b>{status.last.title}</b> · {when(status.last.at)}</> : <b>Setting up your first pass</b>}
                <span className="ag-status__next">Next AI check {when(status.next, true)}</span>
              </span>
            )}
          </div>
        )}
        <AgentFeed
          messages={why ? messages : messages.filter((m) => !detailIds.current.has(m.id))}
          animate="stagger"
          busy={busy}
          onChip={onChip}
          onForm={onForm}
          onDocEdit={(id, t) => { docEdits.current[id] = t }}
          autoScroll={followNew}
        />
      </div>
      {/* The agent finds and fixes things on its own; questions are a quiet
          side door, not the main control. */}
      {listening && <div className="ag-heard" aria-live="polite">{heard || "Listening… try “Run my marketing for this week”"}</div>}
      <div className="ag-bar">
        {canTalk && (
          <button type="button" className={`ag-mic ${listening ? "ag-mic--on" : ""}`} onClick={talk} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Talk to Alphaa"} title="Talk to Alphaa">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v5" /></svg>
          </button>
        )}
        {asking ? (
          <Composer id="agent-input" inputRef={inputRef} placeholder="Ask me anything, or “run my marketing for this week”" value={input} onChange={setInput} onSubmit={() => send()} disabled={busy} />
        ) : (
          <>
            <button type="button" className="ag-weekbtn" onClick={() => { push(userMsg("Run my marketing for this week")); void runWeek() }}>Run my marketing for this week</button>
            <button type="button" className="ag-askdoor" onClick={() => { setAsking(true); setTimeout(() => inputRef.current?.focus(), 0) }}>Ask me something</button>
          </>
        )}
      </div>
    </>
  )
}
