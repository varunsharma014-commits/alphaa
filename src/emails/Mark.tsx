import { Column, Img, Row } from "@react-email/components"
import { appUrl } from "@/emails/copy"

// The Agent Winnie mark for email headers: the colour orb + the wordmark (replaced the old sparkle
// 2026-11-29). The orb is the site's own icon (app/apple-icon.png, made by
// brand/color/make-site-icons.mjs), so it is always the current one; with images off the
// wordmark still reads.
export function Mark({ size = 20 }: { size?: number }) {
  return (
    <Row style={{ width: "auto", margin: 0 }} align="left">
      <Column style={{ width: size + 8, verticalAlign: "middle" }}>
        <Img src={`${appUrl()}/apple-icon.png`} width={size} height={size} alt="" style={{ display: "block", borderRadius: "50%" }} />
      </Column>
      <Column style={{ verticalAlign: "middle" }}>
        <span style={{ color: "#1d1d1f", fontSize: `${size}px`, fontWeight: 600, lineHeight: `${size + 4}px`, letterSpacing: "-0.01em" }}>Agent Winnie</span>
      </Column>
    </Row>
  )
}
