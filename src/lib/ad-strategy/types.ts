import type { Vertical } from "./playbook"
import type { CompetitorAd } from "./competitor-ads"
import type { CreativeReview } from "@/lib/creative/types"

export const AD_STRATEGY = "ad_strategy"

export type Scene = { t: string; visual: string; onScreen: string; vo: string; audio: string }
export type Script = {
  title: string
  angle: string
  format: string
  hookType: string
  seconds: number
  platforms: string[]
  scenes: Scene[]
  hookSwaps: string[]
  /** "Example" / "Dramatization" tags the edit must show on screen. */
  labels: string[]
  /** The review of its opening line and hook swaps (lib/creative). */
  creative?: CreativeReview | null
}
export type Hook = { type: string; line: string; concept?: string }
export type Angle = { name: string; why: string }
export type MetaStatic = { concept?: string; primary: string; headline: string; imageHeadline: string; imageId?: string | null; /** The review that picked the image headline; its options are the "Try another headline" swaps. */ creative?: CreativeReview | null }
export type LinkedInStatic = { intro: string; headline: string }

export type PlatformPlan = { platform: "Facebook & Instagram" | "Google" | "LinkedIn"; monthly: number | null; daily: number | null; judge: number | null; launch: string; optimise: string }
export type TestingPlan = { monthly: number | null; currency: string; platforms: PlatformPlan[]; notes: string[] }

export type AdStrategy = {
  v: 1
  status: "running" | "ready" | "failed"
  at: string
  playbook: string
  error?: string
  business?: { name: string; vertical: Vertical; b2b: boolean; local: boolean; markets: string }
  angles?: Angle[]
  /** The 3 to 5 concepts this plan was written to (concepts.ts), with the hook types tested for each. */
  concepts?: { key: string; name: string; hooks: string[] }[]
  competitors?: { looked: string[]; ads: CompetitorAd[]; cliches: string[]; gaps: string[]; /** What I couldn't look at (competitors' Meta ads). */ note?: string
    /** Google searches competitors bid on (DataForSEO Labs, lib/competitor-intel.ts), brand names removed. */
    keywords?: { keyword: string; volume: number | null; cpc: number | null; competitors: string[] }[] }
  hooks?: Hook[]
  scripts?: Script[]
  statics?: { meta: MetaStatic[]; linkedin: LinkedInStatic[]; google: { headlines: string[]; descriptions: string[]; /** Review of headline 1; options = stronger lines to swap in. */ review?: CreativeReview | null } }
  testing?: TestingPlan
  /** vertical = per-vertical legal rules; owner = notes from the owner's brand guardrails (lib/guardrails.ts). */
  guardrails?: { vertical: string[]; owner?: string[] }
  /** Lines my checks removed (a claim I couldn't back up, over the limit…). */
  dropped?: number
}
