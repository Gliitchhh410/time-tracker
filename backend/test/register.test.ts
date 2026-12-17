import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RegisterService,
  type RegisterRepository,
  type EntryFilter,
} from '../src/services/register.js'
import { cairoBoundary, day, type Entry, type Profile } from '../src/hours.js'

const employee: Profile = {
  id: 'e',
  name: 'Employee',
  role: 'employee',
  weekly_target_hours: 8,
  avatar_path: null,
}
const manager: Profile = { ...employee, id: 'm', role: 'manager' }
function entry(date: string): Entry {
  const start = date + 'T07:00:00Z'
  return {
    id: date,
    user_id: 'e',
    shift_id: date,
    clock_in: start,
    clock_out: date + 'T15:00:00Z',
    status: 'approved',
    corrected_by: null,
    correction_note: null,
    breaks: [],
    shift: {
      id: date,
      user_id: 'e',
      location: 'Office',
      planned_start: start,
      planned_end: date + 'T15:00:00Z',
      cancelled_at: null,
    },
  }
}
const monday = entry('2026-11-30')
const tuesday = entry('2026-12-01')
const open = { ...entry('2026-12-10'), clock_out: null, status: 'pending' as const }
class Fixture implements RegisterRepository {
  reads: EntryFilter[] = []
  async employees() {
    return [employee]
  }
  async rules() {
    return []
  }
  async find() {
    return tuesday
  }
  async page(_: EntryFilter, start: number) {
    return { items: start === 0 ? [tuesday] : [], total: 1 }
  }
  async rows(filter: EntryFilter) {
    this.reads.push(filter)
    if (filter.open) return [open]
    if (filter.pending) return [tuesday]
    return [monday, tuesday].filter((e) => e.id >= filter.from! && e.id < filter.to!)
  }
}
test('filtered pages include prior hours when allocating overtime and retain an out-of-range open entry', async () => {
  const repo = new Fixture()
  const result = await new RegisterService(repo, employee).list({
    from: tuesday.id,
    to: '2026-12-02',
    limit: '1',
  })
  assert.equal(result.items[0]?.overtime_seconds, 8 * 3600)
  assert.ok('open_entry' in result)
  assert.equal(result.open_entry?.id, open.id)
  assert.ok(repo.reads.every((f) => f.user_id === employee.id))
})
test('empty staff pages do not read any overtime history', async () => {
  const repo = new Fixture()
  const result = await new RegisterService(repo, manager).list({ page: '2' })
  assert.equal(result.items.length, 0)
  assert.equal(repo.reads.length, 0)
})
test('monthly reports start context on Monday and keep live counts independent of the reporting period', async () => {
  const repo = new Fixture()
  const summary = await new RegisterService(repo, manager).summary('2026-12-01', 'month')
  assert.equal(summary.clocked_in_now, 1)
  assert.equal(summary.totals.overtime_seconds, 8 * 3600)
  assert.equal(summary.totals.net_seconds, 8 * 3600)
  assert.equal(repo.reads[0]?.from, '2026-11-30')
  assert.equal(repo.reads[0]?.to, '2027-01-04')
})
test('Cairo boundaries are the first millisecond of a local day, including summer time changes', () => {
  for (const date of ['2026-01-01', '2026-04-24', '2026-07-01', '2026-10-30']) {
    const start = cairoBoundary(date)
    assert.equal(day(start), date)
    assert.ok(day(new Date(Date.parse(start) - 1).toISOString()) < date)
  }
})
