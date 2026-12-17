# Time Tracker API

Run `npm ci` and `npm run dev` here. The default bind address is 127.0.0.1:3000. Copy .env.example to .env to override HOST, PORT and the comma-separated WEB_ORIGINS allowlist. Match exact browser origins including port with no trailing slash. The health endpoint runs without Supabase credentials. With no SUPABASE_URL, the server runs in health-only mode. Use a dedicated assessment project.

| Command | Result |
|---|---|
| npm run build | Compile strict TypeScript to dist |
| npm start | Run compiled server |
| npm test | Fastify injection tests, contract checks and an isolated PostgreSQL migration test |
| npm run contracts | Regenerate docs/openapi.json from src/contracts.ts |

## Interface decisions

GET /health returns HTTP 200 with {"status":"ok"}. This is process liveness only. The [18 business routes](docs/openapi.json) are registered in the configured server. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY in the ignored .env file. Run `npm run seed` once on a migrated assessment database. Additional routes cover employee selection, avatar upload and changing the signed-in userâ€™s password. Access level is recorded in x-access. Staff means admin or manager. Protected requests use Authorization with a Bearer access token. Use app_metadata.app_role as the trusted application role. Never accept user-editable metadata for authorization.

Send JSON, including {} for actions without inputs. Success responses are direct objects or arrays. Errors have statusCode, error and message. IDs are UUIDs. Datetimes include a UTC offset, dates use YYYY-MM-DD in Africa/Cairo, and ranges include from and exclude to. The week parameter selects the week containing that date, starting Monday. Report date selects its containing period. Durations use seconds and token expires_at uses Unix seconds. Download expiry is an ISO timestamp. Pagination starts at page 1, with a default limit of 25 and maximum 100.

Clock mutations return server_time and the current entry with its linked shift and breaks. The open entry on GET /time-entries/my is independent of history range and page. Report export returns a short-lived download URL for the private CSV. Query schemas validate input shape. Handlers must also check authorization, ownership, persisted intervals on partial updates, and state transitions. Zod refinements such as date ordering require runtime checks beyond the generated JSON schema.

See [Supabase setup](supabase/README.md). The embedded test creates a disposable database on each run and requires no Docker service or project secrets.

See the [architecture and regression guide](../docs/verification.md). Type checking requires [the shared API declarations](../shared/api.d.ts) in the parent workspace.

Manager requests to `GET /time-entries` support employee name search, status, date range and pagination. Use `overview=true` separately to page through the union of today’s entries, open entries and the three most recent closed entries awaiting review. The response includes the full pending_count. The root redirects email callbacks to EMPLOYEE_WEB_URL.

## Live updates and reminders

After a successful attendance write the server broadcasts a refresh event through a private Supabase Realtime channel. Authenticated managers and admins listen via `GET /attendance/events` using the same bearer header as regular reads. Each stream closes on expiry or after five minutes and reconnects. It carries no individual employee data. The dashboard refetches through its authorized API routes. When the channel is unavailable local clients receive updates directly and periodic refresh remains available.

The employee routes `POST /push/devices` and `POST /push/devices/unregister` manage reminder preferences. See [Android setup](../docs/android.md). Leave the dispatcher disabled unless the optional migration has been applied.
