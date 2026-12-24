export const VERSION: string
export type Workflow = "schedule" | "post_publish" | "video_publish" | "reply" | "sync"
export type Action = "blocks_schedule" | "blocks_post_publish" | "blocks_video_publish" | "blocks_reply" | "blocks_sync" | "warning"
export type Account = { id: string; platform: string }
export type RecentPost = { id?: string; account_id: string; platform: string; at: string; text?: string; image_id?: string | null }
export type SocialItem = {
  id?: string
  /** Who started this step. "agent" (default) is held to the plan's cadence. "owner" gets cadence as a warning only. */
  initiator?: "agent" | "owner"
  kind?: "image_post" | "carousel" | "video" | "reply"
  owner_written?: boolean
  accounts?: Account[]
  at?: string | null
  now?: string
  text?: string
  headline?: string | null
  image_count?: number
  image_id?: string | null
  image_source?: "generated" | "owner_upload" | "canva_own" | "house_card" | "stock" | "web" | "third_party" | string
  allowed_numbers?: string[]
  recent_posts?: RecentPost[]
  separate_upload?: boolean
  approval?: { owner_ok?: boolean; autopilot_on?: boolean }
  human_reviewed?: boolean
  paid_relationship?: { present: boolean; disclosed: boolean }
  ai_realistic?: boolean
  ai_label_set?: boolean
  video?: { captions?: boolean; spoken_cta?: boolean; onscreen_cta?: boolean; end_card_seconds?: number; ai_person?: boolean; ai_person_consent?: boolean }
  reply?: { auto_post?: boolean; approved_by_person?: boolean }
  task?: { actions?: string[] }
  access_method?: "official_api" | string
  account_stats?: { followers?: number; following?: number }
  weeks_posting?: number
  growth_reviewed?: boolean
  verdicts?: Record<string, "pass" | "fail">
}
export type SocialConfig = {
  social_approved?: boolean
  platforms_connected?: string[]
  plan?: "starter" | "pro" | "growth" | string
  cadence_per_week?: number | null
  regulated_vertical?: "none" | "health" | "legal" | "finance" | "age_restricted"
  locale?: string
  autopilot_kinds?: string[]
  owner_facts_numbers?: string[]
  sisters_no_bleed?: string[]
}
export type Finding = { code: string; action: Action; type: "deterministic" | "classifier+human"; detail: string }
export type GateResult = {
  version: string
  workflow: Workflow
  ok: boolean
  blockers: Finding[]
  warnings: Finding[]
  unchecked: { code: string; type: string; text: string }[]
  skipped: string[]
  requires_human_approval: boolean
}
export const WORKFLOWS: Workflow[]
export const POSTABLE: string[]
export const PLAN_CADENCE: Record<string, number>
export const THRESHOLDS: Record<string, unknown>
export const RULES: Record<string, { actions: Action[]; type: "deterministic" | "classifier+human"; text: string; runsIn?: Workflow[] }>
export const ALL_SOCIAL_CODES: string[]
export function capFor(config?: SocialConfig): number | null
export function gate(workflow: Workflow, item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
export function gateSchedule(item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
export function gatePostPublish(item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
export function gateVideoPublish(item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
export function gateReply(item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
export function gateSync(item?: SocialItem, config?: SocialConfig, ctx?: { skip?: string[] }): GateResult
