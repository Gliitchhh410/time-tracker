import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Profile, Summary } from '../../../shared/api'
import { addDays, hours } from '../utils/time'
import { Empty, Metric, Skeleton } from './Common'
import { ReportTable } from './ReportViews'

export function ReportsPage({
  period,
  setPeriod,
  anchor,
  setAnchor,
  summary,
  error,
  employees,
}: {
  period: Summary['period']
  setPeriod: (period: Summary['period']) => void
  anchor: string
  setAnchor: (date: string) => void
  summary: Summary | null
  error: string
  employees: Profile[]
}) {
  const shiftPeriod = (direction: -1 | 1) =>
    setAnchor(
      period === 'week'
        ? addDays(anchor, direction * 7)
        : period === 'day'
          ? addDays(anchor, direction)
          : addDays(anchor.slice(0, 7) + '-01', direction < 0 ? -1 : 32),
    )
  return (
    <>
      <div className="filters flex flex-wrap items-center gap-2.5">
        <div className="segmented">
          {(['day', 'week', 'month'] as const).map((value) => (
            <button
              className={value === period ? 'selected' : ''}
              key={value}
              onClick={() => setPeriod(value)}
            >
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
        <div className="range">
          <button className="icon" aria-label="Previous period" onClick={() => shiftPeriod(-1)}>
            <ChevronLeft />
          </button>
          <input
            aria-label="Report date"
            type="date"
            value={anchor}
            onChange={(event) => {
              if (event.target.value) setAnchor(event.target.value)
            }}
          />
          <button className="icon" aria-label="Next period" onClick={() => shiftPeriod(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      {!summary && error ? (
        <Empty>Report unavailable for this period.</Empty>
      ) : (
        <section aria-busy={!summary} aria-label="Report results">
          <div className="report-metrics grid grid-cols-3">
            <Metric
              label="Net hours"
              value={summary ? hours(summary.totals.net_seconds) : <Skeleton />}
            />
            <Metric
              label="Overtime"
              value={summary ? hours(summary.totals.overtime_seconds) : <Skeleton />}
            />
            <Metric
              label="Late arrivals"
              value={summary ? String(summary.totals.late_arrivals) : <Skeleton />}
            />
          </div>
          <ReportTable report={summary} count={employees.length} />
        </section>
      )}
      <p className="quiet report-note">
        Hours include completed entries only. Overtime starts above each employee’s weekly target.
      </p>
    </>
  )
}
