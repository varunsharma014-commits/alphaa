export const dynamic = "force-dynamic"
export const maxDuration = 90

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { crawlWebsite } from "@/lib/crawler"

export async function POST(): Promise<NextResponse> {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const user = await db.user.findUnique({ where: { clerkId } })
    if (!user) {
      return apiError("no_account")
    }

    if (!user.websiteUrl) {
      return NextResponse.json(
        { error: "Add your website in Settings first, then I’ll check it." },
        { status: 400 }
      )
    }

    const output = await crawlWebsite(user.websiteUrl, 40, { checkLinks: true })

    const result = await db.crawlResult.create({
      data: {
        userId: user.id,
        url: user.websiteUrl,
        pagesScanned: output.pagesScanned,
        issues: output.issues,
        schemaFound: output.schemaFound,
        schemaMissing: output.schemaMissing,
        metaIssues: output.metaIssues,
      },
    })

    return NextResponse.json({ result })
  } catch (err) {
    console.error("Crawl error:", err)
    return NextResponse.json(
      { error: "Crawl failed. Please try again." },
      { status: 500 }
    )
  }
}
