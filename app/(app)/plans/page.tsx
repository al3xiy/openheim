import Link from "next/link"
import { eq, inArray } from "drizzle-orm"

import { getDb } from "@/db"
import { planSteps, plans } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const status = typeof params.status === "string" ? params.status : "DRAFT"
  const allowed = ["DRAFT", "ACTIVE", "EXECUTED"]
  const current = allowed.includes(status) ? status : "DRAFT"

  let rows: {
    id: string
    title: string
    objective: string
    horizon: string
    status: string
    retrospective: string | null
    steps: number
    done: number
  }[] = []
  try {
    const db = getDb()
    const planRows = await db
      .select()
      .from(plans)
      .where(eq(plans.status, current as "DRAFT"))
    const ids = planRows.map((plan) => plan.id)
    const steps = ids.length ? await db.select().from(planSteps).where(inArray(planSteps.planId, ids)) : []
    rows = planRows.map((plan) => {
      const own = steps.filter((step) => step.planId === plan.id)
      return {
        id: plan.id,
        title: plan.title,
        objective: plan.objective,
        horizon: plan.horizon,
        status: plan.status,
        retrospective: plan.retrospective,
        steps: own.length,
        done: own.filter((step) => step.done).length,
      }
    })
  } catch {
    rows = []
  }

  return (
    <div>
      <PageHeader
        title="Plans"
        description="Drafted from the research, executed deliberately, reviewed honestly."
      />
      <div className="mb-8 flex gap-1 border-b border-hairline">
        {allowed.map((entry) => (
          <Link
            key={entry}
            href={`/plans?status=${entry}`}
            className={
              current === entry
                ? "-mb-px border-b border-ink px-4 py-2 text-[11px] tracking-[0.14em] uppercase"
                : "-mb-px border-b border-transparent px-4 py-2 text-[11px] tracking-[0.14em] uppercase text-ink-3 hover:text-ink"
            }
          >
            {entry.toLowerCase()}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={`No ${current.toLowerCase()} plans.`}
          detail="Expand an action into a plan from the Actions page and it will appear here as a draft."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((plan) => (
            <Link key={plan.id} href={`/plans/${plan.id}`} className="block border border-hairline p-6 transition-colors hover:border-ink">
              <p className="label-caps">{plan.horizon}</p>
              <p className="mt-2 display-title text-2xl leading-snug">{plan.title}</p>
              <p className="mt-2 line-clamp-2 text-sm text-ink-2">{plan.objective}</p>
              <p className="mt-4 font-mono text-xs text-ink-3">
                {plan.done}/{plan.steps} steps done
              </p>
              {plan.retrospective ? (
                <p className="mt-3 font-serif text-xs italic text-ink-3">{plan.retrospective}</p>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
