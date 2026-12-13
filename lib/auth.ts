import { timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"
import { PASSCODE_COOKIE } from "@/lib/passcode"
import { getPasscodeGuard, verifyCookieForGuard } from "@/lib/passcode-store"
import { env } from "@/lib/env"

function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function hasBearerSecret(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? ""
  const token = header.startsWith("Bearer ") ? header.slice(7) : ""
  if (!env.CRON_SECRET || !token) return false
  return constantTimeEqual(token, env.CRON_SECRET)
}

export async function hasPasscodeCookie(request: NextRequest): Promise<boolean> {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return true
  return verifyCookieForGuard(guard, request.cookies.get(PASSCODE_COOKIE)?.value)
}

/** Cron/engine endpoints accept the Bearer secret or a valid passcode cookie. */
export async function isControlAuthorized(request: NextRequest): Promise<boolean> {
  if (hasBearerSecret(request)) return true
  return hasPasscodeCookie(request)
}

export function unauthorized(): Response {
  return Response.json({ ok: false, error: "unauthorized" }, { status: 401 })
}
