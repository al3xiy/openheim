import Link from "next/link"
import { desc, eq } from "drizzle-orm"

import { getDb } from "@/db"
import { reportFeedback, reports } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/card"
import { localParts } from "@/lib/time"

export const dynamic = "force-dynamic"

export default async function ReportsPage() {
  const settings = await getSettings()
  let rows: {
    id: string
    number: number
    localDate: string
    headline: string
    emailStatus: string
    usefulness: number | null
  }[] = []
  try {
    const db = getDb()
    rows = await db
      .select({
        id: reports.id,
        number: reports.number,
        localDate: reports.localDate,
        headline: reports.headline,
        emailStatus: reports.emailStatus,
        usefulness: reportFeedback.usefulness,
      })
      .from(reports)
      .leftJoin(reportFeedback, eq(reportFeedback.reportId, reports.id))
      .orderBy(desc(reports.createdAt))
      .limit(100)
  } catch {
    rows = []
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Every edition, kept. Ratings feed the growth dashboard."
      />
      {rows.length === 0 ? (
        <EmptyState
          title="The archive is empty."
          detail="Activate the agent or start a manual run; the first edition will be filed here."
        />
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <Link
              key={row.id}
              href={`/reports/${row.id}`}
              className="grid gap-2 rounded-xl border border-hairline bg-paper px-4 py-3 transition-colors hover:border-primary/50 md:grid-cols-[130px_1fr_130px_80px] md:items-center md:gap-6"
            >
              <span className="font-mono text-xs text-ink-3">
                {localParts(new Date(`${row.localDate}T12:00:00Z`), settings.timezone).humanShort}
              </span>
              <span className="font-serif text-lg leading-snug text-ink">{row.headline}</span>
              <span>
                <Badge variant={row.emailStatus === "SENT" ? "success" : row.emailStatus === "FAILED" ? "danger" : "outline"}>
                  {row.emailStatus === "SENT" ? "Emailed" : row.emailStatus === "FAILED" ? "Failed" : "Not sent"}
                </Badge>
              </span>
              <span className="font-mono text-xs text-ink-3">
                {row.usefulness ? `${row.usefulness}/5` : "—"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
