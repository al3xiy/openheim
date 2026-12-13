import { afterEach, describe, expect, it, vi } from "vitest"
import { acquireTokens, currentBudget, estimateTokens } from "./limiter"

afterEach(() => {
  vi.useRealTimers()
})

describe("estimateTokens", () => {
  it("uses four characters per token plus the output budget", () => {
    expect(estimateTokens("12345678", 100)).toBe(102)
    expect(estimateTokens("", 40)).toBe(40)
  })
})

describe("token bucket", () => {
  it("consumes the budget and waits for the next window", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))

    const model = "limiter-test-wait"
    const first = await acquireTokens(model, 8_000)
    expect(first).toBe(0)
    expect(currentBudget(model)).toBe(0)

    const pending = acquireTokens(model, 8_000)
    await vi.advanceTimersByTimeAsync(61_000)
    const waited = await pending
    expect(waited).toBeGreaterThanOrEqual(60_000)
    expect(currentBudget(model)).toBe(0)
  })

  it("caps the requested tokens at one window", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))

    const model = "limiter-test-cap"
    expect(await acquireTokens(model, 100_000)).toBe(0)
    expect(currentBudget(model)).toBe(0)
  })
})
