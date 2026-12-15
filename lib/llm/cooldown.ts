const cooldowns = new Map<string, number>()

export function coolDownModel(model: string, ms: number): void {
  cooldowns.set(model, Math.max(cooldowns.get(model) ?? 0, Date.now() + ms))
}

export function isModelCoolingDown(model: string): boolean {
  const until = cooldowns.get(model)
  if (!until) return false
  if (until <= Date.now()) {
    cooldowns.delete(model)
    return false
  }
  return true
}

export function coolingDownModels(): string[] {
  const now = Date.now()
  return [...cooldowns.entries()].filter(([, until]) => until > now).map(([model]) => model)
}
