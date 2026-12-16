import { getSettings } from "@/lib/settings"
import { providerStatus } from "@/lib/env"
import { getPasscodeState } from "@/lib/passcode-store"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { PasscodeForm } from "@/components/settings/passcode-form"
import { AppearanceForm } from "@/components/settings/appearance-form"
import { DEFAULT_THEME, isThemeId } from "@/lib/theme"
import {
  BudgetForm,
  EmailForm,
  ProfileForm,
  TimezoneForm,
} from "@/components/settings/settings-forms"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  const settings = await getSettings()
  const passcode = await getPasscodeState()
  const providers: { label: string; on: boolean }[] = [
    { label: "Database", on: providerStatus.database },
    { label: "Groq", on: providerStatus.groq },
    { label: "Resend", on: providerStatus.resend },
    { label: "Email recipient", on: Boolean(settings.recipientEmail || providerStatus.email) },
    { label: "Cron secret", on: providerStatus.cron },
    { label: "Passcode", on: passcode.enabled },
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
            <Badge key={provider.label} variant={provider.on ? "success" : "muted"}>
              {provider.label} · {provider.on ? "on" : "off"}
            </Badge>
          ))}
        </div>
        {!passcode.enabled ? (
          <p className="border border-ink p-4 text-sm">
            No passcode is set. Anyone with the URL can trigger runs and spend the free quotas. Set one below
            before sharing the app.
          </p>
        ) : null}
      </section>

      <section className="space-y-5 border-t border-hairline pt-8">
        <p className="label-caps">Appearance</p>
        <p className="max-w-2xl text-sm text-ink-2">
          One click repaints the whole desk — buttons, links, sidebar, charts and the passcode
          screen. The pop colour carries every button and accent; the main colours carry the
          canvas and ink.
        </p>
        <AppearanceForm currentTheme={isThemeId(settings.theme) ? settings.theme : DEFAULT_THEME} />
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
        <p className="label-caps">Passcode &amp; gate</p>
        <PasscodeForm
          state={{
            enabled: passcode.enabled,
            source: passcode.source,
            hasRecovery: passcode.hasRecovery,
            updatedAt: passcode.updatedAt ? passcode.updatedAt.toISOString() : null,
          }}
        />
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
