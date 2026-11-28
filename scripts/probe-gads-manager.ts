// READ-ONLY live check of the manager path (docs/ads-agency-access.md). Reads the link between the
// manager account and one ad account, and asks Google to VALIDATE an invitation (validateOnly:
// nothing is created or sent). Prints ids and statuses only, never tokens.
//   railway run --service alphaa -- sh -c 'DATABASE_URL=$DATABASE_BUILD_URL GADS_MANAGER_CUSTOMER_ID=<mcc> npx tsx scripts/probe-gads-manager.ts <clientCustomerId>'
import { managerId, managerOpts } from "@/lib/gads/client"
import { GadsError, searchStream } from "@/lib/gads/api"
import { findLink, linkErrorText, parseCustomerId, sendInvite } from "@/lib/gads/manager-api"

async function main() {
  const mid = managerId()
  const client = parseCustomerId(process.argv[2] ?? "")
  if (!mid || !client) { console.log("need GADS_MANAGER_CUSTOMER_ID and a 10-digit client id"); process.exit(1) }
  const o = await managerOpts()
  console.log("manager", mid, "login ok")
  const all = await searchStream<{ customerClientLink?: { clientCustomer?: string; status?: string } }>(mid, "SELECT customer_client_link.client_customer, customer_client_link.status FROM customer_client_link", o)
  console.log("links on the manager:", all.length, all.map((r) => `${r.customerClientLink?.clientCustomer}:${r.customerClientLink?.status}`).join(", ") || "(none)")
  console.log("link with", client, "=>", JSON.stringify(await findLink(mid, client, o)))
  try {
    await sendInvite(mid, client, { ...o, validateOnly: true })
    console.log("validateOnly invitation: Google accepted the request (nothing was sent)")
  } catch (e) {
    if (e instanceof GadsError) console.log("validateOnly invitation refused:", e.status, e.codes.join(","), "|", e.message.slice(0, 200), "| owner text:", linkErrorText(e.codes, e.message))
    else console.log("failed:", (e as Error).message)
  }
  process.exit(0)
}
main()
