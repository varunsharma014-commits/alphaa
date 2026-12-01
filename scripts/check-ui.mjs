#!/usr/bin/env node
// UI acceptance check for workspace pages (package 0, 2026-11-28).
// Usage: node scripts/check-ui.mjs <file> [file…]     (exit 1 when something is found)
// Flags retired components/styles, solid black status, owner-copy dashes and third-person "we/us/alphaa"
// in JSX text and string literals, plus the retired copy terms (CLAUDE.md "Copy glossary") and raw error strings.
// It is a helper, not a parser: read each hit before changing it.
import { readFileSync } from "node:fs"

const RULES = [
  { re: /\b(DsCard|StatBox|StatusPill|AutopilotBar|GlassCard|OrangePillButton|SectionDivider)\b/, why: "retired component: use the ds equivalent (PageHeader, StatTile, Pill, EmptyState…)" },
  { re: /["'`\s](apv-[\w-]+|ag-btn[\w-]*)/, why: "older apv-/ag-btn styles inside a workspace page" },
  { re: /background:\s*["']?#000\b|--ds-accent/, why: "solid black: status = Pill, action = Button variant=primary" },
  { re: /window\.confirm\(|\bconfirm\(\s*["'`]/, why: "native confirm(): use useConfirm() / ConfirmSheet" },
  { re: />[^<{]*\s[—–]\s[^<]*<|["'`][^"'`\n]*\s[—–]\s[^"'`\n]*["'`]/, why: "dash as punctuation in owner copy" },
  { re: /["'`>][^"'`<\n]*\b(we|We|us)\b(?! (?:the|a) |’ll connect your accounts)[^"'`<\n]*["'`<]/, why: "third-person we/us in owner copy (the agent speaks as I)" },
  { re: /["'`>][^"'`<\n]*\b[Aa]lphaa (is|will|publishes|sends|checks|writes|pulls|keeps)\b/, why: "third-person 'Alphaa does…' (the agent speaks as I)" },
  { re: /Loading…|Loading\.\.\./, why: "loading text: use <Skeleton>" },
  // Voice guide (docs/voice-guide.md rule 1 and 3): momentum, never emptiness; never a worse path before the button.
  { re: /["'`>][^"'`<\n]*(Not connected(\.| yet)|None connected|Nothing connected yet|Not chosen yet|No plan yet|I haven’t checked your|instead of publishing myself)/, why: "voice guide: say what is ready to happen and what the next tap does (docs/voice-guide.md)" },
  { re: /style=\{\{[^}]*fontSize:\s*1[0-9](\.5)?\b/, why: "hand-set font size: use the --x-fs-* tokens or a ds component" },
  // Copy glossary (CLAUDE.md "Copy glossary", language audit 2026-11-30): one name per thing.
  { re: /["'`>][^"'`<\n]*\b[Aa]uto-(approve|publish)\b/, why: "retired term: say Autopilot (capital A, only for the publish-without-asking switch)" },
  { re: /["'`>][^"'`<\n]*\b(GMB|GBP(?! ?\d)|Google profile|Google My Business)\b/, why: "retired term: say Google listing" },
  { re: /["'`>][^"'`<\n]*Google Business Profile(?! listing| API|”|\))/, why: "say Google listing (a public SEO page may say “Google Business Profile listing” on first mention; the connect step may name it once)" },
  { re: /["'`>][^"'`<\n]*Google (listing )?updates?\b/, why: "retired term: say Google post" },
  { re: /["'`>][^"'`<\n]*\b(AI engines?|search bots|AI crawlers)\b/, why: "say the four AIs (ChatGPT, Gemini, Claude, Perplexity) or AI assistants" },
  { re: /["'`>][^"'`<\n]*\b(free scan|visibility scan|AI Visibility Scan)\b/, why: "retired term: say free AI check" },
  { re: /["'`>][^"'`<\n]*\b(recommend(s|ed|ing)? you|AIs recommend)\b/, why: "I measure whether an AI NAMES the business: say name / names you" },
  { re: /["'`>][^"'`<\n]*\b([Ww]eekly [Bb]riefings?|weekly report)\b/, why: "say Monday report (the weekly email and its archive)" },
  { re: /["'`>][^"'`<\n]*\b(rivals?|team seats?)\b/, why: "say competitors / team members" },
  { re: /["'`>][^"'`<\n]*\b(TikTok|[Ff]ree trial|[Tt]rial ends|left in trial)\b/, why: "stale: there is no trial and no TikTok posting" },
  { re: /["'`>][^"'`<\n]*(Named instead of you|Great news!|Nothing (yet|logged|posted yet|went out)|\b0 of 4\b)/, why: "discouraging framing: say what I am doing about it and offer one action" },
  // Voice guide (docs/voice-guide.md rule 1, 2026-12-01): momentum, never emptiness. Briefing, first run, shell.
  { re: /["'`>](Not counted yet|Nothing scheduled right now|Not connected yet|Nothing finished to show yet|Not checked yet\.|Setup not finished|Nothing is lost\.)/, why: "emptiness headline (voice guide rule 1): say what is ready to happen and what the next tap does" },
  { re: /["'`>][^"'`<\n]*\b0 of \$\{[^}]+\} (done|connected)\b/, why: "a bare '0 of N' can show (voice guide rule 1): give the zero case its own momentum line" },
  // Voice guide (docs/voice-guide.md §1), Research & Ideas pass: empty headlines say what's ready to happen.
  { re: /(title|text)=["{`'][^\n]{0,4}(No (ideas|topic plan|ad plan|page gaps|searches|versions)[^"'`\n]{0,40} yet|Nothing in this group|I haven’t (checked|looked)[^"'`\n]{0,40} yet|I’m not watching any competitors yet)/, why: "emptiness headline: say what is ready to happen and what the next tap does (docs/voice-guide.md)" },
  // Voice guide (docs/voice-guide.md, 2026-12-01): momentum, never emptiness.
  { re: /["'`>](No posts yet|No [A-Za-z${} ]{0,24}posts yet|No Google reviews yet|No social accounts connected yet|No account yet["'`<]? ?:|Waiting for a time|Draft discarded|Nothing waiting)/, why: "empty framing (voice guide): say what is ready to happen and what the next tap does" },
  // Voice guide (docs/voice-guide.md, 2026-12-01): momentum, never emptiness. Email & Flows + Ads retired these.
  { re: /["'`>]No (emails|ad plan|changes|published posts) yet|["'`>]Not (set|tracked yet|picked|shared)["'`<]|\bk: "(Goes to|I write|Waits for|Sent by)"|Nothing handed over yet|The monthly note/, why: "voice guide: say what's ready to happen and what the next tap does (no empty-state or fragment labels)" },
  // Voice guide (docs/voice-guide.md rule 1, 2026-12-01): momentum, never emptiness. AI search, reports, vault and chat phrasings retired in the voice pass.
  { re: /["'`>][^"'`<\n]*(I haven’t (asked|checked|looked at|found)|I can’t see your|I don’t have your|No sources came back|No mentions yet|No Google reviews on your listing yet|Setting up your first pass)/, why: "emptiness framing (voice guide rule 1): say what is ready to happen and what the next tap does" },
  { re: /error:\s*["'`](Unauthorized|Bad request|Invalid (JSON|input|request)|User not found|Not found|No GMB account connected|Failed to [^"'`]*)["'`]/, why: "raw error: answer with apiError(code) from lib/api-error.ts (sentences live in lib/errors.ts)" },
  { re: /\.error (\?\?|\|\|) ["'`][^"'`]/, why: "show errors through friendlyError(x.error, fallback) from lib/errors.ts" },
]

const files = process.argv.slice(2)
if (!files.length) { console.error("usage: node scripts/check-ui.mjs <file> [file…]"); process.exit(2) }
let hits = 0
for (const f of files) {
  const lines = readFileSync(f, "utf8").split("\n")
  lines.forEach((line, i) => {
    const t = line.trim()
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("import ")) return
    for (const r of RULES) if (r.re.test(line)) { hits++; console.log(`${f}:${i + 1}  ${r.why}\n    ${t.slice(0, 160)}`) }
  })
}
console.log(hits ? `\n${hits} thing(s) to look at.` : "Clean.")
process.exit(hits ? 1 : 0)
