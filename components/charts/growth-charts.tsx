"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "@/lib/utils"

const tooltipStyle = {
  background: "#ffffff",
  border: "1px solid #0a0a0a",
  borderRadius: 0,
  fontSize: 12,
}

export function UsefulnessChart({ data }: { data: { week: string; usefulness: number; actedOn: number }[] }) {
  if (!data.some((point) => point.usefulness > 0)) {
    return <p className="py-8 font-serif text-sm italic text-ink-3">Not enough ratings yet.</p>
  }
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -30, bottom: 0 }}>
          <CartesianGrid stroke="#e5e5e5" vertical={false} strokeDasharray="1 4" />
          <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#737373" }} tickFormatter={(v: string) => v.slice(5)} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="usefulness" fill="#0a0a0a" radius={0} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function GoalBars({
  goals,
}: {
  goals: { id: string; title: string; current: number; target: number | null; metricLabel: string | null }[]
}) {
  if (goals.length === 0) {
    return <p className="py-8 font-serif text-sm italic text-ink-3">No goals yet.</p>
  }
  return (
    <div className="space-y-5">
      {goals.map((goal) => {
        const target = goal.target ?? 0
        const pct = target > 0 ? Math.min(100, Math.round((goal.current / target) * 100)) : 0
        return (
          <div key={goal.id} className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-sm">{goal.title}</p>
              <span className="font-mono text-xs text-ink-3">
                {goal.current} / {target || "—"} {goal.metricLabel ?? ""}
              </span>
            </div>
            <div className="h-px w-full bg-hairline">
              <div className="h-px bg-ink" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function SkillGrowthChart({
  series,
}: {
  series: { name: string; points: { at: string; level: number }[] }[]
}) {
  const active = series.filter((skill) => skill.points.length > 1)
  if (active.length === 0) {
    return <p className="py-8 font-serif text-sm italic text-ink-3">Rate skills twice to see movement.</p>
  }
  const dates = [...new Set(active.flatMap((skill) => skill.points.map((point) => point.at.slice(0, 10))))].sort()
  const data = dates.map((date) => {
    const row: Record<string, string | number> = { date }
    for (const skill of active) {
      const latest = skill.points.filter((point) => point.at.slice(0, 10) <= date).at(-1)
      if (latest) row[skill.name] = latest.level
    }
    return row
  })
  const shades = ["#0a0a0a", "#404040", "#737373", "#a3a3a3", "#d4d4d4"]
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -30, bottom: 0 }}>
          <CartesianGrid stroke="#e5e5e5" vertical={false} strokeDasharray="1 4" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#737373" }} tickFormatter={(v: string) => v.slice(5)} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          {active.slice(0, 5).map((skill, index) => (
            <Line key={skill.name} type="monotone" dataKey={skill.name} stroke={shades[index % shades.length]} strokeWidth={1} dot={false} strokeDasharray={index === 0 ? undefined : "4 3"} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Funnel({ counts }: { counts: { stage: string; count: number; mrr: number }[] }) {
  return (
    <div className="space-y-2">
      {counts.map((entry) => (
        <div key={entry.stage} className="flex items-center gap-3">
          <span className="w-24 text-[10px] tracking-[0.1em] text-ink-3 uppercase">{entry.stage}</span>
          <div className="h-4 flex-1 bg-hairline/50">
            <div
              className="h-4 bg-ink"
              style={{ width: `${Math.min(100, entry.count * 20)}%` }}
            />
          </div>
          <span className="w-10 text-right font-mono text-xs">{entry.count}</span>
        </div>
      ))}
      <p className="pt-2 font-mono text-xs text-ink-3">
        Total MRR ${counts.reduce((sum, entry) => sum + entry.mrr, 0).toFixed(0)}
      </p>
    </div>
  )
}

export function SentimentSparks({
  topics,
}: {
  topics: { topic: string; points: number[] }[]
}) {
  if (topics.length === 0) {
    return <p className="py-8 font-serif text-sm italic text-ink-3">No findings yet.</p>
  }
  return (
    <div className="space-y-4">
      {topics.slice(0, 6).map((topic) => {
        const data = topic.points.map((value, index) => ({ index, value }))
        return (
          <div key={topic.topic} className="flex items-center gap-4">
            <span className="w-40 truncate text-xs text-ink-2">{topic.topic}</span>
            <div className="h-8 w-32">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <Line type="monotone" dataKey="value" stroke="#0a0a0a" strokeWidth={1} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <span className="font-mono text-[10px] text-ink-3">
              {topic.points.at(-1)?.toFixed(2)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function ConsistencyGrid({ dates }: { dates: string[] }) {
  const set = new Set(dates)
  const today = new Date()
  const cells: { key: string; active: boolean }[] = []
  for (let offset = 83; offset >= 0; offset--) {
    const date = new Date(today.getTime() - offset * 86_400_000)
    const key = date.toISOString().slice(0, 10)
    cells.push({ key, active: set.has(key) })
  }
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-1">
      {cells.map((cell) => (
        <span
          key={cell.key}
          title={cell.key}
          className={cn("size-2.5", cell.active ? "bg-ink" : "bg-hairline/70")}
        />
      ))}
    </div>
  )
}

export function HoursChart({ data }: { data: { date: string; learned: number; built: number }[] }) {
  if (data.length === 0) {
    return <p className="py-8 font-serif text-sm italic text-ink-3">Log a day to start the record.</p>
  }
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -30, bottom: 0 }}>
          <CartesianGrid stroke="#e5e5e5" vertical={false} strokeDasharray="1 4" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#737373" }} tickFormatter={(v: string) => v.slice(5)} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="learned" stackId="hours" fill="#0a0a0a" radius={0} />
          <Bar dataKey="built" stackId="hours" fill="#d4d4d4" radius={0} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
