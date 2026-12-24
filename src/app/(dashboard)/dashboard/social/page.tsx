export const dynamic = "force-dynamic"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { hasMarketing } from "@/lib/billing"
import { getSocialData } from "@/lib/workspace/social"
import { SocialView } from "@/components/workspace/SocialView"
import "../../calendar.css"
import { pageTitle } from "@/lib/page-title"

export const metadata = { title: pageTitle("Social Studio") }

export default async function SocialPage() {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) redirect("/login")
  return hasMarketing(user) ? <SocialView data={await getSocialData(user)} /> : <SocialView data={null} />
}
