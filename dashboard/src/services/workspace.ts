import type { Entry, Shift, StaffPage, Summary } from '../../../shared/api'
import { api, isEntryPage, isShiftList, isSummary, q } from './api'
import { addDays, monday } from '../utils/time'

export type Page = 'Overview' | 'Time entries' | 'Shift planner' | 'Reports'
export const initialFilters = { search: '', status: '', date: '', page: 1 }
export type EntryFilters = typeof initialFilters
export const pageSize = 100
interface PageData {
  entries: Entry[]
  active?: Entry[]
  shifts: Shift[]
  summary: Summary | null
  total: number
  pendingCount?: number
  serverTime?: string
}
const empty: PageData = { entries: [], shifts: [], summary: null, total: 0 }

export async function loadPage(
  token: string,
  page: Page,
  anchor: string,
  period: Summary['period'],
  filters: EntryFilters,
): Promise<PageData> {
  const summary = (interval: Summary['period']) =>
    api<Summary>('/reports/summary?' + q({ period: interval, date: anchor }), token, {}, isSummary)
  if (page === 'Reports') return { ...empty, summary: await summary(period) }
  if (page === 'Shift planner') {
    const shifts = await api<Shift[]>(
      '/shifts?' + q({ week: monday(anchor) }),
      token,
      {},
      isShiftList,
    )
    return { ...empty, shifts: shifts.filter((s) => !s.cancelled_at) }
  }
  const entries = (number: number, options: Record<string, string | undefined>) =>
    api<StaffPage>(
      '/time-entries?' + q({ ...options, limit: String(pageSize), page: String(number) }),
      token,
      {},
      isEntryPage,
    )
  async function overview() {
    const first = await entries(1, { overview: 'true' })
    const rows = [...first.items]
    for (let i = 2; i <= Math.ceil(first.total / pageSize); i++) {
      const next = await entries(i, { overview: 'true' })
      rows.push(...next.items)
    }
    return { ...first, items: rows }
  }
  if (page === 'Time entries') {
    const { date, status, search } = filters
    const [result, live] = await Promise.all([
      entries(filters.page, {
        from: date,
        to: date ? addDays(date, 1) : undefined,
        status,
        search: search.trim(),
      }),
      overview(),
    ])
    return {
      ...empty,
      entries: result.items,
      active: live.items.filter((e) => !e.clock_out),
      total: result.total,
      serverTime: result.server_time,
    }
  }
  const [first, weekly] = await Promise.all([overview(), summary('week')])
  return {
    ...empty,
    entries: first.items,
    pendingCount: first.pending_count,
    serverTime: first.server_time,
    summary: weekly,
  }
}
