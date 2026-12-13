import { describe, expect, it } from "vitest"
import {
  createPasscodeRecord,
  hashPasscode,
  issueSessionToken,
  newRecoveryCode,
  normalizeRecovery,
  validatePasscode,
  verifyPasscodeHash,
  verifySessionToken,
} from "./passcode"

describe("passcode hashing", () => {
  it("verifies the right passcode and rejects the wrong one", async () => {
    const record = await createPasscodeRecord("correct horse battery staple")
    expect(await verifyPasscodeHash("correct horse battery staple", record.hash, record.salt)).toBe(true)
    expect(await verifyPasscodeHash("wrong", record.hash, record.salt)).toBe(false)
  })

  it("verifies the recovery code after normalisation", async () => {
    const record = await createPasscodeRecord("a strong passphrase")
    const typed = record.recoveryCode.toLowerCase().replace(/-/g, " ")
    expect(await verifyPasscodeHash(normalizeRecovery(typed), record.recoveryHash, record.salt)).toBe(true)
  })

  it("uses a unique salt per record", async () => {
    const one = await hashPasscode("same passcode", "salt-one")
    const two = await hashPasscode("same passcode", "salt-two")
    expect(one).not.toBe(two)
  })
})

describe("session tokens", () => {
  const secret = "db:some-hash"

  it("verifies a fresh token and rejects tampering", async () => {
    const token = await issueSessionToken(secret)
    expect(await verifySessionToken(token, secret)).toBe(true)
    const [expiry, signature] = token.split(".")
    expect(await verifySessionToken(`${Number(expiry) + 1000}.${signature}`, secret)).toBe(false)
    expect(await verifySessionToken("garbage", secret)).toBe(false)
    expect(await verifySessionToken(undefined, secret)).toBe(false)
  })

  it("rejects an expired token", async () => {
    const token = await issueSessionToken(secret, -1_000)
    expect(await verifySessionToken(token, secret)).toBe(false)
  })
})

describe("passcode validation", () => {
  it("requires six characters", () => {
    expect(validatePasscode("short")).not.toBeNull()
    expect(validatePasscode("long enough")).toBeNull()
  })

  it("generates readable recovery codes", () => {
    const code = newRecoveryCode()
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/)
    expect(normalizeRecovery(code).length).toBe(16)
  })
})
