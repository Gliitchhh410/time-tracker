import { useState } from 'react'
import type { Entry } from '../../../shared/api'
import { dateText, hours, timeText } from '../utils/time'
import { AttendanceAvatar } from './Common'
import { EmployeeActions } from './EmployeeActions'

export function DailyHours({ daily }: { daily: { date: string; seconds: number }[] }) {
  const [active, setActive] = useState<number | null>(null)
  const peak = Math.max(...daily.map((d) => d.seconds)) / 3600
  const step =
    [1, 2, 4, 5, 8, 10, 15, 20, 25, 40, 50, 100].find((n) => n * 4 >= peak) ??
    Math.ceil(peak / 400) * 100
  const x = (i: number) => (daily.length === 1 ? 50 : (i * 100) / (daily.length - 1))
  const y = (n: number) => 100 - (n * 100) / (step * 4 * 3600)
  return (
    <section className="daily-chart" aria-label="Team hours by day">
      <b>Team hours by day</b>
      <div
        className="hours-plot"
        onPointerLeave={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setActive(null)
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="hours-rule" style={{ bottom: i * 25 + '%' }}>
            <span>{i * step}h</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline
            vectorEffect="non-scaling-stroke"
            points={daily.map((d, i) => x(i) + ',' + y(d.seconds)).join(' ')}
          />
        </svg>
        {daily.map(({ date, seconds }, i) => {
          const label = dateText(date, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })
          const duration = hours(seconds) + ' ' + String(seconds % 60).padStart(2, '0') + 's'
          return (
            <div key={date} className="hours-day" style={{ left: x(i) + '%' }}>
              <button
                type="button"
                aria-label={label + ', ' + duration}
                style={{ top: y(seconds) + '%' }}
                data-active={active === i}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {active === i && (
                  <span
                    className="hours-tip"
                    data-below={y(seconds) < 45}
                    role="tooltip"
                    style={
                      x(i) < 30
                        ? { left: 0 }
                        : x(i) > 70
                          ? { right: 0 }
                          : { left: '50%', transform: 'translateX(-50%)' }
                    }
                  >
                    {label}
                    <strong>{duration}</strong>
                  </span>
                )}
              </button>
              <span>{dateText(date, { weekday: 'short' })}</span>
            </div>
          )
        })}
      </div>
      <p className="quiet">Includes active shifts by clock-in date.</p>
    </section>
  )
}

export function Roster({
  title,
  entries,
  name,
  onSelect,
}: {
  title: string
  entries: Entry[]
  name: (id: string) => string
  onSelect: (e: Entry) => void
}) {
  if (!entries.length) return null
  return (
    <section className="roster">
      <h3>
        {title}
        <span>{entries.length}</span>
      </h3>
      {entries.map((e) => (
        <div className="roster-row relative" key={e.id}>
          <span className="employee-cell">
            <EmployeeActions id={e.user_id} name={e.employee_name || name(e.user_id)}>
              <AttendanceAvatar active={e} />
            </EmployeeActions>
            <button className="roster-details" onClick={() => onSelect(e)}>
              {e.employee_name || name(e.user_id)}
            </button>
          </span>
          <span>{timeText(e.clock_in)}</span>
          <span>
            {[
              Math.floor(e.net_seconds / 3600),
              Math.floor((e.net_seconds % 3600) / 60),
              e.net_seconds % 60,
            ]
              .map((v) => String(v).padStart(2, '0'))
              .join(':')}
          </span>
          <span className="roster-status">
            {e.breaks.some((b) => !b.end_at) ? 'On break' : e.clock_out ? e.status : 'Working'}
          </span>
        </div>
      ))}
    </section>
  )
}
