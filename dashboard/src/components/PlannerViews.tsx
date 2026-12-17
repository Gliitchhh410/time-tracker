import type { Profile, Shift } from '../../../shared/api'
import { addDays, dateText, dayString, monday, timeText } from '../utils/time'
import { PersonCell, Skeleton } from './Common'
import type { FormEvent } from 'react'

export function Planner({
  loading,
  shifts,
  employees,
  edit,
  anchor,
  today,
  add,
}: {
  loading: boolean
  shifts: Shift[]
  employees: Profile[]
  edit: (s: Shift) => void
  today: string
  anchor: string
  add: (userId: string, day: string) => void
}) {
  const start = monday(anchor),
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <div
      className="table-scroll planner"
      aria-busy={loading}
      aria-label={loading ? 'Loading shift schedule' : 'Shift schedule'}
    >
      <table>
        <thead>
          <tr>
            <th>Employee</th>
            {days.map((d) => (
              <th key={d} aria-current={d === today ? 'date' : undefined}>
                {d === today && 'Today · '}
                {dateText(d, { weekday: 'short', day: 'numeric' })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: employees.length || 5 }, (_, index) => (
                <tr key={index} aria-hidden="true">
                  <td>
                    <span className="person-cell">
                      <span className="placeholder-avatar" />
                      <Skeleton />
                    </span>
                  </td>
                  {days.map((day) => (
                    <td key={day}>
                      <span className="planner-placeholder">
                        <Skeleton />
                        <Skeleton />
                      </span>
                    </td>
                  ))}
                </tr>
              ))
            : employees.map((person) => (
                <tr key={person.id}>
                  <td>
                    <PersonCell id={person.id} name={person.name} />
                  </td>
                  {days.map((d) => {
                    const s = shifts.find(
                      (x) => x.user_id === person.id && dayString(new Date(x.planned_start)) === d,
                    )
                    return (
                      <td key={d}>
                        {s ? (
                          <button className="shift-cell" onClick={() => edit(s)}>
                            {timeText(s.planned_start)}–{timeText(s.planned_end)}
                            <small>{s.location}</small>
                          </button>
                        ) : (
                          <button
                            className="add-cell"
                            aria-label={`Add ${person.name} shift on ${dateText(d)}`}
                            onClick={() => add(person.id, d)}
                          >
                            +
                          </button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}

export function ShiftForm({
  shift,
  initialUser,
  initialDay,
  employees,
  busy,
  save,
  cancel,
  close,
}: {
  shift: Shift | null
  initialUser: string
  initialDay: string
  employees: Profile[]
  busy: boolean
  save: (e: FormEvent<HTMLFormElement>) => void
  cancel: () => void
  close: () => void
}) {
  return (
    <form onSubmit={save}>
      <label>
        Employee
        <select name="user_id" defaultValue={shift?.user_id || initialUser} required>
          {employees
            .filter((p) => p.role === 'employee')
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Date
        <input
          type="date"
          name="day"
          defaultValue={shift ? dayString(new Date(shift.planned_start)) : initialDay}
          required
        />
      </label>
      <div className="form-row">
        <label>
          Start
          <input
            type="time"
            name="start"
            defaultValue={shift ? timeText(shift.planned_start) : '09:00'}
            required
          />
        </label>
        <label>
          End
          <input
            type="time"
            name="end"
            defaultValue={shift ? timeText(shift.planned_end) : '17:00'}
            required
          />
        </label>
      </div>
      <label>
        Location
        <input name="location" defaultValue={shift?.location || 'Cairo HQ'} required />
      </label>
      <div className="dialog-actions flex flex-wrap items-center gap-2">
        {shift && (
          <button type="button" className="danger" disabled={busy} onClick={cancel}>
            Cancel shift
          </button>
        )}
        <span className="push" />
        <button type="button" className="secondary" onClick={close}>
          Close
        </button>
        <button className="primary" disabled={busy}>
          {shift ? 'Save shift' : 'Add shift'}
        </button>
      </div>
    </form>
  )
}
