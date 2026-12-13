"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowUpRight, Plus } from "lucide-react"

import type { Product } from "@/db/schema"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createProjectAction, moveProjectStageAction } from "@/app/actions/work"

const STAGES = ["IDEA", "VALIDATING", "BUILDING", "LAUNCHED", "PAYING"] as const
const LABELS: Record<(typeof STAGES)[number], string> = {
  IDEA: "Idea",
  VALIDATING: "Validating",
  BUILDING: "Building",
  LAUNCHED: "Launched",
  PAYING: "Paying",
}

export function ProjectBoard({ products }: { products: Product[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState("")
  const [pitch, setPitch] = useState("")
  const [customer, setCustomer] = useState("")
  const [kenyaFit, setKenyaFit] = useState(4)
  const [globalPotential, setGlobalPotential] = useState(3)
  const [marketNotes, setMarketNotes] = useState("")

  function create() {
    startTransition(async () => {
      const result = await createProjectAction({
        name,
        pitch,
        customer,
        kenyaFit,
        globalPotential,
        marketNotes,
      })
      if (result.ok) {
        toast.success(result.message ?? "Created")
        setName("")
        setPitch("")
        setCustomer("")
        setMarketNotes("")
        setShowForm(false)
        if (result.productId) router.push(`/projects/${result.productId}`)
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-caps">Portfolio</p>
          <p className="text-sm text-ink-3">
            Move a card only when reality changes. Open a project for the full market lens.
          </p>
        </div>
        <Button variant={showForm ? "outline" : "default"} onClick={() => setShowForm((value) => !value)}>
          <Plus className="size-3.5" /> {showForm ? "Close" : "New project"}
        </Button>
      </div>

      {showForm ? (
        <div className="border border-hairline bg-paper p-6">
          <p className="mb-4 text-sm">Add a project or MVP</p>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="project-name">Name</Label>
              <Input
                id="project-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. M-Pesa reconciliation desk"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="project-pitch">Pitch</Label>
              <Input
                id="project-pitch"
                value={pitch}
                onChange={(event) => setPitch(event.target.value)}
                placeholder="One sentence a Kenyan customer would understand"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="project-customer">Customer</Label>
              <Input
                id="project-customer"
                value={customer}
                onChange={(event) => setCustomer(event.target.value)}
                placeholder="SACCO, SME, boda fleet…"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="project-kenya">Kenya fit (1–5)</Label>
              <Input
                id="project-kenya"
                type="number"
                min={1}
                max={5}
                value={kenyaFit}
                onChange={(event) => setKenyaFit(Number(event.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="project-global">Global potential (1–5)</Label>
              <Input
                id="project-global"
                type="number"
                min={1}
                max={5}
                value={globalPotential}
                onChange={(event) => setGlobalPotential(Number(event.target.value))}
              />
            </div>
            <div className="space-y-1 md:col-span-3">
              <Label htmlFor="project-market">Market notes</Label>
              <Textarea
                id="project-market"
                value={marketNotes}
                onChange={(event) => setMarketNotes(event.target.value)}
                placeholder="What evidence would make this real in Kenya? Who pays? What is the first test?"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={create} disabled={pending || !name.trim()}>
              Create project
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-5">
        {STAGES.map((stage) => {
          const items = products.filter((product) => product.stage === stage)
          return (
            <section key={stage} className="min-w-[190px] border-t border-ink pt-3">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <p className="label-caps">{LABELS[stage]}</p>
                <span className="font-mono text-[10px] text-ink-3">
                  {items.length} · ${items.reduce((sum, product) => sum + product.mrrUsd, 0)}/mo
                </span>
              </div>
              <div className="space-y-3">
                {items.map((product) => (
                  <article key={product.id} className="border border-hairline p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/projects/${product.id}`} className="text-sm leading-snug hover:underline">
                        {product.name}
                      </Link>
                      <Link href={`/projects/${product.id}`} aria-label={`Open ${product.name}`} className="text-ink-3 hover:text-ink">
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                    <p className="mt-1 line-clamp-3 text-[11px] text-ink-2">{product.pitch}</p>
                    {product.customer ? (
                      <p className="mt-2 text-[10px] tracking-[0.08em] text-ink-3 uppercase">{product.customer}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Badge variant={product.kenyaFit >= 4 ? "success" : "warning"}>KE {product.kenyaFit}/5</Badge>
                      <Badge variant={product.globalPotential >= 4 ? "violet" : "info"}>
                        Global {product.globalPotential}/5
                      </Badge>
                    </div>
                    <p className="mt-2 font-mono text-[10px] text-ink-3">${product.mrrUsd}/mo</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {STAGES.filter((target) => target !== stage).map((target) => (
                        <button
                          key={target}
                          onClick={() => move(product.id, target)}
                          disabled={pending}
                          className="border border-hairline px-1.5 py-0.5 text-[8px] tracking-[0.08em] text-ink-3 uppercase hover:border-ink hover:text-ink"
                        >
                          {LABELS[target]}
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
