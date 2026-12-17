import type { Entry, Profile, Summary } from '../../../shared/api'
import { ChevronRight } from 'lucide-react'
import { addDays, dateText, dayString, hours, monday } from '../utils/time'
import { DailyHours, Roster } from './OverviewViews'
import { Empty, Metric } from './Common'
import { Skeleton } from './Common'

export function OverviewPanel({
  today,
  entriesToday,
  open,
  pending,
  pendingCount,
  employees,
  summary,
  daily,
  staffName,
  onSelect,
  onShowEntries,
  loading = false,
}: {
  today: string
  entriesToday: Entry[]
  open: Entry[]
  pending: Entry[]
  pendingCount?: number
  employees: Profile[]
  summary: Summary | null
  daily: { date: string; seconds: number }[]
  staffName: (id: string) => string
  onSelect: (entry: Entry) => void
  onShowEntries: () => void
  loading?: boolean
}) {
  return (
    <section className="overview-grid grid min-w-0">
      <div className="register">
        <div className="register-columns">
          <span>EMPLOYEE</span>
          <span>START</span>
          <span>WORKED</span>
          <span>STATUS</span>
        </div>
        <Roster
          title="Working"
          entries={open.filter((entry) => !entry.breaks.some((item) => !item.end_at))}
          name={staffName}
          onSelect={onSelect}
        />
        <Roster
          title="On break"
          entries={open.filter((entry) => entry.breaks.some((item) => !item.end_at))}
          name={staffName}
          onSelect={onSelect}
        />
        <Roster
          title="Completed today"
          entries={entriesToday.filter((entry) => entry.clock_out)}
          name={staffName}
          onSelect={onSelect}
        />
        {loading && !entriesToday.length && !open.length ? (
          <div className="roster" aria-busy="true" aria-label="Loading time entries">
            {Array.from({ length: 3 }, (_, index) => (
              <div className="roster-row" key={index} aria-hidden="true">
                <span className="flex items-center gap-2">
                  <span className="placeholder-avatar" />
                  <Skeleton />
                </span>
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            ))}
          </div>
        ) : (
          !entriesToday.length && !open.length && <Empty>There are no entries for today yet.</Empty>
        )}
        <button className="link" onClick={onShowEntries}>
          View all time entries
        </button>
      </div>
      <aside className="overview-aside">
        <h2>Weekly summary</h2>
        <p>
          {dateText(monday(today))} – {dateText(addDays(monday(today), 6))}
        </p>
        <div className="double-rule" />
        <Metric label="Clocked in" value={`${open.length} of ${employees.length}`} />
        <Metric
          label="Hours to date"
          value={hours(daily.reduce((sum, day) => sum + day.seconds, 0))}
        />
        <Metric label="Overtime" value={hours(summary?.totals.overtime_seconds || 0)} />
        <Metric label="Late today" value={String(summary?.late_today || 0)} />
        <DailyHours daily={daily} />
        <div className="double-rule" />
        <h2>
          Needs review <span className="count">{pendingCount ?? pending.length}</span>
        </h2>
        {pending.slice(0, 3).map((entry) => (
          <button className="review-row" key={entry.id} onClick={() => onSelect(entry)}>
            <span>
              {entry.employee_name || staffName(entry.user_id)}
              <small>
                {dateText(dayString(new Date(entry.clock_in)))} · {hours(entry.net_seconds)}
              </small>
            </span>
            <span className="text-action">
              Review <ChevronRight />
            </span>
          </button>
        ))}
        {!pending.length && <p className="quiet">All entries reviewed.</p>}
      </aside>
    </section>
  )
}
