export const dynamic = "force-dynamic"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { hasMarketing } from "@/lib/billing"
import { CalendarView, ViewSwitch } from "@/components/workspace/CalendarView"
import "../../../calendar.css"
import { pageTitle } from "@/lib/page-title"
import { PageHeader } from "@/components/workspace/ui"

export const metadata = { title: pageTitle("Calendar") }

// Social Studio → Calendar: everything scheduled and published across social, Google listing,
// website and email (lib/calendar). Data loads client-side per month/week (/api/workspace/calendar).
export default async function SocialCalendarPage() {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  const user = await db.user.findUnique({ where: { clerkId: userId }, select: { plan: true, email: true } })
  if (!user) redirect("/login")
  const pro = hasMarketing(user)
  return (
    <>
      <PageHeader
        title="Calendar"
        sub={pro ? "Every post, page and email I’ve planned, on the day it goes out. Drag one to a better day, or open it to pick a time." : "Your website posts, on the day each one goes live. Pro adds your social posts, Google posts and emails."}
        actions={<ViewSwitch on="calendar" />}
      />
      <CalendarView />
    </>
  )
}
