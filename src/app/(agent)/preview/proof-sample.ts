// Dev-only SAMPLE data for the proof-of-value cards (/preview?ws=briefing and ?ws=reports). Not real numbers.
import type { ProofBrief, ProofReport } from "@/lib/workspace/proof"

const rows = [
  { key: "ai", label: "AI answers that name you", before: "0 of 40", beforeNote: "Day 1", now: "11 of 40", change: "better" as const },
  { key: "calls", label: "Calls from Google · 30 days", before: "7", beforeNote: "Day 1", now: "12", change: "better" as const },
  { key: "reviews", label: "Google reviews", before: "32", beforeNote: "Day 1", now: "41", change: "better" as const },
  { key: "clicks", label: "Clicks from Google · 28 days", before: "120", beforeNote: "First measured Sep 21", now: "112", change: "worse" as const },
]
const jobs = [
  { key: "blog" as const, count: 4, label: "4 blog posts written", minutes: 360 },
  { key: "social" as const, count: 12, label: "12 social posts written", minutes: 240 },
  { key: "review" as const, count: 9, label: "9 review replies written", minutes: 45 },
  { key: "ai_check" as const, count: 4, label: "4 weekly AI checks", minutes: 180 },
]
const hours = { minutes: 825, hours: 13.5, line: "About 13.5 hours of work in October", valueLine: "At $40 an hour that’s about $540.", rate: 40, jobs }
const recap = {
  key: "2026-10", month: "October", prevMonth: "September", subject: "Your October: 37 calls and leads, named in 11 of 40 AI answers",
  summary: "Calls from Google: 12, down 2 from September. Here’s what I’m changing.", quiet: false, changing: true, jobs: 29, hours,
  lines: [
    { key: "calls", label: "Calls from Google", value: "12", vsPrev: "Down 2 from September", vsBase: "Up 5 since day 1", dir: "down" as const },
    { key: "leads", label: "Leads I counted", value: "25", vsPrev: "Up 6 from September", vsBase: "Not measured at the start", dir: "up" as const },
    { key: "replies", label: "Review replies posted", value: "9", vsPrev: "Up 4 from September", vsBase: null, dir: "up" as const },
    { key: "ai", label: "AI answers that name you", value: "11 of 40", vsPrev: "September: 8 of 40", vsBase: "Day 1: 0 of 40", dir: "up" as const },
  ],
  next: ["3 posts are scheduled to go out.", "2 drafts are waiting for your OK. Approving them is the fastest way to move these numbers.", "I ask the four AIs your customers’ questions again on Wednesday."],
  milestones: ["10 review replies posted"],
}
const day90 = {
  at: "2026-11-30T15:00:00.000Z", startedAt: "2026-09-01T15:00:00.000Z", rows: [...rows, { key: "leads", label: "Leads I counted · 30 days", before: null, beforeNote: "Not measured at the start", now: "25", change: null }],
  engines: [{ name: "ChatGPT", before: "0 of 10", now: "4 of 10" }, { name: "Gemini", before: "0 of 10", now: "3 of 10" }],
  named: 62, asked: 480, line: "AI named you in 62 of the 480 answers I checked in your first 90 days.",
  guarantee: { applies: false, credited: null, via: null, text: "That’s 1 in 10 or more, so the guarantee does not apply. You are being named, and I keep working to raise it." },
  next: ["3 posts are scheduled to go out."], emailed: true,
}
const milestones = [{ id: "sample", kind: "replies", title: "10 review replies posted", text: "I’ve now posted 10 replies to your Google reviews.", at: "2026-11-28T10:00:00.000Z", shareUrl: "https://agentwinnie.ai/w/sample" }]

export const PROOF_BRIEF: ProofBrief = { since: { startedAt: "2026-09-01T15:00:00.000Z", days: 90, rows }, milestones, recap, day90 }
export const PROOF_REPORT: ProofReport = { since: { startedAt: "2026-09-01T15:00:00.000Z", days: 90, rows: day90.rows }, hours: { ...hours, line: "About 13.5 hours of work in the last 30 days" }, recap, day90, milestones }
