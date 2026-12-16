# Time Tracker

Phase 1 connects the employee and admin clients to a Fastify health endpoint. Both screens are temporary connectivity checks. The 18 business routes are specified in [OpenAPI](backend/docs/openapi.json) and [Zod](backend/src/contracts.ts).

## Run locally

Use Node 22 LTS with npm. In separate terminals from this directory, run these commands in order. Each project owns its lockfile. On PowerShell use npm.cmd if script execution is disabled.

| Directory | Install | Start | Check |
|---|---|---|---|
| [backend](backend/README.md) | `npm ci` | `npm run dev` | http://localhost:3000/health |
| [dashboard](dashboard/README.md) | `npm ci` | `npm run dev` | http://localhost:5173 |
| [mobile](mobile/README.md) | `npm ci` | `npm run web` | http://localhost:8081 |

For a phone, copy backend/.env.example to backend/.env and set HOST=0.0.0.0 on a trusted network. In mobile/.env set EXPO_PUBLIC_API_URL=http://YOUR_PC_WIFI_IPV4:3000 using the Wi-Fi address from ipconfig. Restart both processes. Open /health on the phone first and check for {"status":"ok"}, then launch the native client using the mobile instructions. Keep keys and build credentials out of Git.

## Verification

Run `npm run build` and `npm test` in backend, `npm run build` in dashboard, and `npm run typecheck` in mobile. See [database setup](backend/supabase/README.md) for the migration and live verification. The local test harness substitutes Supabase Auth functions with controlled fixtures. Live token, email and device delivery checks remain separate.

The next implementation step is connecting a clean Supabase project and verifying the schema with real employee and staff sessions.
