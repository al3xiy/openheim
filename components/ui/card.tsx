import * as React from "react"

import { cn } from "@/lib/utils"

function HairlineCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="hairline-card"
      className={cn(
        "border border-hairline bg-paper p-6 transition-colors duration-300 hover:border-ink",
        className,
      )}
      {...props}
    />
  )
}

function StatNumeral({
  value,
  label,
  className,
}: {
  value: React.ReactNode
  label: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="display-title text-5xl leading-none">{value}</span>
      <span className="label-caps">{label}</span>
    </div>
  )
}

function EmptyState({
  title,
  detail,
  action,
}: {
  title: string
  detail?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-4 py-24">
      <p className="display-title text-3xl text-ink-2">{title}</p>
      {detail ? <p className="max-w-md text-sm text-ink-3">{detail}</p> : null}
      {action}
    </div>
  )
}

export { EmptyState, HairlineCard, StatNumeral }
