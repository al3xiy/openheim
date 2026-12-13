"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { isValidHHmm } from "@/lib/time"
import { cn } from "@/lib/utils"
import { changePendingSendTimeAction, sendNowAction, setDailyScheduleAction, setSendTimeAction } from "@/app/actions/run"
import { localDateString, zonedInstant } from "@/lib/time"

type SettingsLike = {
  deliveryTimes: string[]
  leadMinutes: number
  holdUntilDeliveryTime: boolean
  timezone?: string
}

export function SendTimeDialog({
  settings,
  triggerLabel = "Send time",
  triggerVariant = "outline",
  className,
  targetRunId,
}: {
  settings: SettingsLike
  triggerLabel?: string
  triggerVariant?: "outline" | "ghost" | "default"
  className?: string
  targetRunId?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [mode, setMode] = useState("now")
  const [minutes, setMinutes] = useState(5)
  const [time, setTime] = useState("")
  const [times, setTimes] = useState<string[]>(settings.deliveryTimes)
  const [newTime, setNewTime] = useState("")
  const [lead, setLead] = useState(settings.leadMinutes)
  const [hold, setHold] = useState(settings.holdUntilDeliveryTime)

  function startOneOff(input: { mode: "now" } | { mode: "in"; minutes: number } | { mode: "at"; time: string }) {
    startTransition(async () => {
      if (targetRunId) {
        let result: { ok: boolean; message?: string }
        if (input.mode === "now") {
          result = await sendNowAction(targetRunId)
        } else {
          const timezone = settings.timezone ?? "Africa/Nairobi"
          const now = new Date()
          const sendAt =
            input.mode === "in"
              ? new Date(now.getTime() + input.minutes * 60_000)
              : zonedInstant(localDateString(now, timezone), input.time, timezone)
          result = await changePendingSendTimeAction(targetRunId, sendAt.toISOString())
        }
        if (!result.ok) {
          toast.error(result.message ?? "Could not update the send time")
          return
        }
        toast.success(result.message ?? "Send time updated")
        setOpen(false)
        router.refresh()
        return
      }
      const result = await setSendTimeAction(input)
      if (!result.ok) {
        toast.error(result.message ?? "Could not set the send time")
        return
      }
      toast.success(result.message ?? "Research started")
      setOpen(false)
      router.push("/agent")
      router.refresh()
    })
  }

  function addTime() {
    if (!isValidHHmm(newTime)) {
      toast.error("Use HH:mm")
      return
    }
    if (times.includes(newTime)) {
      toast.error("That time is already listed")
      return
    }
    if (times.length >= 4) {
      toast.error("Up to four daily times")
      return
    }
    setTimes([...times, newTime].sort())
    setNewTime("")
  }

  function saveDaily() {
    startTransition(async () => {
      const result = await setDailyScheduleAction({
        times,
        leadMinutes: lead,
        holdUntilDeliveryTime: hold,
      })
      if (!result.ok) {
        toast.error(result.message ?? "Could not save the schedule")
        return
      }
      toast.success(result.message ?? "Daily schedule saved")
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant} className={cn("h-9", className)}>
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Send time</DialogTitle>
          <DialogDescription>
            One-off sends work even when Activate is off. Daily times are the recurring newspaper schedule.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={setMode}>
          <TabsList>
            <TabsTrigger value="now">Now</TabsTrigger>
            <TabsTrigger value="in">In…</TabsTrigger>
            <TabsTrigger value="at">At a time</TabsTrigger>
            <TabsTrigger value="daily">Daily times</TabsTrigger>
          </TabsList>

          <TabsContent value="now" className="space-y-4">
            <p className="text-sm text-ink-2">
              Start research immediately. The email goes out as soon as the report is prepared.
            </p>
            <Button onClick={() => startOneOff({ mode: "now" })} disabled={pending}>
              {pending ? "Starting…" : "Start research now"}
            </Button>
          </TabsContent>

          <TabsContent value="in" className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {[2, 5, 10, 30].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMinutes(value)}
                  className={cn(
                    "border px-3 py-1.5 text-xs transition-colors",
                    minutes === value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-hairline hover:border-primary hover:text-primary",
                  )}
                >
                  {value} min
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="send-minutes">Custom minutes</Label>
              <Input
                id="send-minutes"
                type="number"
                min={1}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(Number(event.target.value))}
              />
            </div>
            <p className="text-sm text-ink-3">
              Research starts now; the email waits until {minutes} minutes from now, or goes as soon as the report is ready if that is later.
            </p>
            <Button onClick={() => startOneOff({ mode: "in", minutes })} disabled={pending}>
              Start research and schedule send
            </Button>
          </TabsContent>

          <TabsContent value="at" className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="send-at">Time today (tomorrow if past)</Label>
              <Input
                id="send-at"
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </div>
            <p className="text-sm text-ink-3">
              Research starts now. The email is held until the chosen time, or sent right after the report if that is later.
            </p>
            <Button onClick={() => startOneOff({ mode: "at", time })} disabled={pending || !time}>
              Start research and schedule send
            </Button>
          </TabsContent>

          <TabsContent value="daily" className="space-y-6">
            <div className="space-y-3">
              <Label>Daily delivery times (max 4)</Label>
              <div className="flex flex-wrap gap-2">
                {times.map((entry) => (
                  <span
                    key={entry}
                    className="inline-flex items-center gap-2 border border-hairline px-3 py-1.5 text-xs"
                  >
                    {entry}
                    <button
                      type="button"
                      aria-label={`Remove ${entry}`}
                      onClick={() => setTimes(times.filter((value) => value !== entry))}
                    >
                      <X className="size-3" strokeWidth={1.5} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  type="time"
                  value={newTime}
                  onChange={(event) => setNewTime(event.target.value)}
                  className="w-40"
                />
                <Button variant="outline" onClick={addTime} type="button">
                  <Plus className="size-3.5" strokeWidth={1.5} />
                  Add
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-minutes">Start research this many minutes before delivery</Label>
              <Input
                id="lead-minutes"
                type="number"
                min={0}
                max={240}
                value={lead}
                onChange={(event) => setLead(Number(event.target.value))}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">Hold until delivery time</p>
                <p className="text-xs text-ink-3">
                  When off, the email goes immediately after the report is prepared.
                </p>
              </div>
              <Switch checked={hold} onCheckedChange={setHold} />
            </div>
            <Button onClick={saveDaily} disabled={pending || times.length === 0}>
              Save daily schedule
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
