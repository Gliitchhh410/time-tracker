import assert from 'node:assert/strict'
import test from 'node:test'
import { AttendanceService } from '../src/services/attendance.js'
import { Failure } from '../src/errors.js'
import type {
  AttendanceRepository,
  AttendancePatch,
  OpenAttendance,
  ReviewRecord,
} from '../src/repositories/attendance.js'

class MemoryAttendanceRepository implements AttendanceRepository {
  open: OpenAttendance | null = null
  shifts: string[] = ['shift-1']
  review: ReviewRecord = { id: 'entry-1', clock_out: '2026-12-16T18:00:00Z', breaks: [] }
  calls: unknown[][] = []
  async findOpen(userId: string) {
    this.calls.push(['findOpen', userId])
    return this.open
  }
  async shiftsForDay(userId: string, date: string) {
    this.calls.push(['shiftsForDay', userId, date])
    return this.shifts
  }
  async createEntry(userId: string, shiftId: string, at: string) {
    this.calls.push(['createEntry', userId, shiftId, at])
    return 'entry-new'
  }
  async createBreak(entryId: string, at: string) {
    this.calls.push(['createBreak', entryId, at])
    return 'break-new'
  }
  async endBreak(entryId: string, breakId: string, at: string) {
    this.calls.push(['endBreak', entryId, breakId, at])
    return breakId
  }
  async clockOut(userId: string, entryId: string, at: string) {
    this.calls.push(['clockOut', userId, entryId, at])
    return entryId
  }
  async reviewRecord(entryId: string) {
    this.calls.push(['reviewRecord', entryId])
    return this.review
  }
  async updateReview(entryId: string, expectedClockOut: string, patch: AttendancePatch) {
    this.calls.push(['updateReview', entryId, expectedClockOut, patch])
    return entryId
  }
}

const now = '2026-12-16T08:00:00+02:00'
const serviceFor = (repo: MemoryAttendanceRepository) => new AttendanceService(repo, () => now)
async function rejectsStatus(action: Promise<unknown>, statusCode: number) {
  await assert.rejects(
    action,
    (error: unknown) => error instanceof Failure && error.statusCode === statusCode,
  )
}

test('clock-in requires exactly one Cairo-day shift and returns only the created entry id', async () => {
  const repository = new MemoryAttendanceRepository()
  assert.equal(await serviceFor(repository).clockIn('employee-1'), 'entry-new')
  assert.deepEqual(repository.calls.slice(0, 3), [
    ['findOpen', 'employee-1'],
    ['shiftsForDay', 'employee-1', '2026-12-16'],
    ['createEntry', 'employee-1', 'shift-1', now],
  ])
  repository.open = { id: 'already-open', breaks: [] }
  await rejectsStatus(serviceFor(repository).clockIn('employee-1'), 409)
  repository.open = null
  repository.shifts = []
  await rejectsStatus(serviceFor(repository).clockIn('employee-1'), 409)
})

test('clock-out and break actions enforce open entry and running-break rules', async () => {
  const repository = new MemoryAttendanceRepository()
  const service = serviceFor(repository)
  repository.open = { id: 'entry-1', breaks: [] }
  assert.equal(await service.startBreak('employee-1', 'entry-1'), 'entry-1')
  assert.deepEqual(repository.calls.at(-1), ['createBreak', 'entry-1', now])
  await rejectsStatus(service.startBreak('employee-1', 'other-entry'), 403)
  repository.open.breaks = [{ id: 'break-1', end_at: null }]
  await rejectsStatus(service.startBreak('employee-1', 'entry-1'), 409)
  assert.equal(await service.endBreak('employee-1', 'break-1'), 'entry-1')
  repository.open.breaks[0]!.end_at = now
  assert.equal(await service.clockOut('employee-1'), 'entry-1')
  repository.open.breaks = [{ id: 'break-1', end_at: null }]
  await rejectsStatus(service.clockOut('employee-1'), 409)
  repository.open = null
  await rejectsStatus(service.clockOut('employee-1'), 409)
})

test('review actions reject open entries and corrections must contain every break', async () => {
  const repository = new MemoryAttendanceRepository()
  const service = serviceFor(repository)
  repository.review.clock_out = null
  await rejectsStatus(service.approve('manager-1', 'entry-1'), 409)
  repository.review.clock_out = '2026-12-16T18:00:00Z'
  repository.review.breaks = [{ start_at: '2026-12-16T12:00:00Z', end_at: '2026-12-16T12:30:00Z' }]
  await rejectsStatus(
    service.correct('manager-1', 'entry-1', {
      clock_in: '2026-12-16T12:01:00Z',
      clock_out: '2026-12-16T18:00:00Z',
      correction_note: 'adjust',
    }),
    400,
  )
  assert.equal(
    await service.correct('manager-1', 'entry-1', {
      clock_in: '2026-12-16T09:00:00Z',
      clock_out: '2026-12-16T18:00:00Z',
      correction_note: 'adjust',
    }),
    'entry-1',
  )
  assert.equal(await service.approve('manager-1', 'entry-1'), 'entry-1')
  const reviewPatches = repository.calls.filter((call) => call[0] === 'updateReview')
  assert.deepEqual(
    reviewPatches.map((call) => call[3]),
    [
      {
        clock_in: '2026-12-16T09:00:00Z',
        clock_out: '2026-12-16T18:00:00Z',
        correction_note: 'adjust',
        status: 'corrected',
        corrected_by: 'manager-1',
      },
      { status: 'approved' },
    ],
  )
})
