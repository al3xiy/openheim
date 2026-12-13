import Link from "next/link"
import { passcodeEnabled } from "@/lib/passcode"
import { UnlockForm } from "@/components/unlock-form"

export const dynamic = "force-dynamic"

export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = typeof params.next === "string" ? params.next : "/"
  const enabled = passcodeEnabled()

  return (
    <main className="flex min-h-svh items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-10">
        <div className="space-y-3 text-center">
          <p className="font-serif text-3xl tracking-[0.3em]">OPENHEIM</p>
          <p className="label-caps">Private research desk</p>
        </div>
        {enabled ? (
          <UnlockForm next={next} />
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-sm text-ink-2">
              No passcode is set, so the desk is open. Set APP_PASSCODE in .env to close it.
            </p>
            <Link href="/" className="border-b border-ink pb-0.5 text-sm">
              Go to the desk →
            </Link>
          </div>
        )}
        <p className="text-center font-serif text-xs italic text-ink-3">
          One reader. One edition a day.
        </p>
      </div>
    </main>
  )
}
