import type { SupabaseClient } from '@supabase/supabase-js'
import { persistedEntrySchema, profileSchema, shiftSchema } from '../contracts.js'
import { cairoBoundary, day, csv, type Entry, type Rule, type report } from '../hours.js'
import { data, profileFields } from '../supabase.js'
import { fail } from '../errors.js'
import type { EntryFilter, RegisterRepository } from '../services/register.js'
import { shiftFields } from './shifts.js'

const fields =
  'id,user_id,shift_id,clock_in,clock_out,status,corrected_by,correction_note,shift:shifts!inner(' +
  shiftFields +
  '),breaks(id,time_entry_id,start_at,end_at)'
const rowsSchema = persistedEntrySchema.array()
export class SupabaseRegisterRepository implements RegisterRepository {
  constructor(private readonly db: SupabaseClient) {}
  async employees() {
    return profileSchema
      .array()
      .parse(
        data(
          await this.db.from('profiles').select(profileFields).eq('role', 'employee').order('name'),
        ),
      )
  }
  async rules(): Promise<Rule[]> {
    return data(await this.db.from('break_rules').select('min_work_minutes,required_break_minutes'))
  }
  async shifts(from: string, to: string, user?: string) {
    let query = this.db
      .from('shifts')
      .select(shiftFields)
      .is('cancelled_at', null)
      .gte('planned_start', cairoBoundary(from))
      .lt('planned_start', cairoBoundary(to))
      .order('planned_start')
    if (user) query = query.eq('user_id', user)
    return shiftSchema
      .array()
      .parse(data(await query))
      .filter((s) => day(s.planned_start) >= from && day(s.planned_start) < to)
  }
  async find(id: string) {
    return persistedEntrySchema.parse(
      data(await this.db.from('time_entries').select(fields).eq('id', id).single()),
    )
  }
  private query(f: EntryFilter, count = false) {
    let query = this.db
      .from('time_entries')
      .select(fields, count ? { count: 'exact' } : {})
      .order('clock_in', { ascending: false })
      .order('id', { ascending: false })
    if (f.employeeIds) query = query.in('user_id', f.employeeIds)
    if (f.user_id) query = query.eq('user_id', f.user_id)
    if (f.from) query = query.gte('clock_in', cairoBoundary(f.from))
    if (f.to) query = query.lt('clock_in', cairoBoundary(f.to))
    if (f.status) query = query.eq('status', f.status)
    if (f.open) query = query.is('clock_out', null)
    if (f.pending) query = query.eq('status', 'pending').not('clock_out', 'is', null)
    return query
  }
  async page(filter: EntryFilter, start: number, limit: number) {
    const result = await this.query(filter, true).range(start, start + limit - 1)
    const items = rowsSchema.parse(data(result))
    if (result.count === null) fail(502, 'The data service did not return an entry count.')
    return { items, total: result.count }
  }
  async rows(filter: EntryFilter) {
    const items: Entry[] = []
    for (let start = 0; ; start += 500) {
      const rows = rowsSchema.parse(data(await this.query(filter).range(start, start + 499)))
      items.push(...rows)
      if (rows.length < 500) return items
    }
  }
}

export async function exportReport(
  admin: SupabaseClient,
  owner: string,
  summary: ReturnType<typeof report>,
) {
  const file = owner + '/' + crypto.randomUUID() + '.csv'
  const bucket = admin.storage.from('exports')
  data(await bucket.upload(file, Buffer.from(csv(summary)), { contentType: 'text/csv' }))
  const signed = data(
    await bucket.createSignedUrl(file, 300, { download: 'time-' + summary.from + '.csv' }),
  )
  return { download_url: signed.signedUrl, expires_at: new Date(Date.now() + 300000).toISOString() }
}
