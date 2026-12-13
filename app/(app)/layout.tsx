import { AppShell } from "@/components/shell/app-shell"
import { getShellState } from "@/lib/shell-data"

export const dynamic = "force-dynamic"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const state = await getShellState()
  return <AppShell state={state}>{children}</AppShell>
}
