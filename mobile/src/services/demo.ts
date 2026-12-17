import AsyncStorage from '@react-native-async-storage/async-storage'
import { add, dateKey, type Session as LegacyShift } from '../shared/utils/clock'
import type { Entry, EmployeePage as Page, Profile, Shift } from '../../../shared/api'

// The demo supplies local records to the production screens. It never has a bearer token.
export type Demo = { profile: Profile; entry: Entry | null }
const key = 'time-tracker.preview.register'
const employee: Profile = {
  id: 'demo-employee',
  name: 'Nour Hassan',
  role: 'employee',
  weekly_target_hours: 40,
  avatar_path: null,
}
const iso = (ms: number) => new Date(ms).toISOString()
function shiftFor(day: string): Shift {
  const noon = Date.parse(day + 'T12:00:00Z')
  const hour = Number(
    new Date(noon).toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit' }),
  )
  const start = noon + (9 - hour) * 3600000
  return {
    id: day,
    user_id: employee.id,
    location: 'Cairo HQ',
    planned_start: iso(start),
    planned_end: iso(start + 510 * 60000),
    cancelled_at: null,
  }
}

function begin(start: number): Entry {
  const shift = shiftFor(dateKey(start))
  return {
    id: shift.id,
    shift,
    shift_id: shift.id,
    user_id: employee.id,
    clock_in: iso(start),
    clock_out: null,
    breaks: [],
    status: 'pending',
    net_seconds: 0,
    overtime_seconds: 0,
    break_shortfall_seconds: 0,
    correction_note: null,
    corrected_by: null,
  }
}

export async function restoreDemo(): Promise<Demo> {
  const saved = await AsyncStorage.getItem(key)
  if (saved) return JSON.parse(saved)
  const legacy = await AsyncStorage.getItem('time-tracker.preview')
  const old: { session?: LegacyShift; photo?: string } = legacy ? JSON.parse(legacy) : {}
  const s = old.session
  const entry = s?.start ? begin(s.start) : null
  if (entry && s) {
    if (s.rest)
      entry.breaks.push({
        id: 'previous',
        time_entry_id: entry.id,
        start_at: iso(s.start),
        end_at: iso(s.start + s.rest),
      })
    if (s.pausedAt)
      entry.breaks.push({
        id: 'paused',
        time_entry_id: entry.id,
        start_at: iso(s.pausedAt),
        end_at: null,
      })
    if (s.end) {
      entry.clock_out = iso(s.end)
      entry.net_seconds = Math.floor((s.end - s.start - s.rest) / 1000)
    }
  }
  return { profile: { ...employee, avatar_path: old.photo || null }, entry }
}
export const saveDemo = (demo: Demo) => AsyncStorage.setItem(key, JSON.stringify(demo))

export function demoWeek(demo: Demo, start: string, today: string) {
  const shifts: Shift[] = [],
    items: Entry[] = []
  let total = 0
  for (let i = 0; i < 7; i++) {
    const d = add(start, i)
    const recorded = demo.entry?.shift_id === d ? demo.entry : null
    if (
      !recorded &&
      d !== today &&
      (![1, 2, 3, 4, 5].includes(new Date(d).getUTCDay()) ||
        d < add(today, -20) ||
        d > add(today, 20))
    )
      continue
    const shift = shiftFor(d)
    shifts.push(shift)
    if (!recorded && d >= today) continue
    const e = recorded ? { ...recorded } : begin(Date.parse(shift.planned_start))
    if (!recorded) {
      e.clock_out = shift.planned_end
      e.breaks = [
        {
          id: 'lunch',
          time_entry_id: d,
          start_at: iso(Date.parse(e.clock_in) + 3 * 3600000),
          end_at: iso(Date.parse(e.clock_in) + 3.5 * 3600000),
        },
      ]
      e.net_seconds = 8 * 3600
      e.status = 'approved'
    }
    e.overtime_seconds = Math.max(0, total + e.net_seconds - 144000) - Math.max(0, total - 144000)
    total += e.net_seconds
    items.unshift(e)
  }
  const page: Page = {
    items,
    open_entry: demo.entry?.clock_out ? null : demo.entry,
    server_time: iso(Date.now()),
    break_rules: [{ min_work_minutes: 360, required_break_minutes: 30 }],
  }
  return { shifts, page }
}

export function demoAction(demo: Demo, path: string): Demo {
  const now = Date.now()
  const old = demo.entry
  if (path === '/time-entries/clock-in' && (!old || old.clock_out))
    return { ...demo, entry: begin(now) }
  if (!old || old.clock_out) throw Error('No shift is running.')
  const entry = { ...old, breaks: old.breaks.map((b) => ({ ...b })) }
  const pause = entry.breaks.find((b) => !b.end_at)
  if (!pause && path === '/time-entries/' + entry.id + '/breaks') {
    entry.breaks.push({
      id: String(now),
      time_entry_id: entry.id,
      start_at: iso(now),
      end_at: null,
    })
  } else if (pause && path === '/breaks/' + pause.id + '/end') {
    pause.end_at = iso(now)
  } else if (!pause && path === '/time-entries/clock-out') {
    entry.clock_out = iso(now)
    const paused = entry.breaks.reduce(
      (sum, b) => sum + Date.parse(b.end_at!) - Date.parse(b.start_at),
      0,
    )
    entry.net_seconds = Math.floor((now - Date.parse(entry.clock_in) - paused) / 1000)
  } else throw Error('That action is unavailable.')
  return { ...demo, entry }
}
