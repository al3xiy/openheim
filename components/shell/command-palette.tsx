"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Command } from "cmdk"
import { toast } from "sonner"

import { dispatchNowAction, researchOnlyAction } from "@/app/actions/run"

const NAV = [
  { label: "Overview", href: "/" },
  { label: "Agent", href: "/agent" },
  { label: "Reports", href: "/reports" },
  { label: "Actions", href: "/actions" },
  { label: "Plans", href: "/plans" },
  { label: "Research queue", href: "/research-queue" },
  { label: "Tech radar", href: "/radar" },
  { label: "Projects", href: "/projects" },
  { label: "Growth", href: "/growth" },
  { label: "The climb", href: "/progress" },
  { label: "Calendar", href: "/calendar" },
  { label: "Schedule", href: "/schedule" },
  { label: "Sources", href: "/sources" },
  { label: "Models", href: "/models" },
  { label: "Settings", href: "/settings" },
]

export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [, startTransition] = useTransition()

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  function go(href: string) {
    setOpen(false)
    router.push(href)
  }

  function run(action: "now" | "research") {
    setOpen(false)
    startTransition(async () => {
      const result = action === "now" ? await dispatchNowAction() : await researchOnlyAction()
      if (result.ok) {
        toast.success(result.message ?? "Run started")
        router.push("/agent")
        router.refresh()
      } else {
        toast.error(result.message ?? "Could not start")
      }
    })
  }

  async function sendTest() {
    setOpen(false)
    try {
      const response = await fetch("/api/email/test", { method: "POST" })
      const data = (await response.json()) as { ok: boolean; error?: string }
      if (data.ok) toast.success("Test email sent")
      else toast.error(data.error ?? "Test email failed")
    } catch {
      toast.error("Test email failed")
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden border border-hairline px-2.5 py-1 font-mono text-[10px] text-ink-3 transition-colors hover:border-ink hover:text-ink md:inline-flex"
        aria-label="Open command palette"
      >
        ⌘K
      </button>
      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Command palette"
        className="fixed top-[18%] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 border border-ink bg-paper"
        overlayClassName="fixed inset-0 z-40 bg-paper/80 backdrop-blur-[2px]"
      >
        <Command.Input
          placeholder="Search commands…"
          className="h-12 w-full border-b border-hairline bg-transparent px-4 text-sm outline-none"
        />
        <Command.List className="max-h-[340px] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-sm text-ink-3">No matches.</Command.Empty>
          <Command.Group heading="Run" className="[&_[cmdk-group-heading]]:label-caps [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
            <Item onSelect={() => run("now")}>Run research now</Item>
            <Item onSelect={() => run("research")}>Research only</Item>
            <Item onSelect={() => go("/schedule")}>Set send time…</Item>
            <Item onSelect={sendTest}>Send test email</Item>
          </Command.Group>
          <Command.Group heading="Go to" className="[&_[cmdk-group-heading]]:label-caps [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
            {NAV.map((item) => (
              <Item key={item.href} onSelect={() => go(item.href)}>
                {item.label}
              </Item>
            ))}
          </Command.Group>
        </Command.List>
      </Command.Dialog>
    </>
  )
}

function Item({ children, onSelect }: { children: React.ReactNode; onSelect: () => void }) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="cursor-pointer px-3 py-2 text-sm text-ink-2 data-[selected=true]:bg-muted data-[selected=true]:text-ink"
    >
      {children}
    </Command.Item>
  )
}
