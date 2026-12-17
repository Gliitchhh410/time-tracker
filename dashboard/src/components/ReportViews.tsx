import type { Summary } from '../../../shared/api'
import { hours } from '../utils/time'
import { Empty, PersonCell } from './Common'
import { Skeleton } from './Common'

export function ReportTable({ report, count }: { report: Summary | null; count: number }) {
  const grouped = new Map<string, Summary['rows'][number]>()
  for (const r of report?.rows ?? []) {
    const previous = grouped.get(r.user_id)
    if (!previous) grouped.set(r.user_id, { ...r })
    else {
      previous.net_seconds += r.net_seconds
      previous.overtime_seconds += r.overtime_seconds
      previous.late_arrivals += r.late_arrivals
    }
  }
  return (
    <div className="table-scroll">
      <table className="report-table">
        <thead>
          <tr>
            <th>Employee</th>
            <th>Net hours</th>
            <th>Overtime</th>
            <th>Late arrivals</th>
          </tr>
        </thead>
        <tbody>
          {!report &&
            Array.from({ length: count || 5 }, (_, i) => (
              <tr key={i} aria-hidden="true">
                <td>
                  <div className="person-cell">
                    <span className="placeholder-avatar" />
                    <Skeleton />
                  </div>
                </td>
                <td>
                  <Skeleton />
                </td>
                <td>
                  <Skeleton />
                </td>
                <td>
                  <Skeleton />
                </td>
              </tr>
            ))}
          {Array.from(grouped.values()).map((r) => (
            <tr key={`${r.user_id}-${r.date}`}>
              <td>
                <PersonCell id={r.user_id} name={r.name} />
              </td>
              <td>{hours(r.net_seconds)}</td>
              <td>{hours(r.overtime_seconds)}</td>
              <td>{r.late_arrivals}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {report && !report.rows.length && <Empty>No completed entries in this period.</Empty>}
    </div>
  )
}
