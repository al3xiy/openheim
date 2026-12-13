"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addResearchItemAction } from "@/app/actions/work"
import { focusedResearchAction } from "@/app/actions/run"

export function ResearchForm() {
  const router = useRouter()
  const [question, setQuestion] = useState("")
  const [pending, startTransition] = useTransition()

  function add() {
    startTransition(async () => {
      const result = await addResearchItemAction({ question })
      if (result.ok) {
        toast.success(result.message ?? "Added")
        setQuestion("")
      } else {
        toast.error(result.message ?? "Could not add")
      }
      router.refresh()
    })
  }

  function runFocused() {
    startTransition(async () => {
      const result = await focusedResearchAction(question)
      if (result.ok) {
        toast.success(result.message ?? "Started")
        router.push("/agent")
      } else {
        toast.error(result.message ?? "Could not start")
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Input
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        placeholder="A question worth a focused run…"
        className="min-w-[240px] flex-1"
      />
      <Button variant="outline" onClick={add} disabled={pending || !question.trim()}>
        Add to queue
      </Button>
      <Button onClick={runFocused} disabled={pending || !question.trim()}>
        Run focused research
      </Button>
    </div>
  )
}
