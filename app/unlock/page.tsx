import Link from "next/link"

import { getPasscodeState } from "@/lib/passcode-store"
import { UnlockForm } from "@/components/unlock-form"

export const dynamic = "force-dynamic"

export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = typeof params.next === "string" ? params.next : "/"
  const state = await getPasscodeState()

  return (
    <main className="flex min-h-svh items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-10">
        <div className="space-y-3 text-center">
          <p className="font-serif text-3xl tracking-[0.3em]">OPENHEIM</p>
          <p className="label-caps">Private research desk</p>
          <p className="text-[11px] tracking-[0.12em] text-ink-3 uppercase">
            {state.enabled
              ? state.source === "env"
                ? "Locked by environment"
                : "Passcode protected"
              : "Open desk"}
          </p>
        </div>

        <UnlockForm
          next={next}
          enabled={state.enabled}
          source={state.source}
          hasRecovery={state.hasRecovery}
        />

        <p className="text-center font-serif text-xs italic text-ink-3">
          One reader. One edition a day.
        </p>
        <p className="text-center text-[11px] text-ink-3">
          <Link href="/" className="border-b border-hairline pb-0.5 hover:border-ink">
            Back to the desk
          </Link>
        </p>
      </div>
    </main>
  )
}
