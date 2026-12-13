"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { Product } from "@/db/schema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createProjectAction, moveProjectStageAction } from "@/app/actions/work"

const STAGES = ["IDEA", "VALIDATING", "BUILDING", "LAUNCHED", "PAYING"] as const

export function ProjectBoard({ products }: { products: Product[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState("")
  const [pitch, setPitch] = useState("")
  const [customer, setCustomer] = useState("")

  function create() {
    startTransition(async () => {
      const result = await createProjectAction({ name, pitch, customer })
      if (result.ok) {
        toast.success(result.message ?? "Created")
        setName("")
        setPitch("")
        setCustomer("")
      } else {
        toast.error(result.message ?? "Could not create")
      }
      router.refresh()
    })
  }

  function move(id: string, stage: (typeof STAGES)[number]) {
    startTransition(async () => {
      const result = await moveProjectStageAction({ id, stage })
      if (result.ok) toast.success(result.message ?? "Moved")
      else toast.error(result.message ?? "Could not move")
      router.refresh()
    })
  }

  return (
    <div className="space-y-10">
      <div className="grid gap-3 border border-hairline p-5 md:grid-cols-[1fr_1.4fr_1fr_auto] md:items-end">
        <div className="space-y-1">
          <Label htmlFor="project-name">Name</Label>
          <Input id="project-name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="project-pitch">Pitch</Label>
          <Input id="project-pitch" value={pitch} onChange={(event) => setPitch(event.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="project-customer">Customer</Label>
          <Input id="project-customer" value={customer} onChange={(event) => setCustomer(event.target.value)} />
        </div>
        <Button onClick={create} disabled={pending || !name.trim()}>
          Add project
        </Button>
      </div>

      <div className="grid gap-5 overflow-x-auto md:grid-cols-5">
        {STAGES.map((stage) => {
          const items = products.filter((product) => product.stage === stage)
          return (
            <section key={stage} className="min-w-[180px] border-t border-ink pt-3">
              <div className="mb-3 flex items-baseline justify-between">
                <p className="label-caps">{stage}</p>
                <span className="font-mono text-xs text-ink-3">{items.length}</span>
              </div>
              <div className="space-y-3">
                {items.map((product) => (
                  <article key={product.id} className="border border-hairline p-3">
                    <p className="text-sm leading-snug">{product.name}</p>
                    <p className="mt-1 line-clamp-3 text-xs text-ink-2">{product.pitch}</p>
                    {product.customer ? (
                      <p className="mt-2 text-[10px] uppercase text-ink-3">{product.customer}</p>
                    ) : null}
                    <p className="mt-2 font-mono text-[10px] text-ink-3">${product.mrrUsd}/mo</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {STAGES.filter((target) => target !== stage).map((target) => (
                        <button
                          key={target}
                          onClick={() => move(product.id, target)}
                          disabled={pending}
                          className="border border-hairline px-1.5 py-0.5 text-[8px] tracking-[0.08em] uppercase text-ink-3 hover:border-ink hover:text-ink"
                        >
                          {target}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
                {items.length === 0 ? <p className="text-xs text-ink-3">Empty.</p> : null}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
