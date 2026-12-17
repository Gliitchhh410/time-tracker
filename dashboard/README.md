# Time Tracker dashboard

React, Vite, TypeScript, Tailwind CSS v4 and Geist Variable manager dashboard. It uses the Daily Register hierarchy and warm light/dark themes from the design reference. The API status link opens the live `GET /health` check.

Requires Node.js 22.14.0 and npm 10.9.2. Copy `.env.example` to `.env` and set `VITE_API_URL` to the Fastify API origin; the default is `http://localhost:3000`. Configure backend CORS for the Vite origin before signing in.

```sh
npm install
npm run dev
npm run typecheck
npm run build
npm run lint
```

Manager sign-in calls `POST /auth/login`; the returned bearer token is held in session storage and sent to the protected API routes. The dashboard loads employee profiles, time entries, weekly shifts and report summaries from Fastify. Corrections, approvals, shift writes and CSV exports are sent to their matching API routes. API failures remain visible and do not create local demo results.

See the [architecture and regression guide](../docs/verification.md). Type checking requires [the shared API declarations](../shared/api.d.ts) in the parent workspace.
