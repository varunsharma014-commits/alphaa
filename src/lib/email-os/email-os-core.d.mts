export type EmailType = "COLD_OUTREACH" | "TRIAL_CONVERSION" | "PROMO_CAMPAIGN" | "BREAKUP_DIAGNOSTIC" | "ONBOARDING_ACTIVATION" | "ABANDON_RECOVERY" | "NEWSLETTER_EDUCATIONAL" | "REENGAGEMENT_SUNSET" | "TRANSACTIONAL"
export type GateResult = { code: string; pass: boolean; detail: string[]; skipped?: boolean }
export type GateReport = { version: string; pass: boolean; passed: number; total: number; results: GateResult[]; warnings: { code: string; text: string }[]; unchecked: { code: string; text: string }[]; disputed: string[] }
export type GateEmail = Record<string, unknown> & { email_type: EmailType | string; subject: string; body_text: string }
export type GateCtx = { now?: string | number | Date; siblings?: { slug: string; terms: string[] }[]; linkStatus?: Record<string, number>; livePages?: Record<string, string>; skip?: string[]; previousSends?: string[] }
export const VERSION: string
export const EMAIL_TYPES: Record<string, { words: [number, number]; maxLinks: number; subject: number; unsub: boolean; disclosure: string }>
export const CODES: Record<string, string>
export const ALL_CODES: string[]
export const BANNED: string[]
export function gateEmail(email: GateEmail, config: Record<string, unknown>, ctx?: GateCtx): GateReport
export function schemaProblems(config: Record<string, unknown>): string[]
export function claimTokens(text: string): string[]
export function canon(s: string): string
export function norm(s: string): string
export function htmlToText(html: string): string
export function contrast(a: number[], b: number[]): number
export function parseColor(c: string): number[] | null
export function walkHtml(html: string): { runs: { text: string; size: number; color: number[]; bg: number[]; inLink: boolean }[]; links: { href: string; text: string; button: boolean; height: number }[]; images: { tag: string; alt: string | null; hidden: boolean }[] }
export function localParts(d: Date, tz: string): { date: string; year: number; month: number; dom: number; minutes: number; dow: number }
export function isStandardHoliday(day: string): boolean
export function darkRules(html: string): { selector: string; ratio: number }[]
