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
        title="Projects & MVPs"
        description="From idle idea to paying product. Every idea is judged first on Kenyan market need and a Kenyan niche, then on whether it can travel globally."
      />

      <section className="mb-12 grid gap-4 border-b border-hairline pb-8 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Kenyan market need",
            detail: "Solves a paid problem for SMEs, SACCOs, fintechs, farmers, clinics, schools or logistics teams.",
          },
          {
            title: "Kenyan niche",
            detail: "Uses local distribution, trust, language, M-Pesa rails or regulation as a moat.",
          },
          {
            title: "Global overlap",
            detail: "Starts in Kenya, then travels to East Africa, the diaspora or other emerging markets.",
          },
          {
            title: "Evidence before code",
            detail: "One cheap test: a customer interview, landing page, manual run or pre-sale.",
          },
        ].map((lens) => (
          <div key={lens.title} className="border border-hairline bg-paper p-4">
            <p className="text-sm">{lens.title}</p>
            <p className="mt-1 text-xs text-ink-3">{lens.detail}</p>
          </div>
        ))}
      </section>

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
