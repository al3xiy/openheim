"use server"

import { cookies } from "next/headers"

import {
  PASSCODE_COOKIE,
  PASSCODE_TTL_MS,
  validatePasscode,
} from "@/lib/passcode"
import {
  checkUnlockRate,
  clearUnlockFailures,
  getPasscodeGuard,
  issueCookieForGuard,
  recordUnlockFailure,
  removeDeskPasscode,
  setDeskPasscode,
  verifyCookieForGuard,
  verifyDeskPasscode,
  verifyRecoveryCode,
} from "@/lib/passcode-store"

export type AuthResult = { ok: boolean; message?: string; recoveryCode?: string }

async function setSessionCookie(token: string) {
  const store = await cookies()
  store.set(PASSCODE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PASSCODE_TTL_MS / 1000,
  })
}

async function currentSessionValid(): Promise<boolean> {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return true
  const store = await cookies()
  return verifyCookieForGuard(guard, store.get(PASSCODE_COOKIE)?.value)
}

async function finishUnlock(): Promise<AuthResult> {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return { ok: true }
  await setSessionCookie(await issueCookieForGuard(guard))
  return { ok: true }
}

export async function unlockAction(passcode: string): Promise<AuthResult> {
  const rate = checkUnlockRate()
  if (!rate.allowed) {
    return { ok: false, message: `Too many attempts. Try again in ${rate.retryAfterSeconds}s.` }
  }
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return { ok: true }
  if (!(await verifyDeskPasscode(passcode))) {
    recordUnlockFailure()
    return { ok: false, message: "That passcode is not right." }
  }
  clearUnlockFailures()
  return finishUnlock()
}

export async function setPasscodeAction(input: {
  passcode: string
  confirm: string
  current?: string
}): Promise<AuthResult> {
  if (input.passcode !== input.confirm) return { ok: false, message: "The passcodes do not match." }
  const validation = validatePasscode(input.passcode)
  if (validation) return { ok: false, message: validation }

  const guard = await getPasscodeGuard()
  if (guard.enabled) {
    const session = await currentSessionValid()
    const currentOk = input.current ? await verifyDeskPasscode(input.current) : false
    if (!session && !currentOk) {
      return { ok: false, message: "Enter your current passcode to change it." }
    }
  }

  try {
    const { recoveryCode } = await setDeskPasscode(input.passcode)
    await finishUnlock()
    return {
      ok: true,
      message: "Passcode set. Store the recovery code somewhere safe.",
      recoveryCode,
    }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save the passcode.",
    }
  }
}

export async function forgotPasscodeAction(input: {
  recoveryCode: string
  passcode: string
  confirm: string
}): Promise<AuthResult> {
  if (input.passcode !== input.confirm) return { ok: false, message: "The passcodes do not match." }
  const validation = validatePasscode(input.passcode)
  if (validation) return { ok: false, message: validation }
  const rate = checkUnlockRate()
  if (!rate.allowed) {
    return { ok: false, message: `Too many attempts. Try again in ${rate.retryAfterSeconds}s.` }
  }
  if (!(await verifyRecoveryCode(input.recoveryCode))) {
    recordUnlockFailure()
    return { ok: false, message: "That recovery code is not valid." }
  }
  clearUnlockFailures()
  try {
    const { recoveryCode } = await setDeskPasscode(input.passcode)
    await finishUnlock()
    return {
      ok: true,
      message: "Passcode reset. Here is your new recovery code.",
      recoveryCode,
    }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not reset the passcode.",
    }
  }
}

export async function removePasscodeAction(current: string): Promise<AuthResult> {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return { ok: true, message: "No passcode is set." }
  if (guard.source === "env") {
    return {
      ok: false,
      message: "This desk is locked by APP_PASSCODE in the environment. Remove it there to disable the gate.",
    }
  }
  const session = await currentSessionValid()
  const currentOk = await verifyDeskPasscode(current)
  if (!session && !currentOk) return { ok: false, message: "Enter the current passcode first." }
  await removeDeskPasscode()
  const store = await cookies()
  store.delete(PASSCODE_COOKIE)
  return { ok: true, message: "Passcode removed. The desk is open while no env passcode is set." }
}

export async function lockAction(): Promise<{ ok: boolean }> {
  const store = await cookies()
  store.delete(PASSCODE_COOKIE)
  return { ok: true }
}
