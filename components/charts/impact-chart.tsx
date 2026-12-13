"use client"

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { WeeklyImpact } from "@/lib/metrics/impact"
import { EmptyState } from "@/components/ui/card"

export function ImpactChart({ data }: { data: WeeklyImpact[] }) {
  const hasData = data.some(
    (point) => point.actionsDone > 0 || point.skillDelta > 0 || point.shipped > 0,
  )
  if (!hasData) {
    return (
      <EmptyState
        title="Not enough data yet — need 14 days."
        detail="Impact is built from completed actions, skill movement and shipped work."
      />
    )
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid stroke="#e5e5e5" vertical={false} strokeDasharray="1 4" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10, fill: "#737373" }}
            tickFormatter={(value: string) => value.slice(5)}
            axisLine={{ stroke: "#e5e5e5" }}
            tickLine={false}
          />
          <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              background: "#ffffff",
              border: "1px solid #0a0a0a",
              borderRadius: 0,
              fontSize: 12,
            }}
            labelStyle={{ color: "#0a0a0a" }}
          />
          <Line type="monotone" dataKey="impact" stroke="#0a0a0a" strokeWidth={1.25} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
