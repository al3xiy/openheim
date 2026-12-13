import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"

import { getDb } from "@/db"
import { planSteps, plans } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { PlanActions, PlanChecklist, PlanRetrospective } from "@/components/work/plan-checklist"

export const dynamic = "force-dynamic"

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let plan: typeof plans.$inferSelect | null = null
  let steps: (typeof planSteps.$inferSelect)[] = []
  try {
    const db = getDb()
    const rows = await db.select().from(plans).where(eq(plans.id, id)).limit(1)
    plan = rows[0] ?? null
    if (plan) {
      steps = await db.select().from(planSteps).where(eq(planSteps.planId, id)).orderBy(planSteps.order)
    }
  } catch {
    plan = null
  }
  if (!plan) notFound()

  return (
    <div className="max-w-3xl">
      <PageHeader title={plan.title} description={plan.objective}>
        <PlanActions planId={plan.id} status={plan.status} />
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-6 text-xs text-ink-3">
        <span className="label-caps">{plan.status}</span>
        <span className="label-caps">{plan.horizon}</span>
      </div>

      <section className="border-t border-hairline pt-8">
        <p className="label-caps mb-5">Steps</p>
        <PlanChecklist steps={steps.map((step) => ({ id: step.id, text: step.text, done: step.done }))} />
      </section>

      <section className="mt-12 border-t border-hairline pt-8">
        <p className="label-caps mb-4">Retrospective</p>
        <PlanRetrospective planId={plan.id} initial={plan.retrospective} />
      </section>
    </div>
  )
}
