"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bot,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Compass,
  Cpu,
  FileText,
  Gauge,
  GitBranch,
  ListChecks,
  Mountain,
  Newspaper,
  Rss,
  Settings2,
  Target,
  TrendingUp,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { BRAND } from "@/lib/brand"

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }

const GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Overview", items: [{ href: "/", label: "Overview", icon: Gauge }] },
  {
    label: "Agent",
    items: [
      { href: "/agent", label: "Agent console", icon: Bot },
      { href: "/reports", label: "Reports", icon: FileText },
      { href: "/tech", label: "Tech", icon: Cpu },
      { href: "/panel", label: "Panel", icon: Newspaper },
      { href: "/threads", label: "Threads", icon: GitBranch },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/actions", label: "Actions", icon: CheckCircle2 },
      { href: "/plans", label: "Plans", icon: ListChecks },
      { href: "/research-queue", label: "Research queue", icon: Target },
      { href: "/radar", label: "Tech radar", icon: Compass },
      { href: "/projects", label: "Projects", icon: TrendingUp },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/growth", label: "Growth", icon: TrendingUp },
      { href: "/progress", label: "The climb", icon: Mountain },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/growth/goals", label: "Goals", icon: Target },
      { href: "/growth/skills", label: "Skills", icon: Cpu },
      { href: "/growth/log", label: "Log", icon: FileText },
    ],
  },
  {
    label: "Control",
    items: [
      { href: "/schedule", label: "Schedule", icon: CalendarClock },
      { href: "/sources", label: "Sources", icon: Rss },
      { href: "/models", label: "Models", icon: Cpu },
      { href: "/settings", label: "Settings", icon: Settings2 },
    ],
  },
]

export function Sidebar({
  collapsed,
  mobileOpen,
  onClose,
}: {
  collapsed: boolean
  mobileOpen: boolean
  onClose: () => void
}) {
  const pathname = usePathname()

  const body = (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 items-center border-b border-hairline px-6", collapsed && "justify-center px-2")}>
        <Link href="/" className="display-title text-2xl tracking-wide" onClick={onClose}>
          {collapsed ? "O" : BRAND.name}
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-8" aria-label="Main">
        {GROUPS.map((group) => (
          <div key={group.label} className="mb-7">
            {!collapsed ? <p className="label-caps mb-2 px-3">{group.label}</p> : null}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-ink-2 transition-colors hover:bg-muted hover:text-ink",
                        active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <item.icon className="size-4 shrink-0" strokeWidth={1.25} />
                      {!collapsed ? <span>{item.label}</span> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className={cn("border-t border-hairline px-6 py-4", collapsed && "px-2 text-center")}>
        <p className="text-[10px] tracking-[0.14em] text-ink-3 uppercase">
          {collapsed ? "EAT" : "Nairobi · EAT"}
        </p>
      </div>
    </div>
  )

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-hairline bg-paper transition-[width] duration-300 lg:block",
          collapsed ? "w-[76px]" : "w-[248px]",
        )}
      >
        {body}
      </aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-paper/80 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <div className="absolute inset-y-0 left-0 w-[280px] border-r border-hairline bg-paper">
            <button
              className="absolute top-5 right-4 z-10"
              onClick={onClose}
              aria-label="Close menu"
            >
              <X className="size-4" strokeWidth={1.25} />
            </button>
            {body}
          </div>
        </div>
      ) : null}
    </>
  )
}
