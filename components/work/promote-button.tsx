"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { promoteToProjectAction } from "@/app/actions/work"

export function PromoteButton({ itemId }: { itemId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await promoteToProjectAction(itemId)
          if (result.ok) toast.success(result.message ?? "Promoted")
          else toast.error(result.message ?? "Could not promote")
          router.refresh()
        })
      }
    >
      Promote to project
    </Button>
  )
}
