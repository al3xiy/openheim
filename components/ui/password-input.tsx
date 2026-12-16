"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"

import { Input } from "./input"
import { cn } from "@/lib/utils"

/**
 * Password field with a show/hide eye toggle. State is per-field and
 * starts hidden; the toggle is a real button (keyboard reachable,
 * aria-pressed) so masking is never a barrier to checking what was typed.
 */
function PasswordInput({ className, ...props }: React.ComponentProps<"input">) {
  const [visible, setVisible] = React.useState(false)
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("pr-10", className)}
      />
      <button
        type="button"
        aria-label={visible ? "Hide passcode" : "Show passcode"}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-ink-3 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        {visible ? (
          <EyeOff className="size-4" strokeWidth={1.5} />
        ) : (
          <Eye className="size-4" strokeWidth={1.5} />
        )}
      </button>
    </div>
  )
}

export { PasswordInput }
