# Opt-in Expo push reminders

Managers and admins can select an employee avatar and choose **Poke employee**. The dashboard sends `POST /push/poke` with `{ "employee_id": "<uuid>" }`. The API checks employee visibility through the caller's Supabase session. A poke goes to that employee's signed-in web tabs over authenticated `GET /push/events` and to their registered phones with at least one reminder enabled. The native sender calls Expo immediately without waiting for the scheduled worker.

Success means the server wrote to an open stream or Expo accepted a push. It does not indicate that the employee read it. No available destination returns 409. The 60-second cooldown and web connections belong to one API process. A multi-instance deployment needs shared rate limiting and event distribution.

Apply `supabase/migrations/202612170001_push_reminders.sql` after the Phase 1 schema. The migration creates private token preferences and an idempotent outbox. Its enqueue, claim, and acknowledgement functions are executable only by the Supabase service role.

Run `npm run push:worker` in a separate backend terminal, or set `PUSH_ENABLED=true` on one API process to run the worker there. Choose one mode. The dispatcher polls once per minute and posts to Expo. No reminders are sent until an employee opts in with a device token and at least one preference enabled.

The authenticated mobile contract is:

- `POST /push/devices` with `{ "expo_push_token": "...", "platform": "ios" | "android", "shift_enabled": true | false, "break_enabled": true | false }`.
- `POST /push/devices/unregister` with `{ "expo_push_token": "..." }` when both preferences are off, permission is revoked, or the user signs out.

Shift reminders are queued 15 minutes before active shifts. Break reminders are queued after an open entry reaches a break-rule work threshold and has not yet accrued the required pause time. Unique device/event keys and atomic database claims prevent overlapping dispatcher runs from sending the same reminder twice. If a process dies after Expo accepts a message but before the acknowledgement is stored, a retry may duplicate that push; Expo does not provide an exactly-once guarantee.

The push tests use fake queues and transports. They do not contact Expo or a live Supabase project. Keep `PUSH_ENABLED=false` until the migration is applied and mobile opt-in is available.
