import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { Profile, Shift } from '../../../shared/api'
import { addDays, dateText, monday } from '../utils/time'
import { Planner } from './PlannerViews'

export function PlannerPage({
  shifts,
  employees,
  today,
  anchor,
  setAnchor,
  onAdd,
  onEdit,
  loading,
  failed,
}: {
  shifts: Shift[]
  employees: Profile[]
  today: string
  anchor: string
  setAnchor: (date: string) => void
  onAdd: (userId: string, date: string) => void
  onEdit: (shift: Shift) => void
  loading: boolean
  failed: boolean
}) {
  const [search, setSearch] = useState('')
  const filteredEmployees = useMemo(
    () => employees.filter((person) => person.name.toLowerCase().includes(search.toLowerCase())),
    [employees, search],
  )
  const visibleShifts = useMemo(
    () => shifts.filter((shift) => filteredEmployees.some((person) => person.id === shift.user_id)),
    [shifts, filteredEmployees],
  )
  return (
    <>
      <div className="filters flex flex-wrap items-center gap-2.5">
        <button className="secondary" onClick={() => setAnchor(today)}>
          Today
        </button>
        <div className="range">
          <button
            className="icon"
            aria-label="Previous week"
            onClick={() => setAnchor(addDays(anchor, -7))}
          >
            <ChevronLeft />
          </button>
          {dateText(monday(anchor))} – {dateText(addDays(monday(anchor), 6))}
          <button
            className="icon"
            aria-label="Next week"
            onClick={() => setAnchor(addDays(anchor, 7))}
          >
            <ChevronRight />
          </button>
        </div>
        <label className="find flex min-w-0 items-center gap-2">
          <Search />
          <input
            placeholder="Search employees"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {!failed && (
        <Planner
          loading={loading}
          shifts={visibleShifts}
          employees={filteredEmployees}
          today={today}
          anchor={anchor}
          add={onAdd}
          edit={onEdit}
        />
      )}
    </>
  )
}
