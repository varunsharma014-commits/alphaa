// Canva scopes: brand template permissions are opt-in (CANVA_SCOPES), and the feature follows the grant. Pure.
//   npx tsx scripts/test-canva-scopes.ts
import assert from "node:assert/strict"
import { CANVA_BASE_SCOPES, CANVA_SCOPES_WITH_TEMPLATES, canvaScopes, templateScopesGranted } from "@/lib/canva/scopes"

assert.ok(!CANVA_BASE_SCOPES.includes("brandtemplate"), "the default login never asks for brand template access")
assert.equal(canvaScopes(undefined), CANVA_BASE_SCOPES)
assert.equal(canvaScopes(""), CANVA_BASE_SCOPES)
assert.equal(canvaScopes("   "), CANVA_BASE_SCOPES)
assert.equal(canvaScopes(CANVA_SCOPES_WITH_TEMPLATES), CANVA_SCOPES_WITH_TEMPLATES, "the env switches them back on")
assert.equal(canvaScopes("design:meta:read,  profile:read"), "design:meta:read profile:read", "commas and extra spaces are tidied")

assert.equal(templateScopesGranted(CANVA_BASE_SCOPES), false)
assert.equal(templateScopesGranted(CANVA_SCOPES_WITH_TEMPLATES), true)
assert.equal(templateScopesGranted("brandtemplate:meta:read profile:read"), false, "one of the two is not enough")
assert.equal(templateScopesGranted(""), false)
assert.equal(templateScopesGranted(null), false)
assert.equal(templateScopesGranted(undefined), false)

console.log("canva scopes: all checks passed")
