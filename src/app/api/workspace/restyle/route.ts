export const dynamic = "force-dynamic"
// One new photo, checked, with room for a second take.
export const maxDuration = 180

// Social Studio → Preview → "New picture": make this waiting post a different picture, in the
// owner's own style (lib/post-images.ts), and put it on the post.
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasMarketing } from "@/lib/billing"
import { getPost, savePost } from "@/lib/social/store"
import { postImageFor } from "@/lib/post-images"

const body = z.object({ id: z.string().min(5).max(40) })
const went = (status: string) => status === "published" || status === "partial" || status === "publishing"
const gone = () => NextResponse.json({ error: "It already went out, so its picture can’t change." }, { status: 409 })

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasMarketing(user)) return NextResponse.json({ error: "Social media comes with a paid plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  const p = await getPost(user.id, input.id)
  if (!p) return NextResponse.json({ error: "That post isn’t here any more." }, { status: 404 })
  if (went(p.status)) return gone()
  const headline = (p.title?.trim() || p.text.split(/\n+/)[0] || "").split(/\s+/).slice(0, 12).join(" ")
  const pic = await postImageFor(user.id, { headline, topic: p.text.slice(0, 600) || headline, visual: p.creative?.picked.visual }).catch(() => null)
  if (!pic) return NextResponse.json({ error: "I couldn’t make a new picture just now. Try again in a minute." }, { status: 422 })
  // That took a while: read the post again, so an edit or a publish in between is kept.
  const now = await getPost(user.id, input.id)
  if (!now) return NextResponse.json({ error: "That post isn’t here any more." }, { status: 404 })
  if (went(now.status)) return gone()
  now.imageId = pic.id
  await savePost(user.id, now)
  return NextResponse.json({ ok: true, image: pic.url })
}
