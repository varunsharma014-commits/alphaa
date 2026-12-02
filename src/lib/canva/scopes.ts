// Which Canva permissions the connect asks for. Pure (test: scripts/test-canva-scopes.ts).
// Every scope asked for must also be ticked in the Canva Developer Portal (Scopes tab).
//
// The two brand template scopes are NOT in the default list (2026-12-02): brand templates and
// autofill are for Canva Enterprise organisations, and asking for them made the first submission
// harder for nothing. To offer "Use my brand template" again, tick both in the portal and set
// CANVA_SCOPES to the full list (CANVA_SCOPES_WITH_TEMPLATES below). Without them the brand
// template chips never show and the template ops are refused.
export const CANVA_BASE_SCOPES = "design:meta:read design:content:read design:content:write asset:read asset:write profile:read"
export const CANVA_TEMPLATE_SCOPES = ["brandtemplate:meta:read", "brandtemplate:content:read"] as const
export const CANVA_SCOPES_WITH_TEMPLATES = `${CANVA_BASE_SCOPES} ${CANVA_TEMPLATE_SCOPES.join(" ")}`

/** The scope list for the login: CANVA_SCOPES when set, else the base list. */
export const canvaScopes = (env: string | undefined = process.env.CANVA_SCOPES): string => (env ?? "").trim().replace(/[\s,]+/g, " ") || CANVA_BASE_SCOPES

/** Did this connection get both brand template permissions? (`scope` = what Canva granted, saved on the account row.) */
export function templateScopesGranted(scope: string | null | undefined): boolean {
  const have = new Set((scope ?? "").split(/[\s,]+/).filter(Boolean))
  return CANVA_TEMPLATE_SCOPES.every((s) => have.has(s))
}
