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
            <linearGradient id="impact-blue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e2e8f0" vertical={false} strokeDasharray="2 6" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10, fill: "#64748b" }}
            tickFormatter={(value: string) => value.slice(5)}
            axisLine={{ stroke: "#e2e8f0" }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              background: "#ffffff",
              border: "1px solid #bfdbfe",
              borderRadius: 12,
              fontSize: 12,
              boxShadow: "0 12px 30px -18px rgba(37, 99, 235, 0.45)",
            }}
            labelStyle={{ color: "#0f172a" }}
          />
          <Area
            type="monotone"
            dataKey="impact"
            stroke="#2563eb"
            strokeWidth={2}
            fill="url(#impact-blue)"
            dot={{ r: 2.5, fill: "#2563eb", strokeWidth: 0 }}
            activeDot={{ r: 4, fill: "#1d4ed8", stroke: "#ffffff", strokeWidth: 2 }}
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
