import { eq } from "drizzle-orm"
import { getDb, hasDatabase } from "@/db"
import { settings } from "@/db/schema"
import { env } from "@/lib/env"
import {
  constantTimeEqual,
  createPasscodeRecord,
  issueSessionToken,
  normalizeRecovery,
  verifyPasscodeHash,
  verifySessionToken,
} from "./passcode"

export type PasscodeSource = "db" | "env" | "none"

export type PasscodeGuard = {
  enabled: boolean
  source: PasscodeSource
  secret: string
  hash: string | null
  salt: string | null
  recoveryHash: string | null
  updatedAt: Date | null
}

type SettingsPasscodeRow = {
  passcodeHash: string | null
  passcodeSalt: string | null
  passcodeRecoveryHash: string | null
  passcodeUpdatedAt: Date | null
}

async function readPasscodeRow(): Promise<SettingsPasscodeRow | null> {
  if (!hasDatabase()) return null
  try {
    const db = getDb()
    const rows = await db
      .select({
        passcodeHash: settings.passcodeHash,
        passcodeSalt: settings.passcodeSalt,
        passcodeRecoveryHash: settings.passcodeRecoveryHash,
        passcodeUpdatedAt: settings.passcodeUpdatedAt,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1)
    return rows[0] ?? null
  } catch {
    return null
  }
}

export async function getPasscodeGuard(): Promise<PasscodeGuard> {
  const row = await readPasscodeRow()
  if (row?.passcodeHash && row.passcodeSalt) {
    return {
      enabled: true,
      source: "db",
      secret: `db:${row.passcodeHash}`,
      hash: row.passcodeHash,
      salt: row.passcodeSalt,
      recoveryHash: row.passcodeRecoveryHash,
      updatedAt: row.passcodeUpdatedAt,
    }
  }
  if (env.APP_PASSCODE) {
    return {
      enabled: true,
      source: "env",
      secret: `env:${env.APP_PASSCODE}`,
      hash: null,
      salt: null,
      recoveryHash: null,
      updatedAt: null,
    }
  }
  return {
    enabled: false,
    source: "none",
    secret: "",
    hash: null,
    salt: null,
    recoveryHash: null,
    updatedAt: null,
  }
}

export async function getPasscodeState() {
  const guard = await getPasscodeGuard()
  return {
    enabled: guard.enabled,
    source: guard.source,
    hasRecovery: Boolean(guard.recoveryHash),
    updatedAt: guard.updatedAt,
  }
}

export async function verifyDeskPasscode(passcode: string): Promise<boolean> {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return true
  if (guard.source === "env") return constantTimeEqual(passcode, env.APP_PASSCODE ?? "")
  if (!guard.hash || !guard.salt) return false
  return verifyPasscodeHash(passcode, guard.hash, guard.salt)
}

export async function verifyRecoveryCode(code: string): Promise<boolean> {
  const guard = await getPasscodeGuard()
  if (guard.source !== "db" || !guard.recoveryHash || !guard.salt) return false
  return verifyPasscodeHash(normalizeRecovery(code), guard.recoveryHash, guard.salt)
}

export async function setDeskPasscode(passcode: string): Promise<{ recoveryCode: string }> {
  const db = getDb()
  const record = await createPasscodeRecord(passcode)
  const existing = await db.select({ id: settings.id }).from(settings).where(eq(settings.id, 1)).limit(1)
  if (!existing.length) {
    throw new Error("Settings row is missing. Run pnpm db:seed first.")
  }
  await db
    .update(settings)
    .set({
      passcodeHash: record.hash,
      passcodeSalt: record.salt,
      passcodeRecoveryHash: record.recoveryHash,
      passcodeUpdatedAt: new Date(),
    })
    .where(eq(settings.id, 1))
  return { recoveryCode: record.recoveryCode }
}

export async function removeDeskPasscode(): Promise<void> {
  await getDb()
    .update(settings)
    .set({
      passcodeHash: null,
      passcodeSalt: null,
      passcodeRecoveryHash: null,
      passcodeUpdatedAt: null,
    })
    .where(eq(settings.id, 1))
}

export async function issueCookieForGuard(guard: PasscodeGuard): Promise<string> {
  return issueSessionToken(guard.secret)
}

export async function verifyCookieForGuard(guard: PasscodeGuard, token: string | undefined | null) {
  if (!guard.enabled) return true
  return verifySessionToken(token, guard.secret)
}

// Best-effort in-memory throttle. Serverless instances reset it, but it stops
// trivial repeated guessing within a warm instance.
const attempts = new Map<string, { count: number; resetAt: number }>()
const WINDOW_MS = 10 * 60_000
const MAX_ATTEMPTS = 5

export function checkUnlockRate(key = "desk"): { allowed: boolean; retryAfterSeconds: number } {
  const entry = attempts.get(key)
  if (!entry || entry.resetAt < Date.now()) return { allowed: true, retryAfterSeconds: 0 }
  if (entry.count < MAX_ATTEMPTS) return { allowed: true, retryAfterSeconds: 0 }
  return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - Date.now()) / 1000) }
}

export function recordUnlockFailure(key = "desk"): void {
  const now = Date.now()
  const entry = attempts.get(key)
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return
  }
  entry.count += 1
}

export function clearUnlockFailures(key = "desk"): void {
  attempts.delete(key)
}
