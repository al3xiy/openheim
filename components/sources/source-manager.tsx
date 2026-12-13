"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import {
  addEntityAction,
  addFeedAction,
  addTopicAction,
  deleteEntityAction,
  deleteFeedAction,
  deleteTopicAction,
  updateEntityAction,
  updateFeedAction,
  updateTopicAction,
} from "@/app/actions/desk"

function useAction() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return {
    pending,
    run: (action: () => Promise<{ ok: boolean; message?: string }>) => {
      startTransition(async () => {
        const result = await action()
        if (result.ok) toast.success(result.message ?? "Saved")
        else toast.error(result.message ?? "Could not save")
        router.refresh()
      })
    },
  }
}

export function EnabledToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean
  onToggle: (next: boolean) => Promise<{ ok: boolean; message?: string }>
}) {
  const { pending, run } = useAction()
  return (
    <button
      onClick={() => run(() => onToggle(!enabled))}
      disabled={pending}
      className="border border-hairline px-2 py-0.5 text-[9px] tracking-[0.1em] uppercase text-ink-3 hover:border-ink hover:text-ink"
    >
      {enabled ? "on" : "off"}
    </button>
  )
}

export function DeleteButton({ onDelete }: { onDelete: () => Promise<{ ok: boolean; message?: string }> }) {
  const { pending, run } = useAction()
  return (
    <button
      onClick={() => run(onDelete)}
      disabled={pending}
      className="text-[9px] tracking-[0.1em] uppercase text-ink-3 hover:text-ink"
    >
      remove
    </button>
  )
}

export function ToggleTopic({ id, enabled }: { id: string; enabled: boolean }) {
  return <EnabledToggle enabled={enabled} onToggle={(next) => updateTopicAction({ id, enabled: next })} />
}

export function ToggleEntity({ id, enabled }: { id: string; enabled: boolean }) {
  return <EnabledToggle enabled={enabled} onToggle={(next) => updateEntityAction({ id, enabled: next })} />
}

export function ToggleFeed({ id, enabled }: { id: string; enabled: boolean }) {
  return <EnabledToggle enabled={enabled} onToggle={(next) => updateFeedAction({ id, enabled: next })} />
}

export function RemoveTopic({ id }: { id: string }) {
  return <DeleteButton onDelete={() => deleteTopicAction(id)} />
}

export function RemoveEntity({ id }: { id: string }) {
  return <DeleteButton onDelete={() => deleteEntityAction(id)} />
}

export function RemoveFeed({ id }: { id: string }) {
  return <DeleteButton onDelete={() => deleteFeedAction(id)} />
}

export function AddTopicForm() {
  const { pending, run } = useAction()
  return (
    <form
      className="grid gap-2 md:grid-cols-[1.4fr_80px_1.6fr_auto] md:items-end"
      action={(formData) => {
        run(() =>
          addTopicAction({
            name: String(formData.get("name") ?? ""),
            weight: Number(formData.get("weight") ?? 3),
            queries: String(formData.get("queries") ?? "")
              .split("\n")
              .map((query) => query.trim())
              .filter(Boolean),
          }),
        )
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="topic-name">Topic</Label>
        <Input id="topic-name" name="name" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="topic-weight">Weight</Label>
        <Input id="topic-weight" name="weight" type="number" min={1} max={5} defaultValue={3} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="topic-queries">Queries (one per line)</Label>
        <Input id="topic-queries" name="queries" placeholder="query one&#10;query two" />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>Add topic</Button>
    </form>
  )
}

export function AddEntityForm() {
  const { pending, run } = useAction()
  return (
    <form
      className="grid gap-2 md:grid-cols-[1.2fr_130px_1fr_1fr_auto] md:items-end"
      action={(formData) => {
        run(() =>
          addEntityAction({
            name: String(formData.get("name") ?? ""),
            kind: String(formData.get("kind") ?? "COMPANY") as "COMPANY",
            weight: 3,
            aliases: [],
            x: String(formData.get("x") ?? "") || undefined,
            github: String(formData.get("github") ?? "") || undefined,
            site: String(formData.get("site") ?? "") || undefined,
          }),
        )
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="entity-name">Name</Label>
        <Input id="entity-name" name="name" required />
      </div>
      <div className="space-y-1">
        <Label>Kind</Label>
        <Select name="kind" defaultValue="COMPANY">
          {["COMPANY", "PERSON", "PROJECT", "PUBLICATION"].map((kind) => (
            <option key={kind} value={kind}>{kind}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="entity-x">X handle</Label>
        <Input id="entity-x" name="x" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="entity-github">GitHub repo/org</Label>
        <Input id="entity-github" name="github" placeholder="owner/repo" />
      </div>
      <input type="hidden" name="site" />
      <Button type="submit" variant="outline" disabled={pending}>Add entity</Button>
    </form>
  )
}

export function AddFeedForm() {
  const { pending, run } = useAction()
  return (
    <form
      className="grid gap-2 md:grid-cols-[1.2fr_130px_1.6fr_auto] md:items-end"
      action={(formData) => {
        run(() =>
          addFeedAction({
            name: String(formData.get("name") ?? ""),
            kind: String(formData.get("kind") ?? "RSS") as "RSS",
            url: String(formData.get("url") ?? "") || undefined,
          }),
        )
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="feed-name">Feed name</Label>
        <Input id="feed-name" name="name" required />
      </div>
      <div className="space-y-1">
        <Label>Kind</Label>
        <Select name="kind" defaultValue="RSS">
          {["RSS", "YOUTUBE", "REDDIT"].map((kind) => (
            <option key={kind} value={kind}>{kind}</option>
          ))}
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="feed-url">URL (or channel id)</Label>
        <Input id="feed-url" name="url" />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>Add feed</Button>
    </form>
  )
}
