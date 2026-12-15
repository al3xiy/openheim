import { getSettings, updateSettings } from "@/lib/settings"
import { createOrAttachRun } from "./runs"
import type { Run } from "@/db/schema"
import { emit } from "@/lib/engine/events"

export type ActivationResult = {
  run: Run | null
  started: boolean
  attached: boolean
}

/**
 * Turn the master switch ON. When runOnActivate is set, a run is created
 * immediately (or the current one is attached to) — the caller advances it.
 */
export async function activateAgent(): Promise<ActivationResult> {
  const settings = await getSettings()
  await updateSettings({ active: true })
  if (!settings.runOnActivate) return { run: null, started: false, attached: false }
  const { run, attached } = await createOrAttachRun({
    trigger: "ACTIVATION",
    sendRequested: true,
    sendAt: null,
  })
  if (!attached) {
    // Make the activation visible instantly; the first stage follows via advance().
    await emit(run.id, {
      stage: "AGENT",
      kind: "SEARCH_START",
      level: "INFO",
      message: "activation · search starting automatically",
      meta: { activation: true },
    })
  }
  return { run, started: !attached, attached }
}

export async function deactivateAgent(): Promise<void> {
  await updateSettings({ active: false })
}
