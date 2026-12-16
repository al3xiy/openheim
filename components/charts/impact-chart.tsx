"use client"

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { WeeklyImpact } from "@/lib/metrics/impact"

export function ImpactChart({ data }: { data: WeeklyImpact[] }) {
  const hasData = data.some(
    (point) => point.actionsDone > 0 || point.skillDelta > 0 || point.shipped > 0,
  )
  return (
    <div className="space-y-2">
      <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 900, height: 256 }}>
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="impact-pop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--hairline)" vertical={false} strokeDasharray="2 6" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10, fill: "var(--ink-3)" }}
            tickFormatter={(value: string) => value.slice(5)}
            axisLine={{ stroke: "var(--hairline)" }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: "var(--ink-3)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              fontSize: 12,
              boxShadow: "0 12px 30px -18px rgba(0, 0, 0, 0.35)",
            }}
            labelStyle={{ color: "var(--foreground)" }}
          />
          <Area
            type="monotone"
            dataKey="impact"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="url(#impact-pop)"
            dot={{ r: 2.5, fill: "var(--chart-1)", strokeWidth: 0 }}
            activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--paper)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      </div>
      {!hasData ? (
        <p className="text-[11px] italic text-ink-3">
          No completed actions yet — the trend line moves as work lands.
        </p>
      ) : null}
    </div>
  )
}
