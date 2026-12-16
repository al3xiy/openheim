import { expect, test, type Page } from "@playwright/test"
import { authenticate } from "./auth"

/**
 * Authenticated shell tests. Skipped unless E2E_PASSCODE or
 * E2E_SESSION_COOKIE is set (see e2e/auth.ts). Read-only except the
 * Appearance test, which restores the original theme before finishing.
 * NOTE: opening /agent while a run is RUNNING lets the console poke
 * `advance` — these tests expect the latest run to be finished.
 */
test.beforeEach(async ({ page }) => {
  const ok = await authenticate(page)
  test.skip(!ok, "set E2E_PASSCODE or E2E_SESSION_COOKIE to run authed e2e tests")
  if (ok) await page.goto("/")
})

async function sendTimeButtonCount(page: Page): Promise<number> {
  return page.getByRole("button", { name: /send time/i }).count()
}

test.describe("shell", () => {
  test("sidebar says Agent console and Overview has exactly one Send Time + one Activate switch", async ({
    page,
  }) => {
    await expect(page.getByRole("link", { name: "Agent console" })).toBeVisible()
    await expect(page.getByText("Agent (live)")).toHaveCount(0)

    // The single canonical set lives in the top bar.
    await expect.poll(() => sendTimeButtonCount(page)).toBe(1)
    await expect(page.getByRole("switch")).toHaveCount(1)

    // No duplicate active/status badges in the Overview hero.
    await expect(page.getByText("Agent active", { exact: true })).toHaveCount(0)
    await expect(page.getByText("Agent idle", { exact: true })).toHaveCount(0)
  })

  test("Schedule keeps timing info but no second Send Time / Activate set", async ({ page }) => {
    await page.goto("/schedule")
    await expect.poll(() => sendTimeButtonCount(page)).toBe(1)
    await expect(page.getByRole("switch")).toHaveCount(1)
    await expect(page.getByText("scheduled", { exact: true })).toHaveCount(0)
    await expect(page.getByText("Daily schedule")).toBeVisible()
  })

  test("Appearance: one click repaints, persists across reload, and restores", async ({ page }) => {
    await page.goto("/settings")
    await expect(page.getByText("Appearance", { exact: true })).toBeVisible()

    const cards = {
      butter: page.getByRole("button", { name: /Butter & Roast/ }),
      bottle: page.getByRole("button", { name: /Bottle & Bone/ }),
      indigo: page.getByRole("button", { name: /Indigo & Celadon/ }),
    }
    for (const card of Object.values(cards)) await expect(card).toBeVisible()

    const original = (await page.evaluate(() => document.documentElement.dataset.theme)) as
      | "butter"
      | "bottle"
      | "indigo"
    const target = original === "butter" ? "bottle" : "butter"
    const names: Record<string, string> = {
      butter: "Butter & Roast",
      bottle: "Bottle & Bone",
      indigo: "Indigo & Celadon",
    }

    try {
      await cards[target].click()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe(target)
      // Wait for the save to actually land before reloading — reloading
      // mid-action races the SSR read against the DB commit.
      await expect(page.getByText(`${names[target]} applied`)).toBeVisible()
      await page.reload()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe(target)
    } finally {
      await cards[original].click()
      await expect(page.getByText(`${names[original]} applied`)).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe(original)
      // Confirm the restore hit the database, not just the optimistic DOM.
      await page.reload()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
        .toBe(original)
    }
  })

  test("sidebar links Tech, Panel and Threads; Sources lists the expanded watchlist", async ({
    page,
  }) => {
    for (const label of ["Tech", "Panel", "Threads"]) {
      await expect(page.getByRole("link", { name: label, exact: true })).toBeVisible()
    }
    await page.goto("/sources")
    await expect(page.getByText("Lauren Tan").first()).toBeVisible()
    await expect(page.getByText("Pieter Levels").first()).toBeVisible()
    await expect(page.getByText("Grok").first()).toBeVisible()
  })

  test("Tech: latest day open at top, previous days collapsed with dates", async ({ page }) => {
    await page.goto("/tech")
    await expect(page.getByRole("heading", { name: "Tech" })).toBeVisible()
    await expect(page.getByText(/result/).first()).toBeVisible()

    const previous = page.locator("details")
    if ((await previous.count()) > 0) {
      const first = previous.first()
      await expect(first).not.toHaveAttribute("open", "")
      await first.locator("summary").click()
      await expect(first).toHaveAttribute("open", "")
    }
  })

  test("Panel: newspapers + stats, calendar pins report titles to dates", async ({ page }) => {
    await page.goto("/panel")
    await expect(page.getByText("Most common topics")).toBeVisible()
    await expect(page.getByText("Most featured companies & people")).toBeVisible()
    await expect(page.getByText("OPENHEIM").first()).toBeVisible()

    await page.getByRole("button", { name: /calendar/i }).click()
    await expect(page.getByText("Mon", { exact: true })).toBeVisible()
    const monthHeading = page.getByRole("heading", { level: 2 }).first()
    const before = (await monthHeading.textContent()) ?? ""
    await expect(page.locator("a[title]").first()).toBeVisible()

    await page.getByRole("button", { name: /next month/i }).click()
    await expect.poll(async () => (await monthHeading.textContent()) ?? "").not.toBe(before)
    await page.getByRole("button", { name: "Today", exact: true }).click()
    await expect.poll(async () => (await monthHeading.textContent()) ?? "").toBe(before)
  })

  test("Threads: insights panels and expandable timelines, briefing button present", async ({
    page,
  }) => {
    await page.goto("/threads")
    await expect(page.getByText("Where AI is heading")).toBeVisible()
    await expect(page.getByText("Decision makers moving now")).toBeVisible()
    await expect(page.getByRole("button", { name: /generate ai briefing/i })).toBeVisible()
    // "No direct Kenyan angle" placeholders must never be shown as niches,
    // and the rising card must state its baseline honestly.
    await expect(page.getByText(/No direct Kenyan angle/i)).toHaveCount(0)
    await expect(page.getByText(/No prior-week baseline yet|Recent 7 days vs the prior 7/)).toBeVisible()

    const timeline = page.locator("details summary", { hasText: "Timeline" }).first()
    if ((await timeline.count()) > 0) {
      await timeline.click()
      await expect(page.locator("details[open]").first()).toBeVisible()
    }
  })

  test("Agent console: funnel breakdowns sit at the bottom, collapsed until expanded", async ({
    page,
  }) => {
    await page.goto("/agent")
    await expect(page.getByText("Funnel breakdowns")).toBeVisible()

    const sourceButton = page.getByRole("button", { name: /By source adapter/ })
    const topicButton = page.getByRole("button", { name: /By topic/ })
    await expect(sourceButton).toHaveAttribute("aria-expanded", "false")
    await expect(topicButton).toHaveAttribute("aria-expanded", "false")
    // Tables are not rendered while collapsed.
    await expect(page.locator("th", { hasText: "bucket" })).toHaveCount(0)

    // Breakdowns render below Live activity (bottom of the page).
    const below = await page.evaluate(() => {
      const activity = [...document.querySelectorAll("p")].find((el) => el.textContent === "Live activity")
      const sourceBtn = [...document.querySelectorAll("button")].find((el) =>
        el.textContent?.includes("By source adapter"),
      )
      if (!activity || !sourceBtn) return false
      return sourceBtn.getBoundingClientRect().top > activity.getBoundingClientRect().top
    })
    expect(below).toBe(true)

    await sourceButton.click()
    await expect(sourceButton).toHaveAttribute("aria-expanded", "true")
    await expect(page.locator("th", { hasText: "bucket" }).first()).toBeVisible()

    await topicButton.click()
    await expect(topicButton).toHaveAttribute("aria-expanded", "true")
    await expect(page.locator("th", { hasText: "bucket" }).first()).toBeVisible()
  })
})
