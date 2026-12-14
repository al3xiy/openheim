# Openheim v1.1 — UI, Kenya, Progress & Security

Working checklist derived from the 2026-12-13 request. Each phase ends with
`pnpm test && pnpm lint && pnpm typecheck && pnpm build` before moving on.

## Phase A — Correctness fixes
- [x] Fix analyst batch index (send `index + offset`, map findings correctly)
- [x] Make the READY → SENDING claim conditional and recover stale sends
- [x] Add tests: analyst batching, token limiter, source adapter fixtures,
      scheduler window helpers, and send-claim guard
- [x] Update DECISIONS.md and Blueprint.md with the fixes

## Phase B — Design system, theme, shell — REVERTED
- [x] Original monochrome design restored: white canvas, black ink, hairlines,
      Cormorant Garamond display, Geist UI, rounded-md controls, no dark theme
- [x] Original AppShell, sidebar, top bar, overview, agent console and report
      web page restored from the pre-redesign implementation
- [x] Original Sonner position and monochrome toast styling restored
- [x] Generated shadcn components and extra dependencies removed
- [x] Legacy-style compatibility exports kept for new screens (Button/Card/Badge)
- [x] Blueprint §21 updated with the revert

## Phase C — Editorial report, Kenya lens, progress + quotes
- [x] Report schema: `keyTakeaways`, `kenya`/`global` sections, item
      `kenyaAngle` + `globalOverlap`, `progress`, `quote`
- [x] Quote library from famous computer engineers (deterministic per day)
- [x] Progress snapshot helper used by synthesis
- [x] Normalizer + fallback support new fields
- [x] Prompts: Kenya-first, global-overlap opportunities, project-first analysis
- [x] Seed: Kenyan market topics, entities, goals and profile context
- [x] Reverted React Email and web report document to the original newspaper style
- [x] Kept new report fields optional; old email/web report ignore them
- [x] Update email text + fixture + tests
- [x] Add Blueprint research guidance

## Phase D — Progress mountain + calendar
- [x] Schema: `progress_ticks`; migration generated
- [x] Progress math: XP, altitude, level, streak, trail, dates
- [x] `/progress`: endless mountain SVG, climber marker, trail, camps, stats
- [x] `/calendar`: month grid, grayscale skill/goal ticks, day panel, streak,
      XP, level, quests; server actions to toggle ticks
- [x] Navigation links added (sidebar + ⌘K)
- [x] Tests for progress math and calendar grid

## Phase E — Projects and Agent console
- [x] Projects market lens: Kenya fit, global potential, niche, notes
- [x] Schema: project market fields; migration
- [x] `/projects/[id]` detail page with edit, stage history, linked work
- [x] Projects list Kenya/global scorecards in the original monochrome style
- [x] Synthesis prompt prioritises projects/SaaS/MVPs that fit Kenya and scale
- [x] Agent console redesign reverted; original console restored
- [x] Tests for project scoring where pure

## Phase F — Passcode v2
- [x] Schema: passcode hash/salt/recovery/set-at; migration
- [x] Passcode library: scrypt hashing, recovery codes, signed sessions
- [x] `/unlock`: unlock, first-time set, forgot via recovery, re-set
- [x] Settings: set / change / remove passcode, recovery code display, sign out
- [x] Proxy uses DB passcode or env fallback; rate-limit attempts
- [x] Tests for hashing, recovery and session tokens
- [x] Blueprint security section updated

## Phase G — Verification & docs
- [x] All routes render; full-width layout checked
- [x] `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` all green
- [x] README + DECISIONS.md + Blueprint.md updated
- [x] Final TODO check-off and summary

## Verification (2026-12-13)

- `pnpm test` — 14 files, 65 tests passing
- `pnpm lint` — clean
- `pnpm typecheck` — clean
- `pnpm build` — succeeded; `/progress`, `/calendar`, `/projects/[id]`, `/unlock` and the DB-backed proxy are included
- Migration `0001_known_human_cannonball.sql` applied to Neon
- `pnpm db:seed` run; Kenya topics/entities/feeds/goals/skills added and reader profile refreshed
- Headless Chrome smoke test: original overview, agent, report, progress, calendar, projects, project dossier, settings and unlock render in the restored monochrome style
- Original newspaper email restored and rendered successfully (40 KB HTML / plain text)
- Passcode runtime test: set → verify passcode → verify recovery → verify session → remove, all clean
- Proxy runtime test: with a passcode set, `/` → 307 `/unlock?next=%2F`, `/unlock` → 200, `/api/runs` → 401; passcode removed afterwards
- All 22 app routes (including run replay, report, project dossier, growth sub-pages and unlock) returned 200
- Progress tick table insert/delete smoke test passed for both skill and goal ticks
- Seeded duplicates cleaned: 16 unique feeds, 10 unique goals; re-running the seed is now a no-op for existing rows

## Phase H — Final visual polish (2026-12-14)
- [x] Keep original serif/hairline style; increase to `rounded-lg` controls and `rounded-xl` cards
- [x] Add blue primary actions (white / black / blue palette)
- [x] Semantic status badges: green success, red failure, amber warning, blue running/info, orange pending
- [x] Text colour hierarchy: navy headings, slate paragraphs, blue links/eyebrows, blue key numerals, blue emphasis
- [x] Calendar colour system: eight tick tones, tinted day cells, blue streak card
- [x] Growth-trend chart restored at the bottom of Overview
- [x] Full-height shell; only the content area scrolls; content spans full width
- [x] Overview reduced to agent card + latest edition + four pulse cards
- [x] Agent console reduced to run summary + stage rail + four counters + activity/findings
- [x] Verified overview, agent console, reports and settings in Chrome after the polish

## Phase I — Email, freshness, PDF, reset, mobile (2026-12-14)
- [x] Email colour hierarchy: navy titles, slate body, blue links/labels, red lead label, amber reality check, green to-dos
- [x] Logo (`public/android-chrome-512x512.png`) in email, web report and PDF
- [x] Programmatic freshness filter (URL + near-identical headline) in score, analyse and synthesis
- [x] PDF renderer + `/api/reports/[id]/pdf` + web/email download links
- [x] `pnpm db:reset` keeps only today's latest report/run/findings/actions; old research/plans/products cleared
- [x] DB reset run: 1 report, 1 run, 16 findings, 16 articles, 11 actions
- [x] Mobile shell/top bar/calendar/report responsiveness checked at 390×844
- [x] `pnpm test` 71 tests, lint, typecheck and build green
