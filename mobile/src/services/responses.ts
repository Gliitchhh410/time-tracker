import type { EmployeePage, Entry, LoginResponse, Profile, Shift } from '../../../shared/api'

const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object'
const instant = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v))
export function isProfile(v: unknown): v is Profile {
  return (
    object(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    (v.role === 'employee' || v.role === 'manager' || v.role === 'admin') &&
    typeof v.weekly_target_hours === 'number' &&
    (v.avatar_path === null || typeof v.avatar_path === 'string')
  )
}
export function isLogin(v: unknown): v is LoginResponse {
  return (
    object(v) &&
    typeof v.access_token === 'string' &&
    typeof v.expires_at === 'number' &&
    isProfile(v.profile)
  )
}
function isShift(v: unknown): v is Shift {
  return (
    object(v) &&
    typeof v.id === 'string' &&
    typeof v.user_id === 'string' &&
    typeof v.location === 'string' &&
    instant(v.planned_start) &&
    instant(v.planned_end) &&
    (v.cancelled_at === null || instant(v.cancelled_at))
  )
}
export function isShifts(v: unknown): v is Shift[] {
  return Array.isArray(v) && v.every(isShift)
}
function isEntry(v: unknown): v is Entry {
  return (
    object(v) &&
    typeof v.id === 'string' &&
    typeof v.user_id === 'string' &&
    typeof v.shift_id === 'string' &&
    isShift(v.shift) &&
    instant(v.clock_in) &&
    (v.clock_out === null || instant(v.clock_out)) &&
    (v.status === 'pending' || v.status === 'approved' || v.status === 'corrected') &&
    typeof v.net_seconds === 'number' &&
    typeof v.overtime_seconds === 'number' &&
    typeof v.break_shortfall_seconds === 'number' &&
    (v.corrected_by === null || typeof v.corrected_by === 'string') &&
    (v.correction_note === null || typeof v.correction_note === 'string') &&
    Array.isArray(v.breaks) &&
    v.breaks.every(
      (b) =>
        object(b) &&
        typeof b.id === 'string' &&
        typeof b.time_entry_id === 'string' &&
        instant(b.start_at) &&
        (b.end_at === null || instant(b.end_at)),
    )
  )
}
export function isPage(v: unknown): v is EmployeePage {
  return (
    object(v) &&
    instant(v.server_time) &&
    Array.isArray(v.items) &&
    v.items.every(isEntry) &&
    (v.open_entry === null || isEntry(v.open_entry)) &&
    Array.isArray(v.break_rules) &&
    v.break_rules.every(
      (r) =>
        object(r) &&
        typeof r.min_work_minutes === 'number' &&
        typeof r.required_break_minutes === 'number',
    )
  )
}
export function isClock(v: unknown): v is { entry: Entry; server_time: string } {
  return object(v) && isEntry(v.entry) && instant(v.server_time)
}
export function isMessage(v: unknown): v is { message: string } {
  return object(v) && typeof v.message === 'string'
}
export function isObjectResponse(v: unknown): v is Record<string, unknown> {
  return object(v)
}
