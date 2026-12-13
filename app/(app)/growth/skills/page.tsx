import { getDb } from "@/db"
import { skillRatings, skills } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { AddSkillForm, SkillRating } from "@/components/work/growth-forms"
import { EmptyState } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default async function SkillsPage() {
  let skillRows: (typeof skills.$inferSelect)[] = []
  let ratingRows: (typeof skillRatings.$inferSelect)[] = []
  try {
    const db = getDb()
    skillRows = await db.select().from(skills)
    ratingRows = await db.select().from(skillRatings).orderBy(skillRatings.at)
  } catch {
    skillRows = []
  }

  const groups = new Map<string, typeof skillRows>()
  for (const skill of skillRows) {
    groups.set(skill.group, [...(groups.get(skill.group) ?? []), skill])
  }

  return (
    <div className="space-y-12">
      <PageHeader
        title="Skills"
        description="Self-rate honestly, 0-5. The growth chart reads the history, not the optimism."
      />
      <AddSkillForm />
      {skillRows.length === 0 ? (
        <EmptyState title="No skills tracked." detail="Seed the database, or add a skill above." />
      ) : (
        [...groups.entries()].map(([group, items]) => (
          <section key={group} className="border-t border-hairline pt-6">
            <p className="label-caps mb-4">{group}</p>
            <div className="space-y-4">
              {items.map((skill) => {
                const ratings = ratingRows.filter((rating) => rating.skillId === skill.id)
                const latest = ratings.at(-1)?.level ?? null
                return (
                  <div key={skill.id} className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm">{skill.name}</p>
                      <p className="text-xs text-ink-3">
                        {ratings.length} rating{ratings.length === 1 ? "" : "s"}
                        {ratings.length ? ` · last ${ratings.at(-1)!.at.toISOString().slice(0, 10)}` : ""}
                      </p>
                    </div>
                    <SkillRating skillId={skill.id} latest={latest} />
                  </div>
                )
              })}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
