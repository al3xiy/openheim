import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("h-4 w-full bg-hairline/60", className)}
      {...props}
    />
  )
}

export { Skeleton }
