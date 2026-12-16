import Link from "next/link"

import { getPasscodeState } from "@/lib/passcode-store"
import { UnlockForm } from "@/components/unlock-form"

export const dynamic = "force-dynamic"

/**
 * Passcode gate, painted entirely from the active theme's tokens
 * (Settings → Appearance): ink panel, pop discs/rings, canvas form side.
 * All colours are CSS variables, so switching theme repaints this screen too.
 */
export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = typeof params.next === "string" ? params.next : "/"
  const state = await getPasscodeState()

  return (
    <main className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Artistic panel — theme ink ground, pop geometry */}
      <section className="relative flex min-h-64 items-end overflow-hidden bg-ink text-paper lg:min-h-svh">
        <div aria-hidden className="absolute inset-0">
          <div className="absolute -top-28 -right-20 size-96 rounded-full border-[26px] border-primary/85" />
          <div className="absolute top-24 right-40 size-44 rounded-full border border-paper/25" />
          <div className="absolute -bottom-24 -left-16 size-72 rounded-full bg-primary/30" />
          <div className="absolute bottom-40 left-1/3 size-24 rounded-t-full bg-secondary/20" />
          <div className="absolute top-1/2 left-10 hidden size-3 rounded-full bg-primary lg:block" />
          <div className="absolute top-16 left-24 hidden size-1.5 rounded-full bg-paper/60 lg:block" />
        </div>

        <div className="relative space-y-4 p-8 lg:p-14">
          <p className="text-[10px] font-semibold tracking-[0.34em] text-paper/60 uppercase">
            Private research desk · Nairobi
          </p>
          <p className="font-serif text-5xl tracking-[0.08em] lg:text-7xl">
            OPEN<span className="italic">heim</span>
          </p>
          <div className="flex items-center gap-2 pt-2" aria-hidden>
            <span className="size-3 rounded-full bg-primary ring-2 ring-paper/30" />
            <span className="size-3 rounded-full bg-secondary" />
            <span className="size-3 rounded-full bg-paper/80" />
          </div>
        </div>
      </section>

      {/* Form side — theme canvas */}
      <section className="flex items-center justify-center px-6 py-14">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2 text-center">
            <p className="label-caps">The desk is locked</p>
            <p className="text-[11px] tracking-[0.12em] text-ink-3 uppercase">
              {state.enabled
                ? state.source === "env"
                  ? "Locked by environment"
                  : "Passcode protected"
                : "Open desk"}
            </p>
          </div>

          <div className="rounded-xl border border-hairline bg-paper p-6">
            <UnlockForm
              next={next}
              enabled={state.enabled}
              source={state.source}
              hasRecovery={state.hasRecovery}
            />
          </div>

          <p className="text-center text-[11px] text-ink-3">
            <Link href="/" className="border-b border-hairline pb-0.5 hover:border-primary hover:text-primary">
              Back to the desk
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
