import type { Page } from "@playwright/test"

/**
 * Authenticate a page for the authed specs. Two supported local-only ways:
 * - E2E_SESSION_COOKIE: a valid `openheim_pass` session token for the DB
 *   this server is pointed at (set it in your shell; never commit it).
 * - E2E_PASSCODE: logs in through the real /unlock form.
 * Returns false when neither is set — callers skip their tests then.
 */
export async function authenticate(page: Page): Promise<boolean> {
  const cookie = process.env.E2E_SESSION_COOKIE
  if (cookie) {
    await page.context().addCookies([
      {
        name: "openheim_pass",
        value: cookie,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ])
    return true
  }
  const passcode = process.env.E2E_PASSCODE
  if (passcode) {
    await page.goto("/unlock")
    await page.locator("#passcode").fill(passcode)
    await page.getByRole("button", { name: /unlock the desk/i }).click()
    await page.waitForURL((url) => !url.pathname.startsWith("/unlock"), { timeout: 15_000 })
    return true
  }
  return false
}
