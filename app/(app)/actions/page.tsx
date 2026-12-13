import Link from "next/link"
import { and, desc, eq, inArray } from "drizzle-orm"

import { getDb } from "@/db"
import { actionItems, reports } from "@/db/schema"
import { getSettings } from "@/lib/settings"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/ui/card"
import { ItemControls } from "@/components/work/item-controls"
import { localParts } from "@/lib/time"

export const dynamic = "force-dynamic"

const STATUS_OPTIONS = ["ALL", "SUGGESTED", "ACCEPTED", "IN_PROGRESS", "DONE", "DISMISSED"]
const HORIZONS = ["ALL", "TODAY", "WEEK", "MONTH", "QUARTER", "YEAR"]

export default async function ActionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const status = typeof params.status === "string" ? params.status : "ALL"
  const horizon = typeof params.horizon === "string" ? params.horizon : "ALL"
  const settings = await getSettings()

  let rows: {
    id: string
    title: string
    detail: string
    type: string
    status: string
    horizon: string
    impact: number
    effort: number
    sourceUrls: string[]
    planId: string | null
    productId: string | null
    outcomeNote: string | null
    localDate: string | null
    reportId: string | null
  }[] = []

  try {
    const db = getDb()
    const conditions = [inArray(actionItems.type, ["ACTION", "RECOMMENDATION"])]
    if (status !== "ALL") conditions.push(eq(actionItems.status, status as "SUGGESTED"))
    if (horizon !== "ALL") conditions.push(eq(actionItems.horizon, horizon as "TODAY"))
    rows = await db
      .select({
        id: actionItems.id,
        title: actionItems.title,
        detail: actionItems.detail,
        type: actionItems.type,
        status: actionItems.status,
        horizon: actionItems.horizon,
        impact: actionItems.impact,
        effort: actionItems.effort,
        sourceUrls: actionItems.sourceUrls,
        planId: actionItems.planId,
        productId: actionItems.productId,
        outcomeNote: actionItems.outcomeNote,
        localDate: reports.localDate,
        reportId: actionItems.reportId,
      })
      .from(actionItems)
      .leftJoin(reports, eq(reports.id, actionItems.reportId))
      .where(and(...conditions))
      .orderBy(desc(actionItems.createdAt))
      .limit(200)
  } catch {
    rows = []
  }

  return (
    <div>
      <PageHeader
        title="Actions"
        description="What the research says to do. Suggested → accepted → in progress → done, with the outcome recorded."
      />
      <form className="mb-8 flex flex-wrap items-end gap-4" action="/actions">
        <label className="space-y-1">
          <span className="label-caps block">Status</span>
          <select name="status" defaultValue={status} className="h-9 border border-hairline bg-transparent px-2 text-xs">
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="label-caps block">Horizon</span>
          <select name="horizon" defaultValue={horizon} className="h-9 border border-hairline bg-transparent px-2 text-xs">
            {HORIZONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <button className="h-9 border border-ink px-4 text-xs">Filter</button>
        <Link href="/actions" className="text-xs text-ink-3 hover:text-ink">Reset</Link>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title="Nothing on the list."
          detail="Actions and recommendations from each report are filed here automatically."
        />
      ) : (
        <div className="space-y-0 border-t border-hairline">
          {rows.map((row) => (
            <article key={row.id} className="space-y-3 border-b border-hairline py-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl space-y-1">
                  <p className="text-base">{row.title}</p>
                  <p className="text-sm text-ink-2">{row.detail}</p>
                  <p className="text-[10px] tracking-[0.12em] text-ink-3 uppercase">
                    {row.type} · {row.horizon} · impact {row.impact}/5 · effort {row.effort}/5
                    {row.localDate
                      ? ` · ${localParts(new Date(`${row.localDate}T12:00:00Z`), settings.timezone).humanShort}`
                      : ""}
                  </p>
                  {row.outcomeNote ? (
                    <p className="font-serif text-sm italic text-ink-3">Outcome: {row.outcomeNote}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-3">
                    {row.sourceUrls.map((url) => (
                      <Link key={url} href={url} target="_blank" rel="noreferrer" className="text-[10px] uppercase text-ink-3 hover:text-ink">
                        source →
                      </Link>
                    ))}
                  </div>
                </div>
                <ItemControls
                  id={row.id}
                  status={row.status}
                  type={row.type}
                  planId={row.planId}
                  productId={row.productId}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
