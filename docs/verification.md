# Architecture and regression guide

## Follow a change

| Concern | Start here | Responsibility |
|---|---|---|
| Shared data | [API types](../shared/api.d.ts) and [contracts](../backend/src/contracts.ts) | Client and server TypeScript declarations, with runtime request validation in Fastify. |
| HTTP | [Dispatch](../backend/src/http/dispatch.ts) | Map requests to application operations. Keep role checks on the server. |
| Business rules | [Services](../backend/src/services) and [hours](../backend/src/hours.ts) | AttendanceService, ShiftService and RegisterService receive repository interfaces. Hours and overtime use Cairo calendar dates and Monday week boundaries. |
| Persistence | [Repositories](../backend/src/repositories) | Isolate Supabase queries. Tests can supply in-memory implementations. The keyed lock protects related writes inside one server process. Multiple replicas would need database coordination. |
| Manager | [App](../dashboard/src/App.tsx), [hooks](../dashboard/src/hooks), [components](../dashboard/src/components) | Compose screens, coordinate data refresh and render forms separately. Load the workbook writer on demand. |
| Employee | [Features](../mobile/src/features), [hooks](../mobile/src/hooks), [services](../mobile/src/services) | Keep views separate from session, polling and device operations. Demo state stays local. |

For a shift edit, follow the manager form through the dashboard service to the Fastify handler, shift service and repository. The employee app reads its own schedule on refresh. Check the [API sync test](../backend/test/shift-sync.test.ts) for authorization and persistence behavior, then the [browser journeys](../dashboard/tests/journeys.spec.ts) for the visible update. The browser simulates the schedule response changing while the page stays open.

## Reproduce a comparison

Install each project and start the local servers as described in the [root README](../README.md). Use the default localhost ports 3000, 5173 and 8081 and no remote client API overrides. Playwright intercepts the local API with fixtures. Use a disposable local environment. Never record real passwords or email tokens.

Run `npm run lint`, `npm run typecheck` and `npm run format:check` in each project. Also run `npm test` and `npm run build` in backend. In dashboard run `npm run test:types`, `npm run build` and once per browser installation `npx playwright install chromium`.

From the workspace root in PowerShell, capture a baseline before editing.

```powershell
npm.cmd --prefix mobile run export:web
Set-Location dashboard
$env:EXPO_CAPTURE_DIR = '../mobile/dist'
$env:CAPTURE = 'baseline_v1'
npm.cmd test
```

Use a fresh capture name for every run. Playwright clears the selected output directory. After editing, from dashboard run the following.

```powershell
npm.cmd --prefix ../mobile run export:web
$env:CAPTURE = 'candidate_v1'
npm.cmd test
npm.cmd run compare -- baseline_v1 candidate_v1
```

Open `.private/review/comparison.html` from the repository root. Keep the capture directories beside it. The comparison fails on missing baseline frames in the candidate, changed dimensions or changed pixels above the pixelmatch tolerance. Inspect the videos separately for motion. Keep the same browser version, viewport, fonts and timezone. The employee tests run at 390 by 844 in Chromium. The fixture advances the controlled date during transitions so native-style fades can settle. Recordings illustrate interaction order and are unsuitable for measuring frame rate.

## Release checks

- With disposable live accounts, edit a shift as a manager and confirm the employee sees the change. Check the time entry before and after approval, then check report totals and the downloaded file.
- On a native build, test cold and warm email links, notification permissions, reminder delivery while backgrounded, photo selection and session recovery after relaunch. Verify email delivery with a real test inbox.
- If a difference is intentional, review the affected screenshots and update the baseline only after checking behavior. Keep recovery copies outside the source tree or inside the ignored .private directory.
