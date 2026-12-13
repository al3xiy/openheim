import { desc } from "drizzle-orm"

import { getDb } from "@/db"
import { achievements, dailyLogs } from "@/db/schema"
import { localDateString } from "@/lib/time"
import { PageHeader } from "@/components/page-header"
import { AchievementForm, DailyLogForm } from "@/components/work/growth-forms"

export const dynamic = "force-dynamic"

export default async function GrowthLogPage() {
  const today = localDateString(new Date())
  let logs: (typeof dailyLogs.$inferSelect)[] = []
  let achievementsRows: (typeof achievements.$inferSelect)[] = []
  try {
    const db = getDb()
    logs = await db.select().from(dailyLogs).orderBy(desc(dailyLogs.localDate)).limit(30)
    achievementsRows = await db
      .select()
      .from(achievements)
      .orderBy(desc(achievements.at))
      .limit(50)
  } catch {
    logs = []
    achievementsRows = []
  }
  const todayLog = logs.find((log) => log.localDate === today) ?? null

  return (
    <div className="space-y-12">
      <PageHeader
        title="Log"
        description="A day remembered is a day that compounds. Hours, shipped work and achievements."
      />
      <section className="space-y-4">
        <p className="label-caps">Today · {today}</p>
        <DailyLogForm initial={todayLog} />
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Recent days</p>
        {logs.length === 0 ? (
          <p className="text-sm text-ink-3">No days logged yet.</p>
        ) : (
          <div className="border-t border-hairline">
            {logs.map((log) => (
              <div key={log.id} className="grid gap-2 border-b border-hairline py-3 text-sm md:grid-cols-[120px_120px_1fr_80px]">
                <span className="font-mono text-xs text-ink-3">{log.localDate}</span>
                <span className="font-mono text-xs">learned {log.hoursLearned}h · built {log.hoursBuilt}h</span>
                <span className="text-xs text-ink-2">{log.note ?? ""}</span>
                <span className="text-[10px] uppercase text-ink-3">{log.shipped ? "shipped" : ""}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Achievements</p>
        <AchievementForm />
        <div className="space-y-3 pt-2">
          {achievementsRows.map((achievement) => (
            <div key={achievement.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline py-3">
              <div>
                <p className="text-sm">{achievement.title}</p>
                {achievement.detail ? <p className="text-xs text-ink-3">{achievement.detail}</p> : null}
              </div>
              <p className="font-mono text-[10px] uppercase text-ink-3">
                {achievement.category} · {achievement.points}pt · {achievement.at.toISOString().slice(0, 10)}
              </p>
            </div>
          ))}
          {achievementsRows.length === 0 ? <p className="text-sm text-ink-3">No achievements logged yet.</p> : null}
        </div>
      </section>
    </div>
  )
}
