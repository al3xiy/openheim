import { describe, expect, it } from "vitest"
import type { Settings } from "@/db/schema"
import { fallbackSettings } from "@/lib/settings"
import { computeSlotPlans, isMissedSendWindow, isStaleRun, pickDueSlot, scheduleSendAt, STALE_RUN_MS } from "./scheduler"

function settings(overrides: Partial<Settings> = {}): Settings {
  return { ...fallbackSettings(), deliveryTimes: ["07:00"], leadMinutes: 25, holdUntilDeliveryTime: true, ...overrides }
}

describe("computeSlotPlans", () => {
  it("returns no due window before deliverAt minus lead", () => {
    const now = new Date("2026-12-14T03:30:00.000Z") // 06:30 EAT
    expect(computeSlotPlans(settings(), now)).toHaveLength(0)
  })

  it("opens the research window exactly at deliverAt minus lead", () => {
    const now = new Date("2026-12-14T03:35:00.000Z") // 06:35 EAT
    const plans = computeSlotPlans(settings(), now)
    expect(plans).toHaveLength(1)
    expect(plans[0].slotKey).toBe("2026-12-14@07:00")
    expect(plans[0].deliverAt.toISOString()).toBe("2026-12-14T04:00:00.000Z")
  })

  it("closes the window three hours after delivery", () => {
    expect(computeSlotPlans(settings(), new Date("2026-12-14T06:59:00.000Z"))).toHaveLength(1)
    expect(computeSlotPlans(settings(), new Date("2026-12-14T07:01:00.000Z"))).toHaveLength(0)
  })

  it("handles multiple unique delivery times", () => {
    const plans = computeSlotPlans(
      settings({ deliveryTimes: ["07:00", "07:00", "18:00"] }),
      new Date("2026-12-14T03:35:00.000Z"),
    )
    expect(plans.map((plan) => plan.slotKey)).toEqual(["2026-12-14@07:00"])
  })
})

describe("pickDueSlot", () => {
  it("creates nothing while the master switch is off", () => {
    const now = new Date("2026-12-14T03:40:00.000Z")
    expect(pickDueSlot(settings({ active: false }), now, new Set())).toBeNull()
  })

  it("skips slots that already have a run", () => {
    const now = new Date("2026-12-14T03:40:00.000Z")
    expect(pickDueSlot(settings({ active: true }), now, new Set(["2026-12-14@07:00"]))).toBeNull()
    expect(pickDueSlot(settings({ active: true }), now, new Set())).not.toBeNull()
  })
})

describe("isMissedSendWindow", () => {
  const now = new Date("2026-12-14T10:00:00.000Z")

  it("flags a READY send more than three hours late", () => {
    expect(
      isMissedSendWindow(
        { status: "READY", sendRequested: true, sendAt: new Date("2026-12-14T06:59:59.000Z") },
        now,
      ),
    ).toBe(true)
  })

  it("keeps the window open inside three hours", () => {
    expect(
      isMissedSendWindow(
        { status: "READY", sendRequested: true, sendAt: new Date("2026-12-14T07:01:00.000Z") },
        now,
      ),
    ).toBe(false)
  })

  it("ignores unsent, sent and undated runs", () => {
    expect(
      isMissedSendWindow(
        { status: "READY", sendRequested: false, sendAt: new Date("2026-12-14T06:00:00.000Z") },
        now,
      ),
    ).toBe(false)
    expect(
      isMissedSendWindow(
        { status: "SENT", sendRequested: true, sendAt: new Date("2026-12-14T06:00:00.000Z") },
        now,
      ),
    ).toBe(false)
    expect(isMissedSendWindow({ status: "READY", sendRequested: true, sendAt: null }, now)).toBe(false)
  })
})

describe("isStaleRun", () => {
  const now = new Date("2026-12-16T07:00:00.000Z")

  it("reaps an abandoned RUNNING run with no active lease (2026-12-16 zombie)", () => {
    expect(
      isStaleRun(
        { status: "RUNNING", startedAt: new Date("2026-12-15T10:03:49.000Z"), lockedUntil: new Date("2026-12-15T10:10:00.000Z") },
        now,
      ),
    ).toBe(true)
    expect(
      isStaleRun({ status: "QUEUED", startedAt: new Date(now.getTime() - STALE_RUN_MS - 1), lockedUntil: null }, now),
    ).toBe(true)
  })

  it("never reaps a fresh run or one holding an active lease", () => {
    expect(
      isStaleRun({ status: "RUNNING", startedAt: new Date(now.getTime() - STALE_RUN_MS + 1), lockedUntil: null }, now),
    ).toBe(false)
    expect(
      isStaleRun(
        { status: "RUNNING", startedAt: new Date(now.getTime() - 10 * STALE_RUN_MS), lockedUntil: new Date(now.getTime() + 60_000) },
        now,
      ),
    ).toBe(false)
  })

  it("ignores terminal and READY runs (missed-window owns READY)", () => {
    for (const status of ["READY", "SENT", "FAILED", "CANCELLED", "SENDING"] as const) {
      expect(
        isStaleRun({ status, startedAt: new Date(now.getTime() - 10 * STALE_RUN_MS), lockedUntil: null }, now),
      ).toBe(false)
    }
  })
})

describe("scheduleSendAt", () => {
  const now = new Date("2026-12-14T03:40:00.000Z")
  const slot = computeSlotPlans(settings({ active: true }), now)[0]

  it("holds until delivery time when the toggle is ON", () => {
    expect(scheduleSendAt(settings({ holdUntilDeliveryTime: true }), slot)).toEqual(slot.deliverAt)
  })

  it("sends immediately when the toggle is OFF", () => {
    expect(scheduleSendAt(settings({ holdUntilDeliveryTime: false }), slot)).toBeNull()
  })
})
