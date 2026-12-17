import type { Entry } from '../../../shared/api'
import { dateText, dayString, hours, timeText } from '../utils/time'
import { Empty, PersonCell } from './Common'
import { Skeleton } from './Common'

export function EntryTable({
  active,
  entries,
  loading = false,
  name,
  select,
}: {
  entries: Entry[]
  active: Entry[]
  loading?: boolean
  name: (id: string) => string
  select: (e: Entry) => void
}) {
  const current = new Map(active.map((entry) => [entry.user_id, entry]))
  return (
    <div className="table-scroll" aria-busy={loading}>
      <table>
        <thead>
          <tr>
            {['Employee', 'Date', 'In', 'Out', 'Break', 'Net', 'Status', ''].map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 6 }, (_, index) => (
                <tr key={`loading-${index}`} aria-hidden="true">
                  <td>
                    <Skeleton />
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
                  <td>
                    <Skeleton />
                  </td>
                  <td>
                    <Skeleton />
                  </td>
                  <td>
                    <Skeleton />
                  </td>
                  <td />
                </tr>
              ))
            : entries.map((e) => (
                <tr key={e.id}>
                  <td>
                    <PersonCell
                      id={e.user_id}
                      name={e.employee_name || name(e.user_id)}
                      active={current.get(e.user_id)}
                    />
                  </td>
                  <td>{dateText(dayString(new Date(e.clock_in)))}</td>
                  <td>{timeText(e.clock_in)}</td>
                  <td>{timeText(e.clock_out)}</td>
                  <td>
                    {hours(
                      e.breaks.reduce(
                        (a, b) =>
                          a + (b.end_at ? Date.parse(b.end_at) - Date.parse(b.start_at) : 0),
                        0,
                      ) / 1000,
                    )}
                  </td>
                  <td>{hours(e.net_seconds)}</td>
                  <td>
                    <span className="badge" data-status={e.status}>
                      {e.status}
                    </span>
                  </td>
                  <td>
                    <button className="link" onClick={() => select(e)}>
                      {e.clock_out ? 'Review' : 'Details'}
                    </button>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && !entries.length && <Empty>No matching entries.</Empty>}
    </div>
  )
}
