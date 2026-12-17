import type { SupabaseClient } from '@supabase/supabase-js'
import { cairoBoundary, day, plus } from '../hours.js'
import { data } from '../supabase.js'

export type OpenAttendance = {
  id: string
  breaks: Array<{ id: string; end_at: string | null }>
}
export type ReviewRecord = {
  id: string
  clock_out: string | null
  breaks: Array<{ start_at: string; end_at: string | null }>
}
export type AttendancePatch =
  | { status: 'approved' }
  | {
      clock_in: string
      clock_out: string
      correction_note: string
      status: 'corrected'
      corrected_by: string
    }

export interface AttendanceRepository {
  findOpen(userId: string): Promise<OpenAttendance | null>
  shiftsForDay(userId: string, date: string): Promise<string[]>
  createEntry(userId: string, shiftId: string, at: string): Promise<string>
  createBreak(entryId: string, at: string): Promise<string>
  endBreak(entryId: string, breakId: string, at: string): Promise<string>
  clockOut(userId: string, entryId: string, at: string): Promise<string>
  reviewRecord(entryId: string): Promise<ReviewRecord>
  updateReview(entryId: string, expectedClockOut: string, patch: AttendancePatch): Promise<string>
}

/** Supabase persistence adapter. Guard conditions stay on UPDATE statements for race safety. */
export class SupabaseAttendanceRepository implements AttendanceRepository {
  constructor(
    private readonly db: SupabaseClient,
    private readonly admin: SupabaseClient,
  ) {}

  async findOpen(userId: string): Promise<OpenAttendance | null> {
    const result = await this.db
      .from('time_entries')
      .select('id,breaks(id,end_at)')
      .eq('user_id', userId)
      .is('clock_out', null)
      .limit(1)
    return data(result)[0] ?? null
  }

  async shiftsForDay(userId: string, date: string): Promise<string[]> {
    const result = data(
      await this.db
        .from('shifts')
        .select('id,planned_start')
        .eq('user_id', userId)
        .is('cancelled_at', null)
        .gte('planned_start', cairoBoundary(date))
        .lt('planned_start', cairoBoundary(plus(date, 1))),
    )
    return result.filter((row) => day(row.planned_start) === date).map((row) => row.id)
  }

  async createEntry(userId: string, shiftId: string, at: string): Promise<string> {
    return data(
      await this.admin
        .from('time_entries')
        .insert({ user_id: userId, shift_id: shiftId, clock_in: at })
        .select('id')
        .single<{ id: string }>(),
    ).id
  }

  async createBreak(entryId: string, at: string): Promise<string> {
    return data(
      await this.admin
        .from('breaks')
        .insert({ time_entry_id: entryId, start_at: at })
        .select('id')
        .single<{ id: string }>(),
    ).id
  }

  async endBreak(entryId: string, breakId: string, at: string): Promise<string> {
    return data(
      await this.admin
        .from('breaks')
        .update({ end_at: at })
        .eq('id', breakId)
        .eq('time_entry_id', entryId)
        .is('end_at', null)
        .select('id')
        .single<{ id: string }>(),
    ).id
  }

  async clockOut(userId: string, entryId: string, at: string): Promise<string> {
    return data(
      await this.admin
        .from('time_entries')
        .update({ clock_out: at })
        .eq('user_id', userId)
        .eq('id', entryId)
        .is('clock_out', null)
        .select('id')
        .single<{ id: string }>(),
    ).id
  }

  async reviewRecord(entryId: string): Promise<ReviewRecord> {
    return data(
      await this.db
        .from('time_entries')
        .select('id,clock_out,breaks(start_at,end_at)')
        .eq('id', entryId)
        .single(),
    )
  }

  async updateReview(
    entryId: string,
    expectedClockOut: string,
    patch: AttendancePatch,
  ): Promise<string> {
    return data(
      await this.admin
        .from('time_entries')
        .update(patch)
        .eq('id', entryId)
        .eq('clock_out', expectedClockOut)
        .select('id')
        .single<{ id: string }>(),
    ).id
  }
}
