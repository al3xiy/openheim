import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 border border-hairline bg-transparent px-3 py-1 text-sm outline-none transition-colors placeholder:text-ink-3 focus-visible:border-ink disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-ink",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
