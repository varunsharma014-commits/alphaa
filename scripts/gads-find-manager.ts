// READ-ONLY: finds Alphaa's Google Ads manager account (MCC) through the founder's stored Google Ads
// connection (the Keyword Planner one). Lists the accounts that login reaches, which are managers,
// and each ad account's managers. Prints ids and names only, never tokens. Creates nothing.
//   railway run --service alphaa -- sh -c 'DATABASE_URL=$DATABASE_BUILD_URL npx tsx scripts/gads-find-manager.ts'
import { db } from "@/lib/db"
import { compedEmailWhere } from "@/lib/billing"
import { accessToken } from "@/lib/gads/client"
import { getGadsAccount } from "@/lib/gads/store"
import * as api from "@/lib/gads/api"

async function main() {
  const rows = await db.mockActivity.findMany({ where: { type: "gads_account", user: { OR: compedEmailWhere() } }, orderBy: { createdAt: "desc" }, select: { userId: true, metadata: true }, take: 10 })
  console.log("env GADS_MANAGER_CUSTOMER_ID", process.env.GADS_MANAGER_CUSTOMER_ID ?? "(unset)", "GADS_MANAGER_USER_ID", process.env.GADS_MANAGER_USER_ID ?? "(unset)", "GADS_PLANNER_USER_ID", process.env.GADS_PLANNER_USER_ID ?? "(unset)")
  for (const r of rows) {
    const m = r.metadata as { status?: string; refreshEnc?: string; customerId?: string; kind?: string }
    console.log("\nconnection on brand", r.userId, "status", m.status, "picked", m.customerId ?? "-", "kind", m.kind ?? "oauth")
    if (m.status !== "active" || !m.refreshEnc) continue
    const acc = await getGadsAccount(r.userId)
    let token: string
    try { token = await accessToken(r.userId, acc) } catch (e) { console.log("  token failed:", (e as Error).message); continue }
    const ids = await api.listAccessibleCustomers({ token })
    console.log("  reachable directly:", ids.join(", "))
    for (const id of ids) {
      const info = await api.customerInfo(id, { token }).catch((e) => { console.log("  ", id, "info failed:", (e as Error).message.slice(0, 120)); return null })
      if (!info) continue
      console.log("  ", id, info.manager ? "MANAGER" : "ad account", "|", info.name, "|", info.currency, "|", info.status, info.test ? "| test" : "")
      if (info.manager) {
        const clients = await api.searchStream<{ customerClient?: { id?: string; descriptiveName?: string; level?: string; manager?: boolean; status?: string } }>(id, "SELECT customer_client.id, customer_client.descriptive_name, customer_client.level, customer_client.manager, customer_client.status FROM customer_client WHERE customer_client.level <= 1", { token, loginCustomerId: id }).catch((e) => { console.log("     clients failed:", (e as Error).message.slice(0, 120)); return [] })
        for (const c of clients) console.log("     client", c.customerClient?.id, "| level", c.customerClient?.level, "|", c.customerClient?.descriptiveName, "|", c.customerClient?.status, c.customerClient?.manager ? "| manager" : "")
      } else {
        const links = await api.searchStream<{ customerManagerLink?: { managerCustomer?: string; status?: string } }>(id, "SELECT customer_manager_link.manager_customer, customer_manager_link.status FROM customer_manager_link", { token }).catch((e) => { console.log("     manager links failed:", (e as Error).message.slice(0, 120)); return [] })
        for (const l of links) console.log("     managed by", l.customerManagerLink?.managerCustomer, l.customerManagerLink?.status)
      }
    }
  }
  process.exit(0)
}
main()
