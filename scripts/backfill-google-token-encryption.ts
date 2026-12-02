// Seals Google tokens that are still stored as plain text on Integration (rows from before
// 2026-12-02). New and refreshed rows are already sealed by the app (lib/google.ts sealToken);
// this finishes the rows nobody has used since. No schema change, tokens are never printed.
//
//   Dry run (default, writes nothing):
//     railway run --service alphaa -- npx tsx scripts/backfill-google-token-encryption.ts
//   Really write:
//     railway run --service alphaa -- npx tsx scripts/backfill-google-token-encryption.ts --apply
//
// Idempotent: a sealed value is skipped, so it can be run again at any time. It must run with the
// SAME CONNECTOR_SECRET (or CLERK_SECRET_KEY) as the app, or the app can't read what it wrote.
import { db } from "../src/lib/db"
import { isSealedToken, readToken, sealToken } from "../src/lib/google"

const apply = process.argv.includes("--apply") && !process.argv.includes("--dry-run")

async function main() {
  if (!process.env.CONNECTOR_SECRET && !process.env.CLERK_SECRET_KEY) throw new Error("CONNECTOR_SECRET (or CLERK_SECRET_KEY) is not set: refusing to run.")
  const rows = await db.integration.findMany({ select: { id: true, accessToken: true, refreshToken: true } })
  let sealed = 0, todo = 0, done = 0, failed = 0
  for (const r of rows) {
    const needAccess = !!r.accessToken && !isSealedToken(r.accessToken)
    const needRefresh = !!r.refreshToken && !isSealedToken(r.refreshToken)
    if (!needAccess && !needRefresh) { sealed++; continue }
    todo++
    if (!apply) continue
    try {
      const data = {
        ...(needAccess ? { accessToken: sealToken(r.accessToken) } : {}),
        ...(needRefresh ? { refreshToken: sealToken(r.refreshToken!) } : {}),
      }
      // What was written must read back as what was there.
      if (needAccess && readToken(data.accessToken!) !== r.accessToken) throw new Error("round trip")
      if (needRefresh && readToken(data.refreshToken!) !== r.refreshToken) throw new Error("round trip")
      // Only if the row still holds the values just read (the app may have refreshed it meanwhile).
      const res = await db.integration.updateMany({ where: { id: r.id, accessToken: r.accessToken, refreshToken: r.refreshToken }, data })
      if (res.count) done++
    } catch (e) {
      failed++
      console.error(`row ${r.id}: not sealed (${e instanceof Error ? e.message : "error"})`)
    }
  }
  console.log(`${apply ? "APPLIED" : "DRY RUN (nothing written; pass --apply to write)"}: ${rows.length} connections, ${sealed} already sealed, ${todo} to seal${apply ? `, ${done} sealed now, ${failed} failed` : ""}`)
}

main().then(() => process.exit(0)).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
