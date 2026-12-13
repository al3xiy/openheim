import { and, desc, eq, isNull } from "drizzle-orm"

import { getDb } from "@/db"
import { actionItems, products } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/ui/card"
import { ProjectBoard } from "@/components/work/project-board"
import { PromoteButton } from "@/components/work/promote-button"

export const dynamic = "force-dynamic"

export default async function ProjectsPage() {
  let rows: (typeof products.$inferSelect)[] = []
  let ideas: (typeof actionItems.$inferSelect)[] = []
  try {
    const db = getDb()
    rows = await db.select().from(products).orderBy(desc(products.createdAt)).limit(100)
    ideas = await db
      .select()
      .from(actionItems)
      .where(and(eq(actionItems.type, "PROJECT"), isNull(actionItems.productId)))
      .limit(20)
  } catch {
    rows = []
    ideas = []
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        description="From idle idea to paying product. Move a card when reality changes, not when the pitch does."
      />
      {ideas.length ? (
        <section className="mb-12 space-y-3 border-b border-hairline pb-8">
          <p className="label-caps">Build-this ideas from recent editions</p>
          {ideas.map((idea) => (
            <div key={idea.id} className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-sm">{idea.title}</p>
                <p className="text-xs text-ink-3">{idea.detail}</p>
              </div>
              <PromoteButton itemId={idea.id} />
            </div>
          ))}
        </section>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title="No projects yet."
          detail="Promote a build-this idea above, or add one here. The board keeps every stage change."
        />
      ) : (
        <ProjectBoard products={rows} />
      )}
    </div>
  )
}
