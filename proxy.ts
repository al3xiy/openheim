import { NextResponse, type NextRequest } from "next/server"
import { PASSCODE_COOKIE } from "@/lib/passcode"
import { getPasscodeGuard, verifyCookieForGuard } from "@/lib/passcode-store"

const PUBLIC_PATHS = ["/unlock"]

export async function proxy(request: NextRequest) {
  const guard = await getPasscodeGuard()
  if (!guard.enabled) return NextResponse.next()
  const { pathname } = request.nextUrl

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/api/cron") ||
    /^\/api\/reports\/[^/]+\/rate/.test(pathname) ||
    /^\/api\/reports\/[^/]+\/pdf/.test(pathname)
  ) {
    return NextResponse.next()
  }

  const token = request.cookies.get(PASSCODE_COOKIE)?.value
  if (await verifyCookieForGuard(guard, token)) return NextResponse.next()

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 })
  }

  const url = request.nextUrl.clone()
  url.pathname = "/unlock"
  url.searchParams.set("next", pathname)
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
