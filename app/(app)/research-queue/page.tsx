import { desc, eq } from "drizzle-orm"

import { getDb } from "@/db"
import { actionItems } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/ui/card"
import { ResearchForm } from "@/components/work/research-form"
import { ItemControls } from "@/components/work/item-controls"

export const dynamic = "force-dynamic"

export default async function ResearchQueuePage() {
  let rows: (typeof actionItems.$inferSelect)[] = []
  try {
    rows = await getDb()
      .select()
      .from(actionItems)
      .where(eq(actionItems.type, "RESEARCH"))
      .orderBy(desc(actionItems.createdAt))
      .limit(100)
  } catch {
    rows = []
  }

  return (
    <div>
      <PageHeader
        title="Research queue"
        description="Questions the desk has not answered yet. Add one, or run it immediately as focused research."
      >
        <ResearchForm />
      </PageHeader>

      {rows.length === 0 ? (
        <EmptyState
          title="No open questions."
          detail="Reports file their research-next items here. Add one above to start a queue."
        />
      ) : (
        <div className="border-t border-hairline">
          {rows.map((row) => (
            <article key={row.id} className="flex flex-wrap items-start justify-between gap-6 border-b border-hairline py-6">
              <div className="max-w-2xl space-y-1">
                <p className="text-base">{row.title}</p>
                <p className="text-sm text-ink-2">{row.detail}</p>
                <p className="text-[10px] tracking-[0.12em] text-ink-3 uppercase">
                  {row.status.replace("_", " ")} · horizon {row.horizon}
                </p>
              </div>
              <ItemControls
                id={row.id}
                status={row.status}
                type={row.type}
                planId={row.planId}
                productId={row.productId}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
