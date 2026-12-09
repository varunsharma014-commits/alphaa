import { ImageResponse } from "next/og"
import { db } from "@/lib/db"

// The picture people see when an owner shares their win on LinkedIn, Facebook
// or in a text: black and white, the business name and the win, verified date.
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const win = await db.mockActivity.findUnique({ where: { id }, include: { user: { select: { businessName: true } } } }).catch(() => null)
  const ok = win?.type === "win"
  const headline = ok ? win!.title.replace(/^🎉\s*/u, "") : "Verified by Agent Winnie"
  const business = ok ? win!.user?.businessName ?? "" : ""
  const date = ok ? win!.createdAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#000", color: "#fff", padding: "72px 80px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 600 }}>
          <div style={{ width: 22, height: 22, background: "#fff", transform: "rotate(45deg)", borderRadius: 4 }} />
          agent winnie
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {business && !headline.includes(business) && <div style={{ fontSize: 34, color: "#a1a1a6" }}>{business}</div>}
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{headline}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 26, color: "#a1a1a6" }}>
          <div style={{ width: 30, height: 30, borderRadius: 15, background: "#1f9d55", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          {date ? `Verified by Agent Winnie on ${date}` : "Verified by Agent Winnie"}
        </div>
      </div>
    ),
    size,
  )
}
