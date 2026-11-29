"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { Block, Chip, Message } from "@/lib/agent/types"
import {
  AnswerBlock, ChipsBlock, CtaBlock, DiffBlock, DocBlock, EmailBlock, FormBlock, LogBlock, ReceiptBlock,
  SourcesBlock, StatBlock, StepsBlock, TextBlock, Typing, VerdictsBlock,
  PlatformsBlock,
} from "./blocks"

export type Animate = "type" | "stagger" | "none"

type Cursor = { m: number; b: number; pause: boolean }

/**
 * Plays a list of agent/user messages the way a chat client does: one block
 * at a time, text typed out, a typing indicator between agent turns. New
 * messages appended later keep playing from where the cursor is.
 */
export function AgentFeed({
  messages,
  animate = "stagger",
  busy = false,
  onChip,
  onEmail,
  onForm,
  onDocEdit,
  onSettled,
  autoScroll = true,
  holdAt,
}: {
  messages: Message[]
  animate?: Animate
  busy?: boolean
  onChip: (chip: Chip, messageId: string) => void | Promise<void>
  onEmail?: (email: string, optIn?: boolean, firstName?: string) => Promise<string | null>
  onForm?: (formId: string, values: Record<string, string | boolean>) => Promise<string | null>
  onDocEdit?: (docId: string, text: string) => void
  onSettled?: () => void
  /** false for embedded demos that must not move the page. "follow" (public /start): the page
   *  follows the newest line only while the reader is at the bottom; scrolling up lets go. */
  autoScroll?: boolean | "follow"
  /** With "follow": when this message appears it is put at the top of the screen and the page
   *  stops following, so the headline result isn't scrolled past. The reader scrolls on. */
  holdAt?: string
}) {
  const [cursor, setCursor] = useState<Cursor>(() =>
    animate === "none" ? { m: Number.MAX_SAFE_INTEGER, b: 0, pause: false } : { m: 0, b: 0, pause: true }
  )
  const [picked, setPicked] = useState<Record<string, boolean>>({})
  const endRef = useRef<HTMLDivElement>(null)
  const settledFor = useRef(-1)
  // The dashboard opens at the top like a briefing; only chat-style surfaces
  // and messages added after load pull the view down to the newest turn.
  const initialCount = useRef(messages.length)

  const advance = useCallback(() => {
    setCursor((c) => {
      const msg = messages[c.m]
      if (!msg) return c
      if (c.b + 1 < msg.blocks.length) return { m: c.m, b: c.b + 1, pause: false }
      return { m: c.m + 1, b: 0, pause: true }
    })
  }, [messages])

  // Between messages: brief pause (typing dots before an agent turn).
  useEffect(() => {
    if (!cursor.pause) return
    const msg = messages[cursor.m]
    if (!msg) return
    if (msg.role === "user") {
      setCursor({ m: cursor.m + 1, b: 0, pause: true })
      return
    }
    const ms = animate === "type" ? 650 : animate === "stagger" ? 120 : 0
    const id = window.setTimeout(() => setCursor({ m: cursor.m, b: 0, pause: false }), ms)
    return () => window.clearTimeout(id)
  }, [cursor, messages, animate])

  // Everything except a typed-out text block reveals, then auto-advances.
  useEffect(() => {
    if (cursor.pause) return
    const msg = messages[cursor.m]
    const block = msg?.blocks[cursor.b]
    if (!msg) return
    // A message can lose blocks while it plays (its form is answered, its email ask is removed):
    // step past the gap instead of waiting forever on a block that is gone.
    if (!block) return advance()
    if (block.kind === "text" && animate === "type") return
    const ms = animate === "type" ? 420 : animate === "stagger" ? 90 : 0
    const id = window.setTimeout(advance, ms)
    return () => window.clearTimeout(id)
  }, [cursor, messages, animate, advance])

  // Tell the parent when everything currently queued has played.
  useEffect(() => {
    if (cursor.m >= messages.length && settledFor.current !== messages.length) {
      settledFor.current = messages.length
      onSettled?.()
    }
  }, [cursor, messages.length, onSettled])

  // "follow": pinned = the reader is at the bottom (or hasn't scrolled yet). Scrolling up unpins;
  // scrolling back to the bottom by hand pins again. The page's own smooth scroll only moves
  // down and isn't a touch, wheel or key, so it never changes the pin.
  const pinned = useRef(true)
  const held = useRef(false)
  const feedRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (autoScroll !== "follow") return
    let last = window.scrollY
    let touched = 0
    const onInput = () => { touched = Date.now() }
    const onScroll = () => {
      const y = window.scrollY
      const byHand = Date.now() - touched < 1500
      if (y < last - 4) pinned.current = false
      else if (byHand && window.innerHeight + y >= document.documentElement.scrollHeight - 180) pinned.current = true
      last = y
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("wheel", onInput, { passive: true })
    window.addEventListener("touchmove", onInput, { passive: true })
    window.addEventListener("keydown", onInput)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("wheel", onInput)
      window.removeEventListener("touchmove", onInput)
      window.removeEventListener("keydown", onInput)
    }
  }, [autoScroll])

  useEffect(() => {
    if (!autoScroll) return
    if (animate !== "type" && messages.length <= initialCount.current && !busy) return
    if (autoScroll === "follow") {
      if (holdAt && !held.current && !cursor.pause && messages[cursor.m]?.id === holdAt) {
        const el = feedRef.current?.querySelector<HTMLElement>(`[data-mid="${holdAt}"]`)
        if (el) {
          held.current = true
          pinned.current = false
          el.scrollIntoView({ block: "start", behavior: "smooth" })
          // Where smooth scrolling is off or cut short, land there anyway (unless the reader moved).
          const y0 = window.scrollY
          window.setTimeout(() => {
            if (Math.abs(window.scrollY - y0) < 4 && el.getBoundingClientRect().top > 80) el.scrollIntoView({ block: "start" })
          }, 700)
          return
        }
      }
      if (!pinned.current) return
    }
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" })
  }, [cursor, busy, messages, animate, autoScroll, holdAt])

  function pick(chip: Chip, msgId: string) {
    // Copying or opening a link doesn't use up the other choices in the message.
    if (chip.action.type !== "copy" && chip.action.type !== "link" && chip.action.type !== "growth-waitlist") setPicked((p) => ({ ...p, [msgId]: true }))
    void onChip(chip, msgId)
  }

  function renderBlock(msg: Message, block: Block, j: number, typing: boolean) {
    const key = `${msg.id}-${j}`
    switch (block.kind) {
      case "text":
        return <TextBlock key={key} text={block.text} big={block.big} typing={typing} onDone={typing ? advance : undefined} />
      case "steps":
        return <StepsBlock key={key} items={block.items} done={block.done} ticker={block.ticker} />
      case "verdicts":
        return <VerdictsBlock key={key} items={block.items} />
      case "answer":
        return <AnswerBlock key={key} {...block} />
      case "sources":
        return <SourcesBlock key={key} items={block.items} title={block.title} collapseOk={block.collapseOk} limit={block.limit} fold={block.fold} />
      case "stat":
        return <StatBlock key={key} value={block.value} label={block.label} />
      case "doc":
        return <DocBlock key={key} b={block} onEdit={onDocEdit} />
      case "diff":
        return <DiffBlock key={key} {...block} />
      case "receipt":
        return <ReceiptBlock key={key} {...block} />
      case "log":
        return <LogBlock key={key} {...block} />
      case "chips":
        return <ChipsBlock key={key} items={block.items} disabled={!!picked[msg.id]} onPick={(c) => pick(c, msg.id)} />
      case "email":
        return onEmail ? <EmailBlock key={key} b={block} onSubmit={onEmail} /> : null
      case "cta":
        return <CtaBlock key={key} chip={block.chip} sub={block.sub} onPick={(c) => pick(c, msg.id)} />
      case "form":
        return onForm ? <FormBlock key={key} b={block} onSubmit={onForm} /> : null
      case "platforms":
        return <PlatformsBlock key={key} items={block.items} disabled={!!picked[msg.id]} onPick={(c) => pick(c, msg.id)} />
      case "divider":
        return null
    }
  }

  const showTyping = busy && cursor.m >= messages.length

  return (
    <div className="ag-feed" aria-live="polite" ref={feedRef}>
      {messages.map((msg, i) => {
        if (i > cursor.m) return null
        if (i === cursor.m && cursor.pause) return null
        const isCurrent = i === cursor.m
        const dividers = msg.blocks.filter((b) => b.kind === "divider") as Extract<Block, { kind: "divider" }>[]
        const body = msg.blocks.map((b, j) => {
          if (isCurrent && j > cursor.b) return null
          return renderBlock(msg, b, j, animate === "type" && isCurrent && j === cursor.b)
        })
        return (
          <div key={msg.id} style={{ display: "contents" }}>
            {dividers.map((d, k) => (
              <div key={`${msg.id}-d${k}`} className="ag-divider">
                {d.text}
              </div>
            ))}
            {msg.blocks.length > dividers.length && (
              <div className={`ag-msg ${msg.role === "user" ? "ag-msg--user" : ""}`} data-mid={msg.id}>
                <div className={`ag-msg__av${msg.role === "user" ? "" : " ag-msg__av--orb"}`} aria-hidden={msg.role !== "user"}>{msg.role === "user" ? "you" : null}</div>
                <div className="ag-msg__body">{body}</div>
              </div>
            )}
          </div>
        )
      })}
      {(showTyping || (cursor.pause && cursor.m < messages.length && messages[cursor.m]?.role === "agent" && animate === "type")) && <Typing />}
      <div ref={endRef} style={{ scrollMarginBottom: 140 }} />
    </div>
  )
}

export function Composer({
  placeholder,
  value,
  onChange,
  onSubmit,
  disabled,
  inputRef,
  id = "ag-composer-input",
}: {
  placeholder: string
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  disabled?: boolean
  inputRef?: React.RefObject<HTMLInputElement>
  id?: string
}) {
  return (
    <form
      className="ag-composer"
      onSubmit={(e) => {
        e.preventDefault()
        if (!disabled && value.trim()) onSubmit()
      }}
    >
      <input
        id={id}
        ref={inputRef}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        autoComplete="off"
        aria-label={placeholder}
      />
      <button type="submit" aria-label="Send" disabled={disabled || !value.trim()}>
        ↑
      </button>
    </form>
  )
}
