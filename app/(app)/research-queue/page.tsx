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
              <div className="max-w-2xl space-y-2">
                <p className="text-base">{row.title}</p>
                <p className="text-sm text-ink-2">{row.detail}</p>
                <p className="text-[10px] tracking-[0.12em] text-ink-3 uppercase">
                  {row.status.replace("_", " ")} · horizon {row.horizon}
                </p>
                {row.dossier ? (
                  <details className="rounded-lg border border-hairline bg-paper px-3 py-2 text-sm">
                    <summary className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-primary uppercase">
                      Dossier · {row.dossier.headline ?? "focused research"}
                    </summary>
                    <div className="mt-3 space-y-3">
                      {row.dossier.background ? (
                        <div>
                          <p className="label-caps">Background</p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-2">{row.dossier.background}</p>
                        </div>
                      ) : null}
                      {row.dossier.currentState ? (
                        <div>
                          <p className="label-caps">Current state</p>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-2">{row.dossier.currentState}</p>
                        </div>
                      ) : null}
                      {row.dossier.keySources?.length ? (
                        <div>
                          <p className="label-caps">Key sources</p>
                          <ul className="mt-1 space-y-1 text-xs">
                            {row.dossier.keySources.map((source) => (
                              <li key={source.url}>
                                <a href={source.url} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">
                                  {source.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {row.dossier.openQuestions?.length ? (
                        <div>
                          <p className="label-caps">Open questions</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-2">
                            {row.dossier.openQuestions.map((question) => (
                              <li key={question}>{question}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {row.dossier.whatAlexShouldDo?.length ? (
                        <div>
                          <p className="label-caps">What Alex should do</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-2">
                            {row.dossier.whatAlexShouldDo.map((action) => (
                              <li key={action}>{action}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </details>
                ) : null}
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
