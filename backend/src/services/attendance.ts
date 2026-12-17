import { fail } from '../errors.js'
import type { AttendanceRepository, AttendancePatch } from '../repositories/attendance.js'

export type Correction = { clock_in: string; clock_out: string; correction_note: string }

/** Attendance business rules, independent of Supabase and Fastify. */
export class AttendanceService {
  constructor(
    private readonly repository: AttendanceRepository,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async clockIn(userId: string): Promise<string> {
    const open = await this.repository.findOpen(userId)
    if (open) fail(409, 'Already clocked in.')
    const instant = this.now()
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(
      new Date(instant),
    )
    const shifts = await this.repository.shiftsForDay(userId, date)
    if (shifts.length !== 1) fail(409, 'A single scheduled shift is required for today.')
    return this.repository.createEntry(userId, shifts[0]!, instant)
  }

  async clockOut(userId: string): Promise<string> {
    const open = await this.repository.findOpen(userId)
    if (!open) fail(409, 'Clock in before continuing.')
    if (open.breaks.some((breakItem) => !breakItem.end_at))
      fail(409, 'End your break before clocking out.')
    return this.repository.clockOut(userId, open.id, this.now())
  }

  async startBreak(userId: string, entryId: string): Promise<string> {
    const open = await this.repository.findOpen(userId)
    if (!open) fail(409, 'Clock in before continuing.')
    if (entryId !== open.id) fail(403, 'Select your own open entry.')
    if (open.breaks.some((breakItem) => !breakItem.end_at)) fail(409, 'A break is already running.')
    await this.repository.createBreak(open.id, this.now())
    return open.id
  }

  async endBreak(userId: string, breakId: string): Promise<string> {
    const open = await this.repository.findOpen(userId)
    if (!open) fail(409, 'Clock in before continuing.')
    const pause = open.breaks.find((breakItem) => !breakItem.end_at)
    if (!pause || pause.id !== breakId) fail(409, 'No matching break is running.')
    await this.repository.endBreak(open.id, pause.id, this.now())
    return open.id
  }

  async approve(_managerId: string, entryId: string): Promise<string> {
    const entry = await this.repository.reviewRecord(entryId)
    if (!entry.clock_out) fail(409, 'Open entries cannot be reviewed.')
    const patch: AttendancePatch = { status: 'approved' }
    return this.repository.updateReview(entry.id, entry.clock_out, patch)
  }

  async correct(managerId: string, entryId: string, body: Correction): Promise<string> {
    const entry = await this.repository.reviewRecord(entryId)
    if (!entry.clock_out) fail(409, 'Open entries cannot be reviewed.')
    if (
      entry.breaks.some(
        (breakItem) =>
          !breakItem.end_at ||
          Date.parse(breakItem.start_at) < Date.parse(body.clock_in) ||
          Date.parse(breakItem.end_at) > Date.parse(body.clock_out),
      )
    )
      fail(400, 'Corrected times must include every break.')
    const patch: AttendancePatch = { ...body, status: 'corrected', corrected_by: managerId }
    return this.repository.updateReview(entry.id, entry.clock_out, patch)
  }
}
