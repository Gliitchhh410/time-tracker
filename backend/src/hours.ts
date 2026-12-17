import type { Profile, Shift, Break as Pause, Entry as ComputedEntry } from '../../shared/api.js'

export type { Profile, Shift, Pause }
export type Entry = Omit<
  ComputedEntry,
  'employee_name' | 'net_seconds' | 'overtime_seconds' | 'break_shortfall_seconds'
>
export type { ComputedEntry }
export type Rule = { min_work_minutes: number; required_break_minutes: number }
const format = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' })
export const day = (instant: string) => format.format(new Date(instant))
export const plus = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
export const monday = (date: string) => plus(date, -((new Date(date).getUTCDay() + 6) % 7))
export function span(date: string, period: 'day' | 'week' | 'month') {
  const from =
    period === 'week' ? monday(date) : period === 'month' ? date.slice(0, 7) + '-01' : date
  const to =
    period === 'month' ? plus(from, 32).slice(0, 7) + '-01' : plus(from, period === 'week' ? 7 : 1)
  return { from, to }
}
export function calculate(entries: Entry[], people: Profile[], rules: Rule[], now: string) {
  const weekly = new Map<string, number>()
  const targets = new Map(people.map((p) => [p.id, p.weekly_target_hours * 3600]))
  return [...entries]
    .sort((a, b) => Date.parse(a.clock_in) - Date.parse(b.clock_in))
    .map((e) => {
      const elapsed = Date.parse(e.clock_out ?? now) - Date.parse(e.clock_in)
      const paused = e.breaks.reduce(
        (sum, b) => sum + Date.parse(b.end_at ?? now) - Date.parse(b.start_at),
        0,
      )
      const net_seconds = Math.max(0, Math.floor((elapsed - paused) / 1000))
      const key = e.user_id + monday(day(e.clock_in))
      const previous = weekly.get(key) ?? 0
      const target = targets.get(e.user_id) ?? 40 * 3600
      const overtime_seconds = e.clock_out
        ? Math.max(0, previous + net_seconds - target) - Math.max(0, previous - target)
        : 0
      if (e.clock_out) weekly.set(key, previous + net_seconds)
      const required = rules.reduce(
        (n, r) =>
          net_seconds >= r.min_work_minutes * 60 ? Math.max(n, r.required_break_minutes * 60) : n,
        0,
      )
      return {
        ...e,
        net_seconds,
        overtime_seconds,
        break_shortfall_seconds: Math.max(0, required - Math.floor(paused / 1000)),
      }
    })
}
type Computed = ReturnType<typeof calculate>
type Totals = { net_seconds: number; overtime_seconds: number; late_arrivals: number }
const zero = (): Totals => ({ net_seconds: 0, overtime_seconds: 0, late_arrivals: 0 })
export function report(
  entries: Computed,
  people: Profile[],
  date: string,
  period: 'day' | 'week' | 'month',
  now: string,
) {
  const { from, to } = span(date, period)
  const totals = zero()
  const byDay = new Map<
    string,
    Totals & { user_id: string; name: string; date: string; weekly_target_hours: number }
  >()
  const seen = new Set<string>()
  let late_today = 0,
    clocked_in_now = 0
  for (const p of people) {
    for (let d = from; d < to; d = plus(d, 1)) {
      byDay.set(p.id + d, {
        user_id: p.id,
        name: p.name,
        date: d,
        weekly_target_hours: p.weekly_target_hours,
        ...zero(),
      })
    }
  }
  for (const e of entries) {
    const d = day(e.clock_in)
    const late = !seen.has(e.shift_id) && Date.parse(e.clock_in) > Date.parse(e.shift.planned_start)
    seen.add(e.shift_id)
    if (late && d === day(now)) late_today++
    if (!e.clock_out) clocked_in_now++
    const row = byDay.get(e.user_id + d)
    if (!row) continue
    for (const target of [totals, row]) {
      if (late) target.late_arrivals++
      if (e.clock_out) {
        target.net_seconds += e.net_seconds
        target.overtime_seconds += e.overtime_seconds
      }
    }
  }
  return { period, from, to, totals, late_today, clocked_in_now, rows: [...byDay.values()] }
}
export function csv(summary: ReturnType<typeof report>) {
  const escape = (s: string) =>
    '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  return [
    'Employee,Date,Net seconds,Overtime seconds,Late arrivals',
    ...summary.rows.map((r) =>
      [escape(r.name), r.date, r.net_seconds, r.overtime_seconds, r.late_arrivals].join(','),
    ),
  ].join('\r\n')
}

// Find the first UTC instant whose Cairo calendar date is the requested date.
export function cairoBoundary(date: string) {
  let low = Date.parse(date + 'T00:00:00Z') - 86400000
  let high = low + 3 * 86400000
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (day(new Date(mid).toISOString()) < date) low = mid
    else high = mid
  }
  return new Date(high).toISOString()
}
