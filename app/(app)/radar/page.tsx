import { desc, eq } from "drizzle-orm"

import { getDb } from "@/db"
import { actionItems } from "@/db/schema"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/ui/card"
import { RadarBoard } from "@/components/work/radar-board"

export const dynamic = "force-dynamic"

export default async function RadarPage() {
  let entries: (typeof actionItems.$inferSelect)[] = []
  try {
    entries = await getDb()
      .select()
      .from(actionItems)
      .where(eq(actionItems.type, "TECH"))
      .orderBy(desc(actionItems.createdAt))
      .limit(100)
  } catch {
    entries = []
  }

  return (
    <div>
      <PageHeader
        title="Tech radar"
        description="Technologies worth studying. Move entries as the evidence changes; the move history stays in the notes."
      />
      {entries.length === 0 ? (
        <EmptyState
          title="The radar is empty."
          detail="Tech entries arrive with reports. Run an edition to populate the four rings."
        />
      ) : (
        <RadarBoard entries={entries} />
      )}
    </div>
  )
}
