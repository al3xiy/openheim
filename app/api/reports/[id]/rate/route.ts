import { NextRequest } from "next/server"
import { z } from "zod"
import { getDb } from "@/db"
import { reportFeedback } from "@/db/schema"
import { appUrl } from "@/lib/env"

export const dynamic = "force-dynamic"

const schema = z.coerce.number().int().min(1).max(5)

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const score = schema.safeParse(request.nextUrl.searchParams.get("score"))
  const url = new URL(`/reports/${id}`, appUrl())
  if (!score.success) {
    url.searchParams.set("rated", "invalid")
    return Response.redirect(url)
  }
  try {
    await getDb()
      .insert(reportFeedback)
      .values({ reportId: id, usefulness: score.data, actedOn: false })
      .onConflictDoUpdate({
        target: reportFeedback.reportId,
        set: { usefulness: score.data, at: new Date() },
      })
    url.searchParams.set("rated", String(score.data))
  } catch {
    url.searchParams.set("rated", "error")
  }
  return Response.redirect(url)
}
