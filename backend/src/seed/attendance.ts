import type { SupabaseClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { namespace, type CredentialFile } from './accounts.js'
import { day, plus as addDays } from '../hours.js'
const uuid = (key: string) => {
  const hex = createHash('sha256')
    .update(namespace + key)
    .digest('hex')
    .slice(0, 32)
    .split('')
  hex[12] = '5'
  hex[16] = ((parseInt(hex[16]!, 16) & 3) | 8).toString(16)
  const value = hex.join('')
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`
}
function localInstant(day: string, hour: number, minute = 0) {
  // Cairo is UTC+2 in winter and UTC+3 in summer; Intl provides the live offset.
  const target = `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
  let guess = new Date(`${target}+02:00`)
  for (let i = 0; i < 2; i++) {
    const displayed = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(guess)
    const [h, m] = displayed.split(':').map(Number)
    const delta = hour * 60 + minute - (h! * 60 + m!)
    guess = new Date(guess.getTime() + delta * 60_000)
  }
  return guess.toISOString()
}
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
export async function seedRecords(client: SupabaseClient, data: CredentialFile) {
  const today = day(new Date().toISOString())
  const lateDay = Array.from({ length: 7 }, (_, i) => -1 - i).find(
    (offset) => weekday(addDays(today, offset)) !== 0 && weekday(addDays(today, offset)) !== 6,
  )
  const ids = new Map<string, string>(
    data.accounts.map(({ key, id }) => {
      if (!id) throw new Error('Create employee accounts before seeding shifts.')
      return [key, id]
    }),
  )
  const primary = ids.get('employee-1')!
  const shifts: Record<string, unknown>[] = []
  const entries: Record<string, unknown>[] = []
  const pauses: Record<string, unknown>[] = []
  for (const account of data.accounts.filter((a) => a.role === 'employee')) {
    const userId = ids.get(account.key)!
    for (let offset = -14; offset <= 13; offset++) {
      const day = addDays(today, offset)
      if (
        (weekday(day) === 0 || weekday(day) === 6) &&
        !(offset === 0 && account.key === 'employee-1')
      )
        continue
      const shiftId = uuid(`${account.key}:shift:${day}`)
      const start = localInstant(day, 9 + (account.key === 'employee-3' ? 1 : 0))
      const end = localInstant(day, 17)
      shifts.push({
        id: shiftId,
        user_id: userId,
        planned_start: start,
        planned_end: end,
        location: ['Main Office', 'North Branch', 'Warehouse'][Math.abs(offset) % 3],
      })
      if (
        offset > 0 ||
        (offset === 0 &&
          (account.key === 'employee-1' ||
            account.key === 'employee-5' ||
            Date.parse(end) > Date.now()))
      )
        continue
      const isLate = account.key === 'employee-3' && offset === lateDay
      const clockIn = isLate
        ? localInstant(day, 10, 18)
        : localInstant(day, account.key === 'employee-3' ? 10 : 9)
      const clockOut =
        offset === 0 && ['employee-2', 'employee-3'].includes(account.key)
          ? null
          : localInstant(day, account.key === 'employee-2' ? 19 : 17)
      const entryId = uuid(`${account.key}:entry:${day}`)
      const corrected =
        account.key === 'employee-4' &&
        offset < 0 &&
        offset >= -7 &&
        weekday(day) !== 0 &&
        weekday(day) !== 6
      const approved =
        account.key === 'employee-2' &&
        offset < 0 &&
        offset >= -7 &&
        weekday(day) !== 0 &&
        weekday(day) !== 6
      entries.push({
        id: entryId,
        user_id: userId,
        shift_id: shiftId,
        clock_in: clockIn,
        clock_out: clockOut,
        status: corrected ? 'corrected' : approved ? 'approved' : 'pending',
        corrected_by: corrected ? ids.get('manager') : null,
        correction_note: corrected ? 'Adjusted to the signed attendance sheet' : null,
      })
      pauses.push({
        id: uuid(`${account.key}:break:${day}`),
        time_entry_id: entryId,
        start_at: localInstant(day, 13),
        end_at: offset === 0 && account.key === 'employee-3' ? null : localInstant(day, 13, 30),
      })
    }
  }
  for (const [table, rows] of [
    ['shifts', shifts],
    ['time_entries', entries],
    ['breaks', pauses],
  ] as const) {
    if (!rows.length) continue
    const result = await client
      .from(table)
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
    if (result.error) throw result.error
  }
  if (!primary) throw new Error('Primary demo employee is missing')
}
