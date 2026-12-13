"use client"

import { useEffect, useRef, useState } from "react"
import { Flag, Mountain, UserRound } from "lucide-react"

import type { ProgressMilestone, ProgressSnapshot } from "@/lib/progress"
import type { DailyQuote } from "@/lib/report/quotes"
import { Badge } from "@/components/ui/badge"

type Point = { x: number; y: number }

export function MountainMap({
  snapshot,
  milestones,
  baseDate,
  quote,
  range,
}: {
  snapshot: ProgressSnapshot
  milestones: ProgressMilestone[]
  baseDate: string
  quote: DailyQuote
  range: { name: string; note: string }
}) {
  const pathRef = useRef<SVGPathElement>(null)
  const [marker, setMarker] = useState<Point>({ x: 90, y: 486 })
  const fraction = Math.max(0.02, Math.min(1, snapshot.levelProgress / 100))

  useEffect(() => {
    const path = pathRef.current
    if (!path) return
    const length = path.getTotalLength()
    const point = path.getPointAtLength(length * fraction)
    setMarker({ x: point.x, y: point.y })
  }, [fraction])

  return (
    <section className="border border-hairline bg-paper">
      <div className="grid lg:grid-cols-[1fr_300px]">
        <div className="relative min-h-[420px] border-b border-hairline p-6 lg:min-h-[520px] lg:border-r lg:border-b-0">
          <div className="absolute top-6 left-6 z-10 space-y-2">
            <Badge variant="outline">The endless mountain</Badge>
            <div>
              <p className="display-title text-5xl leading-none sm:text-6xl">
                {snapshot.altitude.toLocaleString()}
                <span className="ml-1 text-lg">m</span>
              </p>
              <p className="mt-2 text-[10px] tracking-[0.14em] text-ink-3 uppercase">{range.name}</p>
            </div>
            <p className="max-w-xs text-xs text-ink-3">{range.note}</p>
          </div>

          <svg viewBox="0 0 1000 560" className="absolute inset-0 h-full w-full" aria-label="Endless mountain progress">
            <rect width="1000" height="560" fill="transparent" />
            <path d="M0 500 L140 360 L240 430 L340 300 L430 390 L540 250 L640 350 L760 210 L880 330 L1000 240 L1000 560 L0 560Z" fill="#f2f2f2" />
            <path d="M0 560 L0 430 L120 330 L200 380 L310 250 L390 330 L480 210 L570 300 L680 170 L790 280 L900 190 L1000 270 L1000 560Z" fill="#e5e5e5" />
            <path d="M680 170 L790 280 L900 190 L1000 270 L1000 560 L480 560 L590 320 Z" fill="#d4d4d4" />
            <path d="M0 560 L0 480 L100 390 L180 430 L270 330 L350 400 L450 300 L550 390 L650 300 L760 400 L870 320 L1000 410 L1000 560Z" fill="#f7f7f7" />
            <path d="M0 560 L0 510 L90 440 L170 480 L260 390 L340 450 L440 360 L540 440 L640 350 L750 450 L860 380 L1000 460 L1000 560Z" fill="#ffffff" stroke="#e5e5e5" strokeWidth="1" />

            <path
              ref={pathRef}
              d="M 90 500 C 180 470, 160 420, 280 420 S 330 360, 430 350 S 470 280, 580 270 S 620 200, 720 190 S 780 130, 870 110"
              fill="none"
              stroke="#d4d4d4"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="2 8"
              pathLength={100}
            />
            <path
              d="M 90 500 C 180 470, 160 420, 280 420 S 330 360, 430 350 S 470 280, 580 270 S 620 200, 720 190 S 780 130, 870 110"
              fill="none"
              stroke="#0a0a0a"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${Math.max(2, fraction * 100)} 100`}
            />

            <g>
              <circle cx={marker.x} cy={marker.y} r="15" fill="#ffffff" stroke="#0a0a0a" strokeWidth="1.5" />
              <circle cx={marker.x} cy={marker.y} r="4" fill="#0a0a0a" />
            </g>

            <g>
              <circle cx="90" cy="500" r="4" fill="#0a0a0a" />
            </g>

            <g>
              <path d="M870 110 L870 70 L902 82 L870 94" fill="#0a0a0a" />
              <text x="820" y="58" fill="#737373" fontSize="11" fontFamily="monospace">
                next camp
              </text>
            </g>
          </svg>

          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${(marker.x / 1000) * 100}%`, top: `${(marker.y / 560) * 100}%` }}
          >
            <span className="flex size-8 items-center justify-center border border-ink bg-paper text-ink">
              <UserRound className="size-4" />
            </span>
          </div>

          <div className="absolute right-6 bottom-6 left-6 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
            <span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.12em] text-ink-3 uppercase">
              <Mountain className="size-3.5" /> Level {snapshot.level} · base camp {baseDate}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.12em] text-ink-3 uppercase">
              <Flag className="size-3.5" /> {snapshot.xp.toLocaleString()} XP · {snapshot.levelProgress}% to next camp
            </span>
          </div>
        </div>

        <aside className="p-6">
          <p className="label-caps">Quote for the climb</p>
          <p className="mt-3 font-serif text-lg leading-relaxed">“{quote.text}”</p>
          <p className="mt-3 text-xs">{quote.author}</p>
          {quote.role ? <p className="text-[10px] text-ink-3">{quote.role}</p> : null}

          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-hairline pt-4">
            <Stat label="Streak" value={`${snapshot.streakDays}d`} />
            <Stat label="Ticks" value={snapshot.totalTicks} />
            <Stat label="Actions" value={snapshot.actionsDone} />
            <Stat label="Skills" value={snapshot.skillsImproved} />
          </div>

          <div className="mt-6 border-t border-hairline pt-4">
            <p className="label-caps">Latest footprints</p>
            <ul className="mt-3 space-y-2">
              {milestones.slice(0, 5).map((milestone, index) => (
                <li key={`${milestone.date}-${index}`} className="flex gap-2 text-[11px] leading-snug text-ink-2">
                  <span className="mt-1 size-1 shrink-0 bg-ink" />
                  <span>
                    <span className="font-mono text-[9px] text-ink-3">{milestone.date.slice(5)}</span>{" "}
                    {milestone.label}
                  </span>
                </li>
              ))}
              {milestones.length === 0 ? (
                <li className="text-[11px] text-ink-3">
                  Your first footprint appears when you complete an action, goal or skill.
                </li>
              ) : null}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border border-hairline p-2.5">
      <p className="display-title text-2xl">{value}</p>
      <p className="text-[9px] tracking-[0.12em] text-ink-3 uppercase">{label}</p>
    </div>
  )
}
