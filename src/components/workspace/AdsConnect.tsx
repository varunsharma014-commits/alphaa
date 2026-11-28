"use client"

import type { ManagerState } from "@/lib/gads/manager"
import { GoogleManagerCard } from "./GoogleManagerCard"
import { MetaPartnerCard } from "./MetaPartnerCard"

// "Connect your ads": one card per ad platform, each linked agency-style (the business gives
// Alphaa's manager/partner account access; no sign-in with an unverified app). Each card loads its
// own state and hides itself when its platform isn't open to this brand.
// Google = GoogleManagerCard (lib/gads/manager.ts). Meta = MetaPartnerCard (lib/metaads/partner.ts,
// partner access in Meta Business Settings; `?connect=meta` opens its steps).
export function AdsConnect({ focus = null, preview }: { focus?: string | null; preview?: { google?: ManagerState } }) {
  return (
    <div className="x3-connect" id="connect">
      <GoogleManagerCard focus={focus === "google"} preview={preview?.google} />
      {!preview && <MetaPartnerCard autoOpen={focus === "meta"} />}
    </div>
  )
}
