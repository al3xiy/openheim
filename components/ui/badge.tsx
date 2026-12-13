import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center border px-2 py-0.5 text-[11px] tracking-[0.14em] uppercase",
  {
    variants: {
      variant: {
        default: "border-hairline bg-transparent text-ink-2",
        secondary: "border-hairline bg-muted text-ink",
        outline: "border-hairline bg-transparent text-ink",
        muted: "border-transparent bg-muted text-ink-3",
        success: "border-ink bg-ink text-paper",
        warning: "border-ink bg-paper text-ink",
        danger: "border-ink bg-paper text-ink",
        info: "border-hairline bg-paper text-ink-2",
        violet: "border-hairline bg-muted text-ink",
        pink: "border-hairline bg-muted text-ink",
        teal: "border-hairline bg-muted text-ink",
        orange: "border-hairline bg-muted text-ink",
        destructive: "border-ink bg-paper text-ink",
        link: "border-transparent bg-transparent p-0 text-ink underline underline-offset-4",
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
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
