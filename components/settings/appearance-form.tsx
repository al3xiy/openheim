"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check } from "lucide-react"

import { updateThemeAction } from "@/app/actions/settings"
import { THEMES, type ThemeId } from "@/lib/theme"
import { cn } from "@/lib/utils"

/**
 * Appearance — one click repaints the whole system. The attribute flip is
 * instant (all colour tokens are CSS variables keyed off data-theme);
 * the server action persists the choice in settings.theme and the root
 * layout re-renders with it, so it sticks on the passcode screen too.
 */
export function AppearanceForm({ currentTheme }: { currentTheme: ThemeId }) {
  const router = useRouter()
  const [active, setActive] = useState<ThemeId>(currentTheme)
  const [pending, startTransition] = useTransition()

  // The instant repaint: every colour token keys off this attribute.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", active)
  }, [active])

  function apply(id: ThemeId) {
    if (id === active || pending) return
    const previous = active
    setActive(id)
    startTransition(async () => {
      const result = await updateThemeAction(id)
      if (!result.ok) {
        setActive(previous)
        toast.error(result.message ?? "Could not apply theme")
        return
      }
      toast.success(result.message ?? "Theme applied")
      router.refresh()
    })
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {THEMES.map((theme) => {
        const selected = theme.id === active
        const preview = theme.preview
        return (
          <button
            key={theme.id}
            type="button"
            aria-pressed={selected}
            disabled={pending}
            onClick={() => apply(theme.id)}
            className={cn(
              "group overflow-hidden rounded-xl border text-left transition-all disabled:opacity-60",
              selected
                ? "border-primary ring-2 ring-primary/30"
                : "border-hairline hover:border-primary/50",
            )}
          >
            {/* Mini preview painted with the theme's own colours */}
            <span
              className="relative block h-28 overflow-hidden"
              style={{ backgroundColor: preview.canvas }}
              aria-hidden
            >
              <span
                className="absolute inset-x-4 top-4 block rounded-lg border p-3 shadow-sm"
                style={{ backgroundColor: preview.paper, borderColor: preview.ink + "22" }}
              >
                <span
                  className="block h-2 w-16 rounded-full"
                  style={{ backgroundColor: preview.ink }}
                />
                <span
                  className="mt-2 block h-1.5 w-24 rounded-full opacity-60"
                  style={{ backgroundColor: preview.soft }}
                />
                <span
                  className="mt-3 inline-block rounded-md px-2.5 py-1 text-[8px] font-semibold tracking-[0.14em] uppercase"
                  style={{ backgroundColor: preview.pop, color: preview.popForeground }}
                >
                  Button
                </span>
              </span>
              <span
                className="absolute -right-5 -bottom-7 size-16 rounded-full border-4 opacity-70"
                style={{ borderColor: preview.pop }}
              />
              <span
                className="absolute top-3 right-4 size-3 rounded-full"
                style={{ backgroundColor: preview.pop }}
              />
            </span>

            <span className="block space-y-1.5 p-4">
              <span className="flex items-center justify-between gap-2">
                <span className="font-serif text-lg text-ink">{theme.name}</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-[0.1em] uppercase"
                  style={{ backgroundColor: preview.pop, color: preview.popForeground }}
                >
                  {theme.popName}
                </span>
              </span>
              <span className="block text-xs leading-relaxed text-ink-2">{theme.story}</span>
              <span className="flex items-center gap-1.5 pt-1 text-[10px] font-semibold tracking-[0.12em] uppercase">
                {selected ? (
                  <span className="flex items-center gap-1.5 text-primary">
                    <Check className="size-3.5" strokeWidth={2} /> Active everywhere
                  </span>
                ) : (
                  <span className="text-ink-3 group-hover:text-primary">Apply theme</span>
                )}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
