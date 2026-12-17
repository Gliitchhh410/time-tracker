import {
  calculate,
  day,
  monday,
  plus,
  report,
  span,
  type Entry,
  type Profile,
  type Rule,
} from '../hours.js'
import { fail } from '../errors.js'

export interface EntryFilter {
  from?: string
  to?: string
  user_id?: string
  status?: string
  open?: boolean
  pending?: boolean
  employeeIds?: string[]
}
export interface PageFilter extends EntryFilter {
  page?: string
  limit?: string
  overview?: 'true'
  search?: string
}
export interface RegisterRepository {
  employees(): Promise<Profile[]>
  rules(): Promise<Rule[]>
  rows(filter: EntryFilter): Promise<Entry[]>
  page(
    filter: EntryFilter,
    start: number,
    limit: number,
  ): Promise<{ items: Entry[]; total: number }>
  find(id: string): Promise<Entry>
}

function unique(rows: Entry[]) {
  return [...new Map(rows.map((row) => [row.id, row])).values()]
}

export class RegisterService {
  constructor(
    private readonly repository: RegisterRepository,
    private readonly profile: Profile,
  ) {}
  private async people(user_id?: string) {
    const all =
      this.profile.role === 'employee' ? [this.profile] : await this.repository.employees()
    return user_id ? all.filter((p) => p.id === user_id) : all
  }

  async summary(date: string, period: 'day' | 'week' | 'month', user_id?: string) {
    const now = new Date().toISOString()
    const today = day(now)
    const range = span(date, period)
    const from = monday(range.from)
    const to = plus(monday(plus(range.to, -1)), 7)
    // Overtime needs whole weeks. Current headcount and lateness stay live for historical reports.
    const [people, rules, periodRows, todayRows, open] = await Promise.all([
      this.people(user_id),
      this.repository.rules(),
      this.repository.rows({ from, to, user_id }),
      today >= from && today < to ? [] : this.repository.rows({ ...span(today, 'day'), user_id }),
      this.repository.rows({ open: true, user_id }),
    ])
    const rows = calculate(unique([...periodRows, ...todayRows, ...open]), people, rules, now)
    return report(rows, people, date, period, now)
  }

  private async overview(today: string, user_id: string | undefined, start: number, limit: number) {
    const [todayRows, open, pending] = await Promise.all([
      this.repository.rows({ ...span(today, 'day'), user_id }),
      this.repository.rows({ open: true, user_id }),
      this.repository.page({ pending: true, user_id }, 0, 3),
    ])
    const rows = unique([...todayRows, ...open, ...pending.items]).sort(
      (a, b) => Date.parse(b.clock_in) - Date.parse(a.clock_in) || b.id.localeCompare(a.id),
    )
    return {
      items: rows.slice(start, start + limit),
      total: rows.length,
      pending_count: pending.total,
    }
  }

  async list(query: PageFilter) {
    const now = new Date().toISOString()
    const page = Number(query.page ?? 1),
      limit = Number(query.limit ?? 25)
    const start = (page - 1) * limit
    const mine = this.profile.role === 'employee'
    const user_id = mine ? this.profile.id : query.user_id
    const peoplePromise = this.people(user_id)
    const selectPage = async () => {
      if (query.overview === 'true') return this.overview(day(now), user_id, start, limit)
      const search = query.search?.trim().toLowerCase()
      const employeeIds = search
        ? (await peoplePromise)
            .filter((person) => person.name.toLowerCase().includes(search))
            .map((person) => person.id)
        : undefined
      if (employeeIds && !employeeIds.length) return { items: [], total: 0 }
      return this.repository.page({ ...query, user_id, employeeIds }, start, limit)
    }
    const [people, rules, selected, open] = await Promise.all([
      peoplePromise,
      this.repository.rules(),
      selectPage(),
      mine ? this.repository.rows({ user_id, open: true }) : [],
    ])
    // Keep pagination and status filters separate from weekly overtime allocation.
    const weeks = [...new Set(selected.items.map((e) => monday(day(e.clock_in))))]
    const context: Entry[] = []
    for (let i = 0; i < weeks.length; i += 4) {
      const rows = await Promise.all(
        weeks
          .slice(i, i + 4)
          .map((from) => this.repository.rows({ from, to: plus(from, 7), user_id })),
      )
      context.push(...rows.flat())
    }
    const computed = calculate(unique([...selected.items, ...context, ...open]), people, rules, now)
    const index = new Map(computed.map((e) => [e.id, e]))
    const items = selected.items.map((e) => index.get(e.id)!)
    const common = { page, total: selected.total, server_time: now }
    if (mine)
      return {
        ...common,
        items,
        open_entry: open[0] ? (index.get(open[0].id) ?? null) : null,
        break_rules: rules,
      }
    const names = new Map(people.map((p) => [p.id, p.name]))
    return {
      ...common,
      ...('pending_count' in selected ? { pending_count: selected.pending_count } : {}),
      items: items.map((e) => ({ ...e, employee_name: names.get(e.user_id) ?? 'Employee' })),
    }
  }

  async changed(id: string) {
    const row = await this.repository.find(id)
    const range = span(day(row.clock_in), 'week')
    const [people, rules, rows] = await Promise.all([
      this.people(row.user_id),
      this.repository.rules(),
      this.repository.rows({ ...range, user_id: row.user_id }),
    ])
    const server_time = new Date().toISOString()
    const entry = calculate(rows, people, rules, server_time).find((e) => e.id === id)
    if (!entry) fail(409, 'Refresh to confirm the latest entry.')
    return this.profile.role === 'employee' ? { entry, server_time } : entry
  }
}
