import * as React from "react"

import { cn } from "@/lib/utils"

function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex items-center border border-hairline px-2 py-0.5 text-[11px] tracking-[0.14em] uppercase text-ink-2",
        className,
      )}
      {...props}
    />
  )
}

export { Badge }
