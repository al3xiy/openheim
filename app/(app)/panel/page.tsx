import {
  getEntityStats,
  getFindingsByDay,
  getReportArchive,
  getTopicStats,
} from "@/lib/archive"
import { getSettings } from "@/lib/settings"
import { PageHeader } from "@/components/page-header"
import { PanelView } from "@/components/panel/panel-view"
import { EmptyState } from "@/components/ui/card"

export const dynamic = "force-dynamic"

/**
 * Panel — the archive as newspapers: every edition's front page, the
 * topics and companies that keep featuring, and a calendar that pins
 * each day's report onto its date.
 */
export default async function PanelPage() {
  const settings = await getSettings()
  const [reports, findingsByDay] = await Promise.all([
    getReportArchive(366),
    getFindingsByDay(366),
  ])
  const [topicStats, entityStats] = await Promise.all([
    getTopicStats(findingsByDay),
    getEntityStats(findingsByDay),
  ])

  return (
    <div>
      <PageHeader
        title="Panel"
        description="Every edition as a newspaper, the names and topics that keep recurring, and the calendar they were filed on."
      />
      {reports.length === 0 ? (
        <EmptyState
          title="No newspapers yet."
          detail="The first edition will take its place on the panel — and on its calendar date — after the next run."
        />
      ) : (
        <PanelView
          reports={reports}
          topicStats={topicStats}
          entityStats={entityStats}
          timezone={settings.timezone}
        />
      )}
    </div>
  )
}
