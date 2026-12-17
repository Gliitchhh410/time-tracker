# Time Tracker

Employees clock in, track breaks and review their hours in Expo. Managers use the React dashboard to plan shifts, correct or approve entries and export reports. Both clients use the same Fastify API and Supabase database.

## Recordings

- [Time Tracker walkthrough · 4:59](https://drive.google.com/file/d/1cpohNd4o8i_-STgQcaT-hMmgaKp7JA59/view?usp=sharing) — employee time clock, manager review and implementation.
- [Strength showcase · Backend · 3:54](https://drive.google.com/file/d/1KgJfXCfGgrMwfnoBpBDySCfW-mjoRpuy/view?usp=sharing) — how Dalil uses speech timing to assess fluency.

## Project guide

| Project | Setup | Environment |
| --- | --- | --- |
| Employee app | [Expo and React Native](mobile/README.md) | [Mobile settings](mobile/.env.example) |
| REST API | [Fastify and Supabase](backend/README.md) | [Server settings](backend/.env.example) |
| Manager dashboard | [Vite, React and Tailwind](dashboard/README.md) | [Dashboard settings](dashboard/.env.example) |

The [OpenAPI specification](backend/docs/openapi.json) describes the HTTP endpoints. The [Daily Register reference](design/Daily-Register.html) is an offline design example with sample data.

## Review the app

Use the employee account on mobile and the manager account on the dashboard. Reviewer credentials are shared privately. For a fresh local setup, the seed command creates five employees and one manager, with two weeks of attendance history, overtime, late arrivals and upcoming shifts. Follow the [Android and push setup guide](docs/android.md) for phone testing.

## Start with Supabase

1. Start with a clean project. Apply the [database migration](backend/supabase/migrations/202612160001_phase1_schema.sql) once before creating users. Run the [verification SQL](backend/supabase/verification/phase1_schema.sql).
2. Copy backend/.env.example to backend/.env. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY. Keep the secret on the server. Neither client needs it.
3. Run `npm ci` then `npm run seed` from backend. This creates five employees, a manager, schedules, past entries and two private buckets. Open the locally generated backend/.env.seed.json to find disposable credentials. Keep it outside version control and recordings. Use employee-1 on mobile and manager on the dashboard.
4. In Supabase Auth URL Configuration, allow the employee web URL for email verification (`EMPLOYEE_WEB_URL`, default `http://localhost:8081/`). For password recovery, allow the native default `timetracker://reset-password` or set SUPABASE_RESET_REDIRECT_URL to `http://localhost:8081` for Expo web and allow that URL. Restart Fastify after environment changes. Email testing needs a deliverable account and a configured sender for recipients outside the project team.

## Run locally

Use Node 22 LTS with npm. In separate terminals from this directory, run these commands in order. Each project owns its lockfile. On PowerShell use npm.cmd if script execution is disabled.

| Directory | Install | Start | Check |
|---|---|---|---|
| [backend](backend/README.md) | `npm ci` | `npm run dev` | http://localhost:3000/health |
| [dashboard](dashboard/README.md) | `npm ci` | `npm run dev` | http://localhost:5173 |
| [mobile](mobile/README.md) | `npm ci` | `npm run web` | http://localhost:8081 |

For a phone, copy backend/.env.example to backend/.env and set HOST=0.0.0.0 on a trusted network. In mobile/.env set EXPO_PUBLIC_API_URL=http://YOUR_PC_WIFI_IPV4:3000 using the Wi-Fi address from ipconfig. Restart both processes. Open /health on the phone first and check for {"status":"ok"}, then launch the native client using the mobile instructions. Keep keys and build credentials out of Git.

## Verification

See the [architecture and regression guide](docs/verification.md) for module responsibilities, automated checks and recorded browser comparisons. Keep the three projects together with shared/api.d.ts.

Run `npm run build` and `npm test` in backend, `npm run build` in dashboard, and `npm run typecheck` in mobile. See [database setup](backend/supabase/README.md) for the migration and live verification. The local test harness substitutes Supabase Auth functions with controlled fixtures. Live token, email and device delivery checks remain separate.

## Try a shift

Sign in as employee-1. Clock in, start a break, reload, end the break and confirm clock-out. In the manager dashboard select Time entries and search for the same employee. Review the entry, approve it, then select Reports to export a CSV. Return to History on the phone to see the change. Use the previous week to inspect seeded overtime.

## Current limitations

- Live sessions use SecureStore on native and session storage on web.
- The manager overview uses private Supabase Realtime broadcasts from the API. The dashboard also refreshes on focus and every minute. Direct database edits bypass the broadcast. Remote push requires a configured native build, the second migration and an enabled worker. Local scheduling is the default.
- The API validates user sessions, reads through RLS and restricts privileged writes to server code. Keyed locks coordinate related writes within a single Fastify process. Multi-instance deployment needs database transactions for cross-table state changes. The register uses server-side search and pagination. Overtime calculations include complete weeks around the requested dates.
- Verify email delivery, deep links, reminder delivery and avatar selection on a physical device before release.
