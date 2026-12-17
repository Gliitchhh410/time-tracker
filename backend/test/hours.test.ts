import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, day, report, csv, span, type Entry, type Profile } from '../src/hours.js'
const people: Profile[] = [
  {
    id: '1',
    name: '=Employee, "test"',
    role: 'employee',
    weekly_target_hours: 40,
    avatar_path: null,
  },
]
function entry(date: string): Entry {
  const start = date + 'T09:00:00+02:00'
  return {
    id: date,
    user_id: '1',
    clock_in: start,
    clock_out: date + 'T18:00:00+02:00',
    shift_id: date,
    status: 'approved',
    corrected_by: null,
    correction_note: null,
    shift: {
      id: date,
      user_id: '1',
      location: 'Cairo',
      cancelled_at: null,
      planned_start: date + 'T08:55:00+02:00',
      planned_end: date + 'T17:00:00+02:00',
    },
    breaks: [
      {
        id: date,
        time_entry_id: date,
        start_at: date + 'T12:00:00+02:00',
        end_at: date + 'T12:30:00+02:00',
      },
    ],
  }
}
const rules = [{ min_work_minutes: 360, required_break_minutes: 30 }]
test('whole weeks allocate overtime before slicing a report at a month boundary', () => {
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
  const now = '2026-12-04T20:00:00Z'
  const entries = calculate(days.map(entry), people, rules, now)
  const weekly = report(entries, people, '2026-12-01', 'week', now)
  assert.deepEqual(weekly.totals, {
    net_seconds: 42.5 * 3600,
    overtime_seconds: 9000,
    late_arrivals: 5,
  })
  assert.equal(report(entries, people, '2026-12-01', 'month', now).totals.overtime_seconds, 9000)
  assert.equal(report(entries, people, '2026-12-04', 'day', now).totals.overtime_seconds, 9000)
  assert.equal(weekly.late_today, 1)
  assert.ok(csv(weekly).includes(`"'=Employee, ""test"""`))
  assert.equal(span('2026-12-31', 'month').to, '2027-01-01')
  assert.equal(day('2026-07-01T21:10:00Z'), '2026-07-02')
})
test('worked time freezes on break, shortfall decreases and open hours stay out of totals', () => {
  const e = entry('2026-12-16')
  e.clock_out = null
  e.breaks[0]!.start_at = '2026-12-16T15:00:00+02:00'
  e.breaks[0]!.end_at = null
  for (const minutes of [0, 20, 30]) {
    const now = '2026-12-16T15:' + String(minutes).padStart(2, '0') + ':00+02:00'
    const entries = calculate([e], people, rules, now)
    assert.equal(entries[0]!.net_seconds, 21600)
    assert.equal(entries[0]!.break_shortfall_seconds, (30 - minutes) * 60)
    assert.equal(report(entries, people, '2026-12-16', 'day', now).totals.net_seconds, 0)
  }
})
