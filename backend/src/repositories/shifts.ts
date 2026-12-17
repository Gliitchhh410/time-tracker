import { cairoBoundary, day, plus } from '../hours.js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Shift } from '../hours.js'
import { data } from '../supabase.js'
import type { ShiftRepository } from '../services/shifts.js'

export const shiftFields = 'id,user_id,planned_start,planned_end,location,cancelled_at'

/** Supabase adapter for scheduling use cases; the domain service has no client dependency. */
export class SupabaseShiftRepository implements ShiftRepository {
  constructor(
    private readonly db: SupabaseClient,
    private readonly admin: SupabaseClient,
  ) {}

  async get(id: string): Promise<Shift> {
    return data(await this.db.from('shifts').select(shiftFields).eq('id', id).single())
  }

  async hasRecordedEntries(id: string): Promise<boolean> {
    return (
      data(await this.db.from('time_entries').select('id').eq('shift_id', id).limit(1)).length > 0
    )
  }

  async cancel(id: string): Promise<Shift> {
    return data(
      await this.admin
        .from('shifts')
        .update({ cancelled_at: new Date().toISOString() })
        .eq('id', id)
        .is('cancelled_at', null)
        .select(shiftFields)
        .single(),
    )
  }

  async employeeRole(id: string): Promise<string> {
    return data(
      await this.db.from('profiles').select('role').eq('id', id).single<{ role: string }>(),
    ).role
  }

  async activeForEmployee(id: string, start: string, end: string) {
    const date = day(start)
    const nextDay = cairoBoundary(plus(date, 1))
    const upper = Date.parse(end) > Date.parse(nextDay) ? end : nextDay
    return data(
      await this.db
        .from('shifts')
        .select('id,planned_start,planned_end')
        .gt('planned_end', cairoBoundary(date))
        .lt('planned_start', upper)
        .eq('user_id', id)
        .is('cancelled_at', null),
    )
  }

  async save(id: string | undefined, body: Partial<Shift>): Promise<Shift> {
    const shifts = this.admin.from('shifts')
    return data(
      await (id ? shifts.update(body).eq('id', id).is('cancelled_at', null) : shifts.insert(body))
        .select(shiftFields)
        .single(),
    )
  }
}
