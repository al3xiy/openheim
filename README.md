# Openheim

A calm, black-and-white agentic research desk. Every day it searches the AI and software world, writes a short newspaper-style report, emails it to one reader in Nairobi, and files the findings as actions, plans, research questions, radar entries and product ideas.

Stack: Next.js (App Router) · Tailwind v4 · Drizzle ORM + Neon Postgres · Groq (free tier) · Resend · React Email · Recharts.

## Local setup

```bash
pnpm install
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL, GROQ_API_KEY, RESEND_API_KEY, EMAIL_TO, CRON_SECRET
pnpm db:generate            # generate migrations (already committed)
pnpm db:migrate             # apply to Neon via DIRECT_URL
pnpm db:seed                # topics, watchlist, feeds, goals, skills, settings
pnpm dev
```

Open http://localhost:3000. If `APP_PASSCODE` is set you will land on `/unlock`.

Useful commands:

```bash
pnpm lint && pnpm typecheck && pnpm build
pnpm test
pnpm db:studio
```

The sample email template is previewable at `/dev/email-preview` outside production.

## How it works

- **Activate** starts research immediately; the email goes out as soon as the report is prepared.
- **Send time** offers Now, In N minutes, At a time and Daily times. One-off sends work with Activate off — that is the test path.
- A run is a database row advanced in resumable slices by any trigger (browser, self-chain, external tick). A lease prevents double-processing.
- Every external call is wrapped: failures become run events, never crashes.
- The agent console shows the live event log; every run is replayable and downloadable as JSON.

## Scheduling

Vercel Hobby cron runs once a day, so custom delivery times use an external free ticker:

- **cron-job.org** (recommended): `GET https://<app>/api/cron/tick` every 10 minutes with header `Authorization: Bearer $CRON_SECRET`.
- **GitHub Actions** alternative: `.github/workflows/tick.yml` (add `CRON_SECRET` and `OPENHEIM_APP_URL` repo secrets).
- Vercel keeps one daily catch-up cron (`vercel.json`, 04:00 UTC ≈ 07:00 EAT).

## Deploy

1. Neon: create the project, copy the pooled (`DATABASE_URL`) and direct (`DIRECT_URL`) strings.
2. Resend: create an API key; while using `onboarding@resend.dev`, `EMAIL_TO` must be the account email.
3. Groq: create an API key; open **Models → Refresh from Groq** after the first deploy.
4. Vercel: import the repo, set every variable from `.env.example`, deploy.
5. Run `pnpm db:migrate && pnpm db:seed` once against production.
6. Create the external tick job; confirm the Vercel catch-up cron appears.
7. Smoke test: Activate → search starts → report prepared → email arrives → rate it.
8. Set daily delivery times on `/schedule`, leave Activate on, confirm exactly one email per slot.

## Notes

- No authentication in v1. Set `APP_PASSCODE` before deploying; cron endpoints use the Bearer secret.
- Free-tier limits (Groq, Resend, Tavily/Exa/Serper, Neon) are used conservatively by design. Models churn: the chain, fallback and refresh live under `/models`.
- Decisions taken during the build are logged in `DECISIONS.md`; the source blueprint is `Blueprint.md`.
