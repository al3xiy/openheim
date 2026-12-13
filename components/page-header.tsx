import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  description,
  children,
  className,
  eyebrow,
}: {
  title: string
  description?: string
  children?: React.ReactNode
  className?: string
  eyebrow?: string
}) {
  return (
    <div className={cn("mb-12 flex flex-wrap items-end justify-between gap-6", className)}>
      <div className="max-w-2xl space-y-3">
        {eyebrow ? <p className="label-caps text-primary">{eyebrow}</p> : null}
        <h1 className="display-title text-4xl lg:text-5xl">{title}</h1>
        {description ? <p className="text-sm leading-relaxed text-ink-2">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  )
}
