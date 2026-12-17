import type {
  Profile,
  Shift,
  Entry,
  Summary,
  StaffPage,
  EmployeePage,
  LoginResponse,
} from '../../shared/api.js'
import { z } from 'zod'

const id = z.uuid()
const date = z.iso.date()
const instant = z.iso.datetime({ offset: true })
const text = z.string().trim().min(1).max(200)
const name = text.max(120)
const empty = z.strictObject({})
const email = z.email()
const status = z.enum(['pending', 'approved', 'corrected'])
const period = z.enum(['day', 'week', 'month'])
const seconds = z.int().nonnegative()
const profile = z.strictObject({
  id,
  name,
  role: z.enum(['employee', 'manager', 'admin']),
  weekly_target_hours: z.number().nonnegative(),
  avatar_path: z.string().nullable(),
}) satisfies z.ZodType<Profile>
const schedule = z.strictObject({
  user_id: id,
  planned_start: instant,
  planned_end: instant,
  location: text,
})
function orderedShift(value: { planned_start?: string; planned_end?: string }) {
  return (
    !value.planned_start ||
    !value.planned_end ||
    Date.parse(value.planned_start) < Date.parse(value.planned_end)
  )
}
const shift = schedule.extend({ id, cancelled_at: instant.nullable() }) satisfies z.ZodType<Shift>
const pause = z.strictObject({
  id,
  time_entry_id: id,
  start_at: instant,
  end_at: instant.nullable(),
})
const entry = z.strictObject({
  id,
  user_id: id,
  shift_id: id,
  shift,
  clock_in: instant,
  clock_out: instant.nullable(),
  status,
  corrected_by: id.nullable(),
  correction_note: text.nullable(),
  breaks: z.array(pause),
  net_seconds: seconds,
  overtime_seconds: seconds,
  break_shortfall_seconds: seconds,
}) satisfies z.ZodType<Entry>
const clock = z.strictObject({ server_time: instant, entry })
const pagination = {
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]\d?|100)$/)
    .optional(),
}
const dates = { from: date, to: date }
function orderedDates(value: { from?: string; to?: string }) {
  return !value.from || !value.to || value.from < value.to
}
const page = z.strictObject({ total: seconds, page: z.int().positive(), server_time: instant })
const filter = z.strictObject({ period, date, user_id: id.optional() })
const totals = z.strictObject({
  net_seconds: seconds,
  overtime_seconds: seconds,
  late_arrivals: seconds,
})
const summary = z.strictObject({
  period,
  ...dates,
  totals,
  clocked_in_now: seconds,
  late_today: seconds,
  rows: z.array(totals.extend({ user_id: id, name: text, date, weekly_target_hours: z.number() })),
}) satisfies z.ZodType<Summary>
const message = z.strictObject({ message: text })
const byId = z.strictObject({ id })
export const apiError = z.strictObject({ statusCode: z.int(), error: text, message: z.string() })

export const correctionSchema = z
  .strictObject({ clock_in: instant, clock_out: instant, correction_note: text })
  .refine((value) => Date.parse(value.clock_in) < Date.parse(value.clock_out))

// These are interface definitions. They do not register handlers or grant access.
type Route = {
  method: 'GET' | 'POST' | 'PATCH'
  path: string
  access: 'public' | 'signed-in' | 'employee' | 'staff'
  body?: z.ZodType<Record<string, unknown>>
  query?: z.ZodObject
  params?: z.ZodObject
  response: z.ZodType
}
export const routes: Route[] = [
  {
    method: 'POST',
    path: '/auth/register',
    access: 'public',
    body: z.strictObject({ name, email, password: z.string().min(8).max(128) }),
    response: message,
  },
  {
    method: 'POST',
    path: '/auth/login',
    access: 'public',
    body: z.strictObject({ email, password: z.string().min(1).max(128) }),
    response: z.strictObject({
      access_token: z.string().min(1),
      expires_at: z.int(),
      profile,
    }) satisfies z.ZodType<LoginResponse>,
  },
  {
    method: 'POST',
    path: '/auth/forgot-password',
    access: 'public',
    body: z.strictObject({ email }),
    response: message,
  },
  { method: 'GET', path: '/auth/me', access: 'signed-in', response: profile },
  {
    method: 'GET',
    path: '/shifts/my',
    access: 'employee',
    query: z.strictObject(dates).refine(orderedDates),
    response: z.array(shift),
  },
  {
    method: 'GET',
    path: '/shifts',
    access: 'staff',
    query: z.strictObject({ week: date, user_id: id.optional() }),
    response: z.array(shift),
  },
  {
    method: 'POST',
    path: '/shifts',
    access: 'staff',
    body: schedule.refine(orderedShift),
    response: shift,
  },
  {
    method: 'PATCH',
    path: '/shifts/:id',
    access: 'staff',
    params: byId,
    body: z.union([
      schedule
        .partial()
        .refine(orderedShift)
        .refine((value) => Object.keys(value).length > 0),
      z.strictObject({ cancel: z.literal(true) }),
    ]),
    response: shift,
  },
  {
    method: 'POST',
    path: '/time-entries/clock-in',
    access: 'employee',
    body: empty,
    response: clock,
  },
  {
    method: 'POST',
    path: '/time-entries/clock-out',
    access: 'employee',
    body: empty,
    response: clock,
  },
  {
    method: 'POST',
    path: '/time-entries/:id/breaks',
    access: 'employee',
    params: byId,
    body: empty,
    response: clock,
  },
  {
    method: 'PATCH',
    path: '/breaks/:id/end',
    access: 'employee',
    params: byId,
    body: empty,
    response: clock,
  },
  {
    method: 'GET',
    path: '/time-entries/my',
    access: 'employee',
    query: z
      .strictObject({ ...dates, ...pagination })
      .partial()
      .refine(orderedDates),
    response: page.extend({
      items: z.array(entry),
      open_entry: entry.nullable(),
      break_rules: z.array(
        z.strictObject({ min_work_minutes: seconds, required_break_minutes: seconds }),
      ),
    }) satisfies z.ZodType<EmployeePage>,
  },
  {
    method: 'GET',
    path: '/time-entries',
    access: 'staff',
    query: z
      .strictObject({
        ...dates,
        user_id: id,
        status,
        search: text,
        overview: z.literal('true'),
        ...pagination,
      })
      .partial()
      .refine(orderedDates),
    response: page.extend({
      items: z.array(entry.extend({ employee_name: text })),
      pending_count: seconds.optional(),
    }) satisfies z.ZodType<StaffPage>,
  },
  {
    method: 'PATCH',
    path: '/time-entries/:id',
    access: 'staff',
    params: byId,
    body: correctionSchema,
    response: entry,
  },
  {
    method: 'PATCH',
    path: '/time-entries/:id/approve',
    access: 'staff',
    params: byId,
    body: empty,
    response: entry,
  },
  { method: 'GET', path: '/reports/summary', access: 'staff', query: filter, response: summary },
  {
    method: 'GET',
    path: '/reports/export',
    access: 'staff',
    query: filter,
    response: z.strictObject({ download_url: z.url(), expires_at: instant }),
  },
]

export const avatarSchema = z.strictObject({
  image: z.base64().max(2800000),
  mime_type: z.enum(['image/jpeg', 'image/png']),
})
export const resetSchema = z.strictObject({ password: z.string().min(8).max(128) })

const expoToken = z
  .string()
  .max(256)
  .regex(/^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]+\]$/)
export const unregisterDeviceSchema = z.strictObject({ expo_push_token: expoToken })
export const pushDeviceSchema = unregisterDeviceSchema.extend({
  platform: z.enum(['ios', 'android']),
  shift_enabled: z.boolean(),
  break_enabled: z.boolean(),
})
export const pokeSchema = z.strictObject({ employee_id: id })
export const auxiliaryRoutes: Route[] = [
  {
    method: 'POST',
    path: '/push/poke',
    access: 'staff',
    body: pokeSchema,
    response: z.strictObject({ sent: z.literal(true) }),
  },
  {
    method: 'POST',
    path: '/push/devices',
    access: 'employee',
    body: pushDeviceSchema,
    response: z.strictObject({ registered: z.literal(true) }),
  },
  {
    method: 'POST',
    path: '/push/devices/unregister',
    access: 'employee',
    body: unregisterDeviceSchema,
    response: z.strictObject({ registered: z.literal(false) }),
  },

  { method: 'GET', path: '/employees', access: 'staff', response: z.array(profile) },
  {
    method: 'POST',
    path: '/auth/avatar',
    access: 'signed-in',
    body: avatarSchema,
    response: profile,
  },
  {
    method: 'POST',
    path: '/auth/reset-password',
    access: 'signed-in',
    body: resetSchema,
    response: message,
  },
  {
    method: 'GET',
    path: '/health',
    access: 'public',
    response: z.strictObject({ status: z.literal('ok') }),
  },
]
export { shift as shiftSchema, profile as profileSchema }
export const persistedEntrySchema = entry.omit({
  net_seconds: true,
  overtime_seconds: true,
  break_shortfall_seconds: true,
})
