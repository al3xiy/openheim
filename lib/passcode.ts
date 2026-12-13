import { env } from "@/lib/env"

export const PASSCODE_COOKIE = "openheim_pass"
const TTL_MS = 30 * 86_400_000

function encoder(): TextEncoder {
  return new TextEncoder()
}

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const signature = await crypto.subtle.sign("HMAC", key, encoder().encode(payload))
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function passcodeEnabled(): boolean {
  return Boolean(env.APP_PASSCODE)
}

export function checkPasscode(input: string): boolean {
  if (!env.APP_PASSCODE) return true
  return constantTimeEqual(input, env.APP_PASSCODE)
}

export async function issuePasscodeToken(): Promise<string> {
  const secret = env.APP_PASSCODE || ""
  const expiry = Date.now() + TTL_MS
  const signature = await hmacHex(secret, `openheim:${expiry}`)
  return `${expiry}.${signature}`
}

export async function verifyPasscodeToken(token: string | undefined | null): Promise<boolean> {
  if (!env.APP_PASSCODE) return true
  if (!token) return false
  const [expiryRaw, signature] = token.split(".")
  const expiry = Number(expiryRaw)
  if (!signature || !Number.isFinite(expiry) || expiry < Date.now()) return false
  const expected = await hmacHex(env.APP_PASSCODE, `openheim:${expiry}`)
  return constantTimeEqual(signature, expected)
}
