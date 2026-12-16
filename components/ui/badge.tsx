import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-accent text-primary",
        secondary: "border-hairline bg-muted text-ink-2",
        outline: "border-hairline bg-paper text-ink-2",
        muted: "border-transparent bg-muted text-ink-3",
        success: "border-emerald-200 bg-emerald-50 text-emerald-700",
        warning: "border-amber-200 bg-amber-50 text-amber-800",
        danger: "border-rose-200 bg-rose-50 text-rose-700",
        destructive: "border-rose-200 bg-rose-50 text-rose-700",
        info: "border-primary/30 bg-accent text-primary",
        violet: "border-violet-200 bg-violet-50 text-violet-700",
        pink: "border-pink-200 bg-pink-50 text-pink-700",
        teal: "border-teal-200 bg-teal-50 text-teal-700",
        orange: "border-orange-200 bg-orange-50 text-orange-800",
        link: "border-transparent bg-transparent p-0 text-primary underline underline-offset-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

function Badge({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
