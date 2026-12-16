# Openheim

A calm, black-and-white agentic research desk. Every day it searches the AI and software world through a **Kenya-first, global-next** lens, writes a newspaper-style report, emails it to one reader in Nairobi, and files the findings as actions, plans, research questions, radar entries and product ideas.

The original monochrome visual design and newspaper email are authoritative. The later colour/dark-theme redesign was rejected and removed. The current direction is white, black and blue: original hairlines and serif display, generously rounded corners (`rounded-lg`/`rounded-xl`, pill badges), blue primary actions, navy headings, slate paragraphs, blue links and semantic status badges (green/red/amber/blue/orange). The calendar adds eight tick colours and tinted days. The functional additions remain: a progress mountain, a daily momentum calendar, project dossiers with a Kenya/global market lens, and a full passcode flow.

Stack: Next.js (App Router) · Tailwind v4 · shadcn/ui · Drizzle ORM + Neon Postgres · Groq (free tier) · Resend · React Email · Recharts.

## Local setup

```bash
pnpm install
cp .env.example .env        # DATABASE_URL, DIRECT_URL, GROQ_API_KEY, RESEND_API_KEY, EMAIL_TO, CRON_SECRET
pnpm db:generate            # generate migrations (already committed)
pnpm db:migrate             # apply to Neon via DIRECT_URL
pnpm db:seed                # topics, Kenyan watchlist, feeds, goals, skills, settings
pnpm dev
```

Open http://localhost:3000. Set a passcode from **Settings → Passcode & gate** (or visit `/unlock`) before sharing the URL.

Useful commands:

```bash
pnpm lint && pnpm typecheck && pnpm build
pnpm test
pnpm db:studio
```

The sample report email is previewable at `/dev/email-preview` outside production.

## How it works

- **Activate** starts research immediately; the email goes out as soon as the report is prepared.
- **Send time** offers Now, In N minutes, At a time and Daily times. One-off sends work with Activate off — that is the test path.
- A run is a database row advanced in resumable slices by any trigger (browser, self-chain, external tick). A lease prevents double-processing.
- Research runs a **bounded tool-calling agent loop**: `search_web`, `fetch_url`/`read_article`, `read_feed`, `hn_search`, `github_releases`, `hf_trending`, `arxiv_search`, `recall`, `coverage_status`, `save_candidate`, `finish_research`. State persists after every step; budgets are enforced in code. A deterministic PLAN/COLLECT fallback protects the run if tool calling fails twice.
- **Coverage targets:** ≥60 candidates, ≥25 analysed, ≥18 findings, 14–20 report items across ≥5 sections. A critic pass after writing can re-enter the loop with gaps (max 2 reflection rounds) and ships an honest coverage note if still below target.
- **Freshness is hard-capped at 48h** (primary 36h window, widened to 48h only when candidates are short). Previous-edition repeats are dropped unless the stored finding summary shows a concrete material update. Everything is visible in the **research funnel** (total, per source adapter, per topic, aggregated discards) on the Agent page and run replay.
- **Deep dive:** “Run focused research” creates a `DIVE` run and stores a dossier (background, current state, key sources, open questions, what Alex should do) on the research-queue item.
- Every external call is wrapped: failures become run events, never crashes.
- The agent console shows a live mission-control view; every run is replayable and downloadable as JSON. New reasoning events (`AGENT_THOUGHT`, `TOOL_CALL`, `TOOL_RESULT`, `COVERAGE_UPDATE`, `CRITIC_VERDICT`, `REFLECTION_START`) appear in the activity stream with a **Reasoning** filter.
- New reports carry optional key takeaways, Kenya angles, global overlaps, a progress snapshot and a pioneer quote; the newspaper email/PDF render the editorial edition, with colour-coded links, labels, reality check and to-dos.
- **Fresh news is enforced in code:** hard 48h recency ceiling, material-update-aware previous-edition filtering, lead/section duplicate removal, and URL validation that strips any report URL not stored in `articles`.
- **PDF:** every edition has a Download PDF button and `/api/reports/[id]/pdf`; the email includes the same link.
- **Logo:** `public/android-chrome-512x512.png` is used in the web report, PDF and email masthead.

## The desk

- **Overview** — status, latest edition, desk state and the Kenya/global lens.
- **Agent** — live mission control, stage rail, activity log and findings.
- **Reports** — archive and a hierarchical web edition with progress and quote.
- **Actions / Plans / Research queue / Radar** — the work coming out of each edition.
- **Projects** — a Kenya-first product lab. Every project has a market-lens detail page with Kenya fit, global potential, notes, stage history and linked actions.
- **Growth / The climb / Calendar** — goals, skills, an endless monochrome mountain and a daily tick calendar with streaks and XP.
- **Schedule / Sources / Models / Settings** — timing, feeds and quotas, Groq chain, profile, passcode and budgets.

## Freshness, PDF and reset

- Reports never reuse a story URL or near-identical headline from an earlier edition. If too few fresh stories survive, the run fails honestly or produces a thin edition.
- `pnpm db:reset` keeps only the latest report for today (plus its run, findings, articles and actions), while preserving settings, topics, feeds, goals, skills and personal progress. It deletes older reports, runs, plans, products and old feedback.
- The PDF is rendered server-side with `@react-pdf/renderer` and includes the logo and the colour hierarchy.

## Passcode & desk gate

The app is single-user. The gate supports:

- **Set passcode** from Settings or the first visit to `/unlock`.
- **Change / remove** with the current passcode.
- **Forgot passcode** using the one-time recovery code generated when the passcode is set.
- **Lock the desk** to clear the session cookie.
- `APP_PASSCODE` remains a deployment-level fallback and cannot be removed from the UI.

Passcodes are stored as salted PBKDF2 hashes. Sessions are HMAC-signed httpOnly cookies and are invalidated when the passcode changes. The proxy checks the database-backed passcode on every request; cron routes remain Bearer-secret protected.

## Scheduling

Vercel Hobby cron runs once a day, so custom delivery times use **cron-job.org** (external free ticker):

1. In Vercel, confirm these production environment variables are set, then redeploy:
   - `CRON_SECRET` — a long random string, e.g. `openssl rand -hex 32`
   - `NEXT_PUBLIC_APP_URL` — the full deployment origin, e.g. `https://<app>.vercel.app` (no trailing slash)
2. Create a free job at [cron-job.org](https://cron-job.org):
   - **URL:** `https://<app>.vercel.app/api/cron/tick`
   - **Schedule:** every 10 minutes (`*/10 * * * *`) — **not** once a day at the delivery time. A tick only *starts/advances* research (one ≤240s slice); it never delivers by itself. Research must start `leadMinutes` **before** delivery, so ticks have to begin at delivery − lead (e.g. from 06:35 for a 07:00 edition) and keep coming while the run progresses.
   - **Method:** `GET`
   - **Header:** `Authorization: Bearer <CRON_SECRET>`
   - Timezone: **Africa/Nairobi** (the job's clock must match `Settings.timezone`).
   - Enable failure notifications and response history for visibility.
3. Run **Test run** in cron-job.org. It should return HTTP `200` with `{"ok":true,"accepted":true}` immediately; the tick finishes in the background within the route's `maxDuration`. That `200` only means the tick was *accepted* — it does **not** mean a report was sent. The real outcome (`scheduled … / advance … / send … / reaped stale …`) is logged as `cron tick …` in Vercel function logs, in the run's event log on the Agent page, and in Reports (`emailStatus`).
   - `401` means the Bearer token does not match `CRON_SECRET` in Vercel.
   - `404` means `NEXT_PUBLIC_APP_URL` / the job URL is wrong or the deployment is not live.
   - `307` usually means the job URL is missing `/api/cron/tick` and hit the app root instead.
4. Optional local smoke test:

   ```bash
   curl --fail --silent --show-error \
     -H "Authorization: Bearer $CRON_SECRET" \
     "${NEXT_PUBLIC_APP_URL%/}/api/cron/tick"
   ```

Vercel keeps one daily catch-up cron (`vercel.json`, 04:00 UTC ≈ 07:00 EAT) as a safety net. It is not a replacement for the external ticker: Hobby crons run somewhere within the hour, and the catch-up path only covers the default morning window, not custom delivery times.

Delivery-time math: a healthy run takes ~14 minutes of slices (longer under Groq rate limits), and each tick advances one ≤240s slice. With ticks every 10 minutes, set **lead minutes ≥ 45–60** if you want the email sharp at the delivery time; the default 25 only works when the self-chain (below) is carrying slices back-to-back. The tick also hands still-RUNNING runs to the self-chaining advance route (`/api/runs/[id]/advance`), which needs `NEXT_PUBLIC_APP_URL` set correctly in Vercel — if that is wrong the chain silently no-ops and the 10-minute ticks (or an open Agent page) are the only drivers. Finally, each tick reaps abandoned runs (`QUEUED`/`RUNNING` older than 90 minutes with no active lease → `FAILED`): before this, one dead run blocked slot creation indefinitely because slot creation requires no active run.

The old GitHub Actions ticker has been removed because scheduled workflows are delayed/inconsistent and its missing `OPENHEIM_APP_URL` secret caused the `curl: (3) URL rejected: No host part in the URL` failure.

## Deploy

1. Neon: create the project, copy the pooled (`DATABASE_URL`) and direct (`DIRECT_URL`) strings.
2. Resend: create an API key; while using `onboarding@resend.dev`, `EMAIL_TO` must be the account email.
3. Groq: create an API key; open **Models → Refresh from Groq** after the first deploy.
4. Vercel: import the repo, set every variable from `.env.example`, deploy.
5. Run `pnpm db:migrate && pnpm db:seed` once against production.
6. Create the external tick job; confirm the Vercel catch-up cron appears.
7. Smoke test: Activate → search starts → report prepared → email arrives → rate it.
8. Set a passcode, set daily delivery times on `/schedule`, leave Activate on, confirm exactly one email per slot.

## Notes

- The app is designed for one reader. Passcode gate strongly recommended; cron endpoints use the Bearer secret.
- Free-tier limits (Groq, Resend, Tavily/Exa/Serper, Neon) are used conservatively by design. Models churn: the chain, fallback and refresh live under `/models`.
- Decisions taken during the build are logged in `DECISIONS.md`; the source blueprint is `Blueprint.md`, with the v1.1 addendum in §21.
