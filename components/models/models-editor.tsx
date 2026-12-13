"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { updateModelChainAction } from "@/app/actions/settings"
import { testModelAction } from "@/app/actions/run"
import type { ModelChain } from "@/lib/settings-types"

const ROLES: { key: keyof ModelChain; title: string; hint: string }[] = [
  { key: "fast", title: "Fast", hint: "Analysis batches and query expansion" },
  { key: "smart", title: "Smart", hint: "Synthesis and plan drafting" },
  { key: "fallback", title: "Fallback", hint: "Tried after the primary chain" },
]

export function ModelsEditor({
  initialChain,
  initialLive,
  disabled,
}: {
  initialChain: ModelChain
  initialLive: string[]
  disabled: string[]
}) {
  const router = useRouter()
  const [chain, setChain] = useState<ModelChain>(initialChain)
  const [live, setLive] = useState<string[]>(initialLive)
  const [missing, setMissing] = useState<string[]>([])
  const [pending, startTransition] = useTransition()
  const [testing, setTesting] = useState<string | null>(null)

  function update(role: keyof ModelChain, models: string[]) {
    setChain((current) => ({ ...current, [role]: models }))
  }

  function remove(role: keyof ModelChain, model: string) {
    update(role, chain[role].filter((entry) => entry !== model))
  }

  function add(role: keyof ModelChain, model: string) {
    const value = model.trim()
    if (!value || chain[role].includes(value)) return
    update(role, [...chain[role], value])
  }

  function move(role: keyof ModelChain, index: number, direction: -1 | 1) {
    const next = [...chain[role]]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    update(role, next)
  }

  function save() {
    startTransition(async () => {
      const result = await updateModelChainAction(chain)
      if (result.ok) toast.success(result.message ?? "Saved")
      else toast.error(result.message ?? "Could not save")
      router.refresh()
    })
  }

  function refresh() {
    startTransition(async () => {
      try {
        const response = await fetch("/api/models/refresh", { method: "POST" })
        const data = (await response.json()) as { ok: boolean; models?: string[]; missing?: string[]; error?: string }
        if (!data.ok) {
          toast.error(data.error ?? "Refresh failed")
          return
        }
        setLive(data.models ?? [])
        setMissing(data.missing ?? [])
        toast.success(`${data.models?.length ?? 0} chat models from Groq`)
        router.refresh()
      } catch {
        toast.error("Refresh failed")
      }
    })
  }

  function test(model: string) {
    setTesting(model)
    startTransition(async () => {
      const result = await testModelAction(model)
      if (result.ok) toast.success(result.message ?? "Model works")
      else toast.error(result.message ?? "Model failed")
      setTesting(null)
    })
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={refresh} disabled={pending}>
          Refresh from Groq
        </Button>
        <Button onClick={save} disabled={pending}>Save chain</Button>
        <datalist id="live-models">
          {live.map((model) => (
            <option key={model} value={model} />
          ))}
        </datalist>
        {missing.length ? (
          <span className="text-xs text-ink-3">Missing from Groq: {missing.join(", ")}</span>
        ) : null}
        {disabled.length ? (
          <span className="text-xs text-ink-3">Disabled this session: {disabled.join(", ")}</span>
        ) : null}
      </div>

      {ROLES.map((role) => (
        <section key={role.key} className="space-y-3 border-t border-hairline pt-6">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="label-caps">{role.title}</p>
              <p className="text-xs text-ink-3">{role.hint}</p>
            </div>
          </div>
          <ol className="space-y-2">
            {chain[role.key].map((model, index) => (
              <li key={model} className="flex flex-wrap items-center gap-2 border border-hairline p-2">
                <span className="w-6 font-mono text-xs text-ink-3">{index + 1}</span>
                <span className="flex-1 font-mono text-xs">{model}</span>
                <Button size="xs" variant="ghost" onClick={() => move(role.key, index, -1)} disabled={pending || index === 0}>
                  ↑
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => move(role.key, index, 1)}
                  disabled={pending || index === chain[role.key].length - 1}
                >
                  ↓
                </Button>
                <Button size="xs" variant="outline" onClick={() => test(model)} disabled={pending || testing === model}>
                  {testing === model ? "Testing…" : "Test"}
                </Button>
                <Button size="xs" variant="ghost" onClick={() => remove(role.key, model)} disabled={pending}>
                  Remove
                </Button>
              </li>
            ))}
          </ol>
          <form
            className="flex gap-2"
            action={(formData) => {
              add(role.key, String(formData.get("model") ?? ""))
            }}
          >
            <Input name="model" list="live-models" placeholder="provider/model-id" className="max-w-sm" />
            <Button type="submit" variant="outline">Add</Button>
          </form>
        </section>
      ))}
    </div>
  )
}
