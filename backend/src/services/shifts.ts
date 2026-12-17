import type { Shift } from '../hours.js'
import { day } from '../hours.js'
import { fail } from '../errors.js'

export interface ShiftRepository {
  get(id: string): Promise<Shift>
  hasRecordedEntries(id: string): Promise<boolean>
  cancel(id: string): Promise<Shift>
  employeeRole(id: string): Promise<string>
  activeForEmployee(
    id: string,
    start: string,
    end: string,
  ): Promise<Array<Pick<Shift, 'id' | 'planned_start' | 'planned_end'>>>
  save(id: string | undefined, body: Partial<Shift>): Promise<Shift>
}

export class ShiftService {
  constructor(private readonly repository: ShiftRepository) {}

  async save(id: string | undefined, body: Partial<Shift> & { cancel?: boolean }): Promise<Shift> {
    const existing = id ? await this.repository.get(id) : null
    if (existing?.cancelled_at) fail(409, 'This shift was cancelled.')
    if (id && (await this.repository.hasRecordedEntries(id)))
      fail(409, 'A recorded shift cannot be changed. Correct the time entry instead.')
    if (body.cancel) {
      if (!id) fail(400, 'Select a shift to cancel.')
      return this.repository.cancel(id)
    }
    const merged = { ...existing, ...body }
    const { planned_start: start, planned_end: end, user_id: owner } = merged
    if (!start || !end || !owner) fail(400, 'Employee, start and end are required.')
    if (Date.parse(start) >= Date.parse(end)) fail(400, 'Shift end must follow its start.')
    if ((await this.repository.employeeRole(owner)) !== 'employee') fail(400, 'Choose an employee.')
    const others = await this.repository.activeForEmployee(owner, start, end)
    if (
      others.some(
        (s) =>
          s.id !== id &&
          (day(s.planned_start) === day(start) ||
            (Date.parse(start) < Date.parse(s.planned_end) &&
              Date.parse(end) > Date.parse(s.planned_start))),
      )
    )
      fail(409, 'Employee already has a shift that day or an overlapping shift.')
    return this.repository.save(id, body)
  }
}
