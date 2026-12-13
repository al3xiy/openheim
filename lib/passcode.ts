export const PASSCODE_COOKIE = "openheim_pass"
export const PASSCODE_TTL_MS = 30 * 86_400_000
const PBKDF2_ITERATIONS = 120_000

function encoder(): TextEncoder {
  return new TextEncoder()
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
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
  return toHex(signature)
}

export function newSalt(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return toHex(bytes.buffer)
}

export async function hashPasscode(passcode: string, salt: string): Promise<string> {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder().encode(passcode),
    "PBKDF2",
    false,
    ["deriveBits"],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder().encode(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    256,
  )
  return toHex(bits)
}

export async function createPasscodeRecord(passcode: string): Promise<{
  hash: string
  salt: string
  recoveryCode: string
  recoveryHash: string
}> {
  const salt = newSalt()
  const hash = await hashPasscode(passcode, salt)
  const recoveryCode = newRecoveryCode()
  const recoveryHash = await hashPasscode(normalizeRecovery(recoveryCode), salt)
  return { hash, salt, recoveryCode, recoveryHash }
}

export async function verifyPasscodeHash(
  passcode: string,
  hash: string,
  salt: string,
): Promise<boolean> {
  const candidate = await hashPasscode(passcode, salt)
  return constantTimeEqual(candidate, hash)
}

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

export function newRecoveryCode(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const chars = [...bytes].map((byte) => RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length])
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars
    .slice(8, 12)
    .join("")}-${chars.slice(12, 16).join("")}`
}

export function normalizeRecovery(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, "").toUpperCase()
}

export async function issueSessionToken(secret: string, ttlMs = PASSCODE_TTL_MS): Promise<string> {
  const expiry = Date.now() + ttlMs
  const signature = await hmacHex(secret, `openheim:${expiry}`)
  return `${expiry}.${signature}`
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string,
): Promise<boolean> {
  if (!token) return false
  const [expiryRaw, signature] = token.split(".")
  const expiry = Number(expiryRaw)
  if (!signature || !Number.isFinite(expiry) || expiry < Date.now()) return false
  const expected = await hmacHex(secret, `openheim:${expiry}`)
  return constantTimeEqual(signature, expected)
}

export function validatePasscode(passcode: string): string | null {
  if (passcode.length < 6) return "Use at least 6 characters."
  if (passcode.length > 200) return "That passcode is too long."
  if (/^\s+$/.test(passcode)) return "Use a visible passcode."
  return null
}
