import { describe, expect, it } from "vitest"
import { resolveSendTime, type SendTimeRun } from "./resolveSendTime"

const now = new Date("2026-12-13T10:00:00.000Z")

function run(overrides: Partial<SendTimeRun>): SendTimeRun {
  return {
    sendRequested: true,
    status: "READY",
    sendAt: null,
    ...overrides,
  }
}

describe("resolveSendTime", () => {
  it("never sends when send was not requested", () => {
    expect(resolveSendTime(run({ sendRequested: false }), now)).toBe("never")
    expect(resolveSendTime(run({ sendRequested: false, sendAt: now }), now)).toBe("never")
  })

  it("waits while the run is not ready", () => {
    for (const status of ["QUEUED", "RUNNING", "SENDING", "SENT", "FAILED", "CANCELLED"] as const) {
      expect(resolveSendTime(run({ status }), now)).toBe("wait")
    }
  })

  it("sends immediately when ready with no sendAt", () => {
    expect(resolveSendTime(run({ sendAt: null }), now)).toBe("send now")
  })

  it("sends when sendAt is in the past or exactly now", () => {
    expect(resolveSendTime(run({ sendAt: new Date("2026-12-13T09:59:00.000Z") }), now)).toBe(
      "send now",
    )
    expect(resolveSendTime(run({ sendAt: now }), now)).toBe("send now")
  })

  it("waits when sendAt is in the future", () => {
    expect(resolveSendTime(run({ sendAt: new Date("2026-12-13T10:00:01.000Z") }), now)).toBe(
      "wait",
    )
    expect(resolveSendTime(run({ sendAt: new Date("2026-12-13T11:00:00.000Z") }), now)).toBe(
      "wait",
    )
  })
})
