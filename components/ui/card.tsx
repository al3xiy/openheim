import * as React from "react"

import { cn } from "@/lib/utils"

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-xl border border-hairline bg-paper p-6 transition-colors duration-300", className)}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-2", className)} {...props} />
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-title" className={cn("text-lg leading-tight", className)} {...props} />
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-description" className={cn("text-sm text-ink-2", className)} {...props} />
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-action" className={cn("self-start", className)} {...props} />
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn(className)} {...props} />
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center gap-2", className)} {...props} />
}

/** The original Openheim hairline card. */
function HairlineCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="hairline-card"
      className={cn(
        "rounded-xl border border-hairline bg-paper p-6 transition-colors duration-300 hover:border-ink",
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

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  EmptyState,
  HairlineCard,
  StatNumeral,
}
