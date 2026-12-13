import { getSettings } from "@/lib/settings"
import { providerStatus } from "@/lib/env"
import { PageHeader } from "@/components/page-header"
import { HairlineCard } from "@/components/ui/card"
import {
  BudgetForm,
  EmailForm,
  LockButton,
  ProfileForm,
  TimezoneForm,
} from "@/components/settings/settings-forms"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const settings = await getSettings()
  const providers: { label: string; on: boolean }[] = [
    { label: "Database", on: providerStatus.database },
    { label: "Groq", on: providerStatus.groq },
    { label: "Resend", on: providerStatus.resend },
    { label: "Email recipient", on: Boolean(settings.recipientEmail || providerStatus.email) },
    { label: "Cron secret", on: providerStatus.cron },
    { label: "Tavily", on: providerStatus.tavily },
    { label: "Exa", on: providerStatus.exa },
    { label: "Serper", on: providerStatus.serper },
    { label: "GitHub token", on: providerStatus.github },
  ]

  return (
    <div className="space-y-14">
      <PageHeader
        title="Settings"
        description="The reader profile, the inbox, the budgets and the gate. Secrets stay server-side."
      />

      <section className="space-y-5">
        <p className="label-caps">Readiness</p>
        <div className="flex flex-wrap gap-2">
          {providers.map((provider) => (
            <span
              key={provider.label}
              className={
                provider.on
                  ? "border border-ink px-3 py-1.5 text-[10px] uppercase tracking-[0.1em]"
                  : "border border-hairline px-3 py-1.5 text-[10px] uppercase tracking-[0.1em] text-ink-3"
              }
            >
              {provider.label} · {provider.on ? "on" : "off"}
            </span>
          ))}
        </div>
        {!providerStatus.passcode ? (
          <p className="border border-ink p-4 text-sm">
            APP_PASSCODE is not set. Anyone with the URL can trigger runs and spend the free quotas. Set it before
            deploying.
          </p>
        ) : null}
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Profile context</p>
        <ProfileForm profile={settings.profileContext} />
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Email</p>
        <EmailForm recipientEmail={settings.recipientEmail} senderLabel={settings.senderLabel} />
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Budgets</p>
        <BudgetForm
          budgets={{
            dailySearchBudget: settings.dailySearchBudget,
            maxArticlesPerReport: settings.maxArticlesPerReport,
            maxTestRunsPerDay: settings.maxTestRunsPerDay,
          }}
        />
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Time</p>
        <TimezoneForm timezone={settings.timezone} />
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Gate</p>
        <div className="flex flex-wrap items-center gap-4">
          <HairlineCard className="flex-1">
            <p className="text-sm">
              {providerStatus.passcode
                ? "Passcode gate is ON. The cookie lasts 30 days."
                : "Passcode gate is OFF. Set APP_PASSCODE in .env to protect the desk."}
            </p>
          </HairlineCard>
          {providerStatus.passcode ? <LockButton /> : null}
        </div>
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <p className="label-caps">Danger zone</p>
        <p className="max-w-2xl text-sm text-ink-2">
          Reset is intentionally disabled. To start over, drop the schema and re-run the migrations and seed against the
          database directly.
        </p>
      </section>
    </div>
  )
}
