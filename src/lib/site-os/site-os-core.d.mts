export declare const VERSION: string
export declare const SEARCH_CODES: Record<string, string>
export declare const TECH_CODES: Record<string, string>
export declare const ALL_SEARCH_CODES: string[]
export declare const ALL_TECH_CODES: string[]
export declare const SEVERITY: Record<"P0_CRITICAL" | "P1_HIGH" | "P2_MEDIUM", string[]>
export declare const FORMATS: Record<string, [number, number]>
export declare function severityOf(code: string): "P0_CRITICAL" | "P1_HIGH" | "P2_MEDIUM" | "P3_LOW"
export type CheckResult = { code: string; pass: boolean; detail: string[]; unchecked?: boolean; skipped?: boolean }
export type SiteReport = { version: string; kind: "search" | "tech"; pass: boolean; passed: number; total: number; results: CheckResult[]; unchecked: { code: string; text: string }[] }
export type PageInput = { url: string; html: string; kind?: "article" | "landing"; format_type?: string; primary_keyword?: string; primary_intent?: string }
export type SearchContext = { now?: string | number | Date; siteTitles?: Record<string, string>; siteKeywords?: Record<string, string>; inboundAnchors?: string[]; siblingPages?: { url: string; text: string }[]; siblings?: { slug: string; terms: string[] }[]; infoGainAsset?: boolean; skip?: string[] }
export type ProbePage = { url: string; status: number; chain?: number[]; finalUrl?: string; headers?: Record<string, string>; html: string; renderedText?: string }
export type Probe = {
  origin: string; requested?: string; home: ProbePage; pages?: ProbePage[]
  robots?: { status: number; text: string }; llms?: { status: number; text: string }; securityTxt?: { status: number; text: string }
  notFound?: { status: number }; http?: { status: number; location: string }; sitemap?: { status: number; urls: { loc: string; status?: number; noindex?: boolean }[] }
  bots?: { name: string; status: number; challenge?: boolean }[]; sensitive?: { path: string; status: number; real: boolean }[]; cookies?: string[]
  cwv?: { lcp?: number | null; inp?: number | null; cls?: number | null } | null; links?: { href: string; status: number }[]; images?: { src: string; bytes: number }[]
}
export declare function gatePage(page: PageInput, config?: Record<string, unknown>, ctx?: SearchContext): SiteReport
export declare function gateSite(probe: Probe, config?: Record<string, unknown>, ctx?: { now?: string | number | Date; siblings?: { slug: string; terms: string[] }[]; skip?: string[] }): SiteReport
export declare function probeSite(origin: string, opts?: { fetch?: (url: string, init?: RequestInit) => Promise<Response>; paths?: string[]; own?: boolean; timeoutMs?: number }): Promise<Probe>
export declare function techReport(probe: Probe, report: SiteReport, now?: Date): string
export declare function textOf(html: string): string
export declare function wordsOf(s: string): string[]
export declare function titleOf(html: string): string | null
export declare function mainOf(html: string): string
export declare function jsonLd(html: string): { nodes: Record<string, unknown>[]; bad: string[] }
export declare function claimTokens(text: string): string[]
