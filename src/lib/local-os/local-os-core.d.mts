export declare const VERSION: string
export type LocalAction = "blocks_review_ask" | "blocks_gbp_post" | "blocks_reply_post" | "blocks_listing_edit" | "blocks_page_publish" | "blocks_pr_pitch" | "blocks_sync" | "warning"
export type LocalGateType = "deterministic" | "classifier+human"
export declare const LOCAL_CODES: Record<string, { action: LocalAction | LocalAction[]; gate: LocalGateType; text: string }>
export declare const ALL_LOCAL_CODES: string[]
export declare const ACTIONS: LocalAction[]
export declare const THRESHOLDS: Record<string, any>
export declare const RX: Record<string, RegExp>
export declare function codesFor(action: LocalAction): string[]
export declare function phonePreposition(locale?: string | null): "at" | "on"
export type LocalFinding = { code: string; action: LocalAction; gate: LocalGateType; detail: string }
export type LocalUnchecked = { code: string; gate: LocalGateType; text: string }
export type LocalReport = { version: string; workflow: LocalAction; ok: boolean; blockers: LocalFinding[]; warnings: LocalFinding[]; unchecked: LocalUnchecked[]; skipped: string[]; requires_human_approval: boolean }
export type LocalConfig = {
  business_type?: "storefront" | "service_area" | "hybrid"; hidden_address?: boolean
  exact_nap?: { name?: string; address?: string; phone?: string }
  address_checks?: { is_virtual_office?: boolean; is_unstaffed_coworking?: boolean }
  service_areas?: string[]; regulated_vertical?: "none" | "health" | "legal" | "finance" | "age_restricted"
  health_reply_pool?: string[]; locale?: { code?: string; phone_preposition?: string }
  allowed_review_platforms?: string[]; owner_facts_allowlist?: ({ fact: string } | string)[]
  consent_records?: { review_ask?: any[]; customer_quotes?: any[]; partner_mentions?: any[] }
  insider_list?: string[]; business_domains?: string[]; staff_names?: string[]
  gbp_api?: { cache_max_days?: number; aggregation_allowed?: boolean }
}
export type LocalCtx = { now?: string | Date; verdicts?: Record<string, boolean | undefined> }
type Input = Record<string, any>
export declare function gateReviewAsk(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gateGbpPost(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gateReply(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gateListingEdit(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gatePagePublish(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gatePrPitch(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function gateSync(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
export declare function monitor(input?: Input, config?: LocalConfig, ctx?: LocalCtx): LocalReport
