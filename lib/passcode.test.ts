import { describe, expect, it, vi } from "vitest"

async function loadWithPasscode(passcode: string) {
  vi.resetModules()
  vi.stubEnv("APP_PASSCODE", passcode)
  return import("./passcode")
}

describe("passcode tokens", () => {
  it("issues a token that verifies and rejects tampering", async () => {
    const passcode = await loadWithPasscode("correct horse battery staple")
    const token = await passcode.issuePasscodeToken()
    expect(await passcode.verifyPasscodeToken(token)).toBe(true)
    const [expiry, signature] = token.split(".")
    const tampered = `${Number(expiry) + 1000}.${signature}`
    expect(await passcode.verifyPasscodeToken(tampered)).toBe(false)
    expect(await passcode.verifyPasscodeToken("garbage")).toBe(false)
    expect(passcode.checkPasscode("correct horse battery staple")).toBe(true)
    expect(passcode.checkPasscode("wrong")).toBe(false)
  })

  it("is open when no passcode is configured", async () => {
    const open = await loadWithPasscode("")
    expect(open.passcodeEnabled()).toBe(false)
    expect(await open.verifyPasscodeToken(undefined)).toBe(true)
  })
})
