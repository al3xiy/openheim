"use server"

import { cookies } from "next/headers"
import { PASSCODE_COOKIE, checkPasscode, issuePasscodeToken } from "@/lib/passcode"

export async function unlockAction(
  passcode: string,
): Promise<{ ok: boolean; message?: string }> {
  if (!checkPasscode(passcode)) return { ok: false, message: "That passcode is not right." }
  const token = await issuePasscodeToken()
  const store = await cookies()
  store.set(PASSCODE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })
  return { ok: true }
}

export async function lockAction(): Promise<{ ok: boolean }> {
  const store = await cookies()
  store.delete(PASSCODE_COOKIE)
  return { ok: true }
}
