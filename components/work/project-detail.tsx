"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ArrowLeft, CheckCircle2, Save } from "lucide-react"
import { toast } from "sonner"

import { moveProjectStageAction, updateProjectAction } from "@/app/actions/work"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HairlineCard } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const STAGES = ["IDEA", "VALIDATING", "BUILDING", "LAUNCHED", "PAYING"] as const

export type ProjectDetailData = {
  id: string
  name: string
  pitch: string
  customer: string | null
  stage: string
  mrrUsd: number
  notes: string | null
  kenyaFit: number
  globalPotential: number
  marketNotes: string | null
  stageHistory: { stage: string; at: string }[]
  createdAt: string
}

export function ProjectDetail({
  project,
  actions,
}: {
  project: ProjectDetailData
  actions: { id: string; title: string; status: string; type: string; planId: string | null }[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(project.name)
  const [pitch, setPitch] = useState(project.pitch)
  const [customer, setCustomer] = useState(project.customer ?? "")
  const [mrrUsd, setMrrUsd] = useState(project.mrrUsd)
  const [notes, setNotes] = useState(project.notes ?? "")
  const [kenyaFit, setKenyaFit] = useState(project.kenyaFit)
  const [globalPotential, setGlobalPotential] = useState(project.globalPotential)
  const [marketNotes, setMarketNotes] = useState(project.marketNotes ?? "")

  function save() {
    startTransition(async () => {
      const result = await updateProjectAction({
        id: project.id,
        name,
        pitch,
        customer,
        mrrUsd,
        notes,
        kenyaFit,
        globalPotential,
        marketNotes,
      })
      if (result.ok) toast.success(result.message ?? "Saved")
      else toast.error(result.message ?? "Could not save")
      router.refresh()
    })
  }

  function move(stage: (typeof STAGES)[number]) {
    startTransition(async () => {
      const result = await moveProjectStageAction({ id: project.id, stage })
      if (result.ok) toast.success(result.message ?? "Moved")
      else toast.error(result.message ?? "Could not move")
      router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/projects">
            <ArrowLeft className="size-3.5" /> All projects
          </Link>
        </Button>
        <p className="font-mono text-[10px] text-ink-3">Created {project.createdAt}</p>
      </div>

      <HairlineCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="label-caps">Project dossier</p>
            <p className="display-title mt-2 text-4xl">{project.name}</p>
            <p className="mt-2 text-sm text-ink-2">{project.pitch}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="warning">{project.stage}</Badge>
            <Badge variant="success">KE fit {project.kenyaFit}/5</Badge>
            <Badge variant="violet">Global {project.globalPotential}/5</Badge>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-1">
          {STAGES.map((stage) => {
            const active = project.stage === stage
            return (
              <button
                key={stage}
                type="button"
                onClick={() => move(stage)}
                disabled={pending || active}
                className={`rounded-lg border px-3 py-1.5 text-[10px] tracking-[0.1em] uppercase transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-hairline text-ink-3 hover:border-primary hover:text-primary"
                }`}
              >
                {stage.toLowerCase()}
              </button>
            )
          })}
        </div>

        <div className="mt-6 grid gap-4 border-t border-hairline pt-4 sm:grid-cols-3">
          <MiniStat label="MRR" value={`$${project.mrrUsd.toLocaleString()}`} />
          <MiniStat label="Customer" value={project.customer || "Not defined"} />
          <MiniStat label="Stage moves" value={project.stageHistory.length} />
        </div>
      </HairlineCard>

      <div className="grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <HairlineCard>
          <p className="label-caps">Market lens</p>
          <p className="display-title mt-1 text-2xl">Why Kenya, why now, why you</p>
          <div className="mt-5 space-y-4">
            <ScoreRow
              label="Kenya fit"
              value={kenyaFit}
              setValue={setKenyaFit}
              hint="Does this solve a real Kenyan need, with a local distribution path?"
            />
            <ScoreRow
              label="Global potential"
              value={globalPotential}
              setValue={setGlobalPotential}
              hint="Can the same product travel to East Africa, the diaspora or wider emerging markets?"
            />
            <div className="space-y-1.5">
              <Label htmlFor="market-notes">Market evidence &amp; next test</Label>
              <Textarea
                id="market-notes"
                value={marketNotes}
                onChange={(event) => setMarketNotes(event.target.value)}
                placeholder="Who pays? What is the smallest experiment? What would prove Kenyan demand before building?"
                className="min-h-32"
              />
            </div>
          </div>
        </HairlineCard>

        <HairlineCard>
          <p className="label-caps">Edit project</p>
          <p className="display-title mt-1 text-2xl">Keep the dossier honest</p>
          <div className="mt-5 space-y-3">
            <Field label="Name" id="project-name" value={name} onChange={setName} />
            <div className="space-y-1">
              <Label htmlFor="project-pitch">Pitch</Label>
              <Textarea
                id="project-pitch"
                value={pitch}
                onChange={(event) => setPitch(event.target.value)}
                className="min-h-20"
              />
            </div>
            <Field label="Customer" id="project-customer" value={customer} onChange={setCustomer} />
            <div className="space-y-1">
              <Label htmlFor="project-mrr">MRR (USD)</Label>
              <Input
                id="project-mrr"
                type="number"
                min={0}
                value={mrrUsd}
                onChange={(event) => setMrrUsd(Number(event.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="project-notes">Notes</Label>
              <Textarea id="project-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <Button onClick={save} disabled={pending} className="w-full">
              <Save className="size-3.5" /> Save dossier
            </Button>
          </div>
        </HairlineCard>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <HairlineCard>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="label-caps">Linked work</p>
              <p className="display-title mt-1 text-2xl">Actions feeding this project</p>
            </div>
            <Badge variant="outline">{actions.length}</Badge>
          </div>
          <div className="mt-4 space-y-2">
            {actions.length === 0 ? (
              <p className="text-sm text-ink-3">
                Promote a build-this idea or link an action from the desk.
              </p>
            ) : (
              actions.map((action) => (
                <div key={action.id} className="flex items-start gap-2 border border-hairline p-3">
                  <CheckCircle2 className="mt-0.5 size-4 text-ink-3" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs">{action.title}</p>
                    <p className="text-[10px] text-ink-3">
                      {action.type} · {action.status}
                    </p>
                  </div>
                  {action.planId ? (
                    <Link href={`/plans/${action.planId}`} className="text-[10px] border-b border-ink">
                      Plan →
                    </Link>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </HairlineCard>

        <HairlineCard>
          <p className="label-caps">Stage history</p>
          <p className="display-title mt-1 text-2xl">The path so far</p>
          <ol className="relative mt-5 space-y-3 border-l border-hairline pl-4">
            {project.stageHistory.map((entry, index) => (
              <li key={`${entry.stage}-${index}`} className="relative">
                <span className="absolute top-1.5 -left-[21px] size-2 bg-ink ring-4 ring-paper" />
                <p className="text-xs">{entry.stage}</p>
                <p className="font-mono text-[10px] text-ink-3">{entry.at.slice(0, 10)}</p>
              </li>
            ))}
            {project.stageHistory.length === 0 ? (
              <li className="text-xs text-ink-3">No stage moves yet.</li>
            ) : null}
          </ol>
        </HairlineCard>
      </div>

      <div className="border border-ink p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label-caps">Kenya-first, global-next</p>
            <p className="mt-1 text-sm">
              The best project is one a Kenyan customer would miss if it disappeared.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/progress">See the climb</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  id,
  value,
  onChange,
}: {
  label: string
  id: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="label-caps">{label}</p>
      <p className="mt-1 truncate text-sm">{value}</p>
    </div>
  )
}

function ScoreRow({
  label,
  value,
  setValue,
  hint,
}: {
  label: string
  value: number
  setValue: (value: number) => void
  hint: string
}) {
  return (
    <div className="border border-hairline p-3">
      <div className="flex items-center gap-2">
        <p className="text-sm">{label}</p>
        <span className="ml-auto font-mono text-xs text-ink-3">{value}/5</span>
      </div>
      <div className="mt-2 flex gap-1.5">
        {[1, 2, 3, 4, 5].map((step) => (
          <button
            key={step}
            type="button"
            aria-label={`${label} ${step}`}
            onClick={() => setValue(step)}
            className={`h-1.5 flex-1 ${step <= value ? "bg-ink" : "bg-hairline"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-[10px] text-ink-3">{hint}</p>
    </div>
  )
}
