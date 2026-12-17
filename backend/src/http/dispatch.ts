import type { SupabaseClient } from '@supabase/supabase-js'
import type { Session } from '../supabase.js'
import { correctionSchema } from '../contracts.js'
import { fail } from '../errors.js'
import { span, type Shift } from '../hours.js'
import { KeyedLock } from '../keyed-lock.js'
import { SupabaseRegisterRepository, exportReport } from '../repositories/register.js'
import { SupabaseShiftRepository } from '../repositories/shifts.js'
import { SupabaseAttendanceRepository } from '../repositories/attendance.js'
import { AttendanceService } from '../services/attendance.js'
import { RegisterService, type PageFilter } from '../services/register.js'
import { ShiftService } from '../services/shifts.js'

interface Query extends PageFilter {
  week?: string
  date?: string
  period?: 'day' | 'week' | 'month'
}
const locks = new KeyedLock()

// Take the shift lock first so that an earlier reassignment cannot leave a stale owner.
// Order employee locks consistently when two shifts move in opposite directions.
function schedule(
  repository: SupabaseShiftRepository,
  id: string | undefined,
  body: Partial<Shift> & { cancel?: boolean },
) {
  const service = new ShiftService(repository)
  const save = () => service.save(id, body)
  if (!id) {
    if (!body.user_id) fail(400, 'Choose an employee.')
    return locks.run('employee:' + body.user_id, save)
  }
  return locks.run('shift:' + id, async () => {
    const previous = (await repository.get(id)).user_id
    const next = body.user_id ?? previous
    const [first, second] = [previous, next].sort()
    return locks.run('employee:' + first, () =>
      first === second ? save() : locks.run('employee:' + second, save),
    )
  })
}

// Only validated requests reach this adapter. Each request retains its own RLS client.
export async function dispatch(
  method: string,
  path: string,
  query: Query,
  id: string | undefined,
  body: Record<string, unknown>,
  { db, profile }: Session,
  admin: SupabaseClient,
) {
  const repository = new SupabaseRegisterRepository(db)
  const register = new RegisterService(repository, profile)
  const owner = profile.id
  switch (path) {
    case '/shifts/my':
      return repository.shifts(query.from!, query.to!, owner)
    case '/shifts':
      if (method === 'GET') {
        const { from, to } = span(query.week!, 'week')
        return repository.shifts(from, to, query.user_id)
      }
      return schedule(new SupabaseShiftRepository(db, admin), undefined, body)
    case '/shifts/:id':
      return schedule(new SupabaseShiftRepository(db, admin), id, body)
    case '/reports/summary':
    case '/reports/export': {
      const summary = await register.summary(query.date!, query.period!, query.user_id)
      return path === '/reports/export' ? exportReport(admin, owner, summary) : summary
    }
    case '/time-entries':
    case '/time-entries/my':
      return register.list(query)
  }
  const attendance = new AttendanceService(new SupabaseAttendanceRepository(db, admin))
  const key = profile.role === 'employee' ? 'employee:' + owner : 'entry:' + id
  return locks.run(key, async () => {
    let changed: string
    switch (path) {
      case '/time-entries/clock-in':
        changed = await attendance.clockIn(owner)
        break
      case '/time-entries/clock-out':
        changed = await attendance.clockOut(owner)
        break
      case '/time-entries/:id/breaks':
        changed = await attendance.startBreak(owner, id!)
        break
      case '/breaks/:id/end':
        changed = await attendance.endBreak(owner, id!)
        break
      case '/time-entries/:id/approve':
        changed = await attendance.approve(owner, id!)
        break
      case '/time-entries/:id':
        changed = await attendance.correct(owner, id!, correctionSchema.parse(body))
        break
      default:
        fail(404, 'Unknown operation.')
    }
    return register.changed(changed)
  })
}
