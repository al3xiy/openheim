import { expect, test } from "@playwright/test"

const THEMES = ["butter", "bottle", "indigo"] as const

test.describe("/unlock gate", () => {
  test("renders the horizontal desk label with no theme name or tagline", async ({ page }) => {
    await page.goto("/unlock")
    await expect(page.getByText("Private research desk · Nairobi")).toBeVisible()
    const panel = page.locator("main")
    await expect(panel).not.toContainText("One reader. One edition a day.")
    await expect(panel).not.toContainText(/Butter & Roast|Bottle & Bone|Indigo & Celadon/)
    await expect(panel).not.toContainText(/Morello edition|Vermillion edition|Gold edition/)
    await expect(page.locator("#passcode")).toBeVisible()
  })

  test("carries a valid data-theme and every theme swaps the tokens", async ({ page }) => {
    await page.goto("/unlock")
    const initial = await page.evaluate(() => document.documentElement.dataset.theme)
    expect(THEMES).toContain(initial as (typeof THEMES)[number])

    const seen = new Map<string, string>()
    for (const theme of THEMES) {
      const primary = await page.evaluate((t) => {
        document.documentElement.dataset.theme = t
        return getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()
      }, theme)
      seen.set(theme, primary)
    }
    // Distinct, non-empty pop colours per theme.
    expect(new Set(seen.values()).size).toBe(3)
    for (const hex of seen.values()) expect(hex).toMatch(/^#[0-9a-f]{6}$/i)
  })

  test("passcode reveal toggles masked → visible → masked without submitting", async ({ page }) => {
    await page.goto("/unlock")
    const input = page.locator("#passcode")
    await input.fill("e2e-secret-123")
    await expect(input).toHaveAttribute("type", "password")

    await page.getByRole("button", { name: "Show passcode" }).click()
    await expect(input).toHaveAttribute("type", "text")
    await expect(input).toHaveValue("e2e-secret-123")
    await expect(page.getByRole("button", { name: "Hide passcode" })).toBeVisible()

    await page.getByRole("button", { name: "Hide passcode" }).click()
    await expect(input).toHaveAttribute("type", "password")
  })

  test("a wrong passcode is rejected and stays on /unlock", async ({ page }) => {
    await page.goto("/unlock")
    await page.locator("#passcode").fill("definitely-the-wrong-passcode")
    await page.getByRole("button", { name: /unlock the desk/i }).click()
    await expect(page.getByText(/incorrect|wrong|not right|invalid/i).first()).toBeVisible()
    expect(page.url()).toContain("/unlock")
  })

  test("unauthenticated visits to / and /settings redirect to /unlock", async ({ page }) => {
    await page.goto("/")
    await page.waitForURL(/\/unlock/)
    await expect(page.locator("#passcode")).toBeVisible()

    await page.goto("/settings")
    await page.waitForURL(/\/unlock/)
    await expect(page.locator("#passcode")).toBeVisible()
  })
})
