import { getDb } from "@/db"
import { goals } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { GoalForm, GoalProgress } from "@/components/work/growth-forms"
import { EmptyState } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default async function GoalsPage() {
  let rows: (typeof goals.$inferSelect)[] = []
  try {
    rows = await getDb().select().from(goals)
  } catch {
    rows = []
  }

  return (
    <div className="space-y-12">
      <PageHeader
        title="Goals"
        description="Short arcs and the long game. Record progress and the history stays."
      />
      <section className="space-y-4">
        <p className="label-caps">Add a goal</p>
        <GoalForm />
      </section>
      <section className="space-y-3 border-t border-hairline pt-8">
        <p className="label-caps mb-4">Current goals</p>
        {rows.length === 0 ? (
          <EmptyState title="No goals yet." detail="Add a 30-day goal above, or the long game you are actually playing." />
        ) : (
          rows.map((goal) => (
            <article key={goal.id} className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline py-4">
              <div className="max-w-xl space-y-1">
                <p className="text-sm">
                  <span className="mr-2 font-mono text-[10px] uppercase text-ink-3">{goal.kind}</span>
                  {goal.title}
                </p>
                <p className="text-xs text-ink-3">
                  {goal.metricLabel ? `${goal.metricLabel}: ` : ""}
                  {goal.current}
                  {goal.target != null ? ` / ${goal.target}` : ""}
                  {goal.done ? " · done" : ""}
                </p>
              </div>
              <GoalProgress goal={goal} />
            </article>
          ))
        )}
      </section>
    </div>
  )
}
