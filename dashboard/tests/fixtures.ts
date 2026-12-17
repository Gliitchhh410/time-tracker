import { resolve, sep } from 'node:path'
import { expect, type Page, type TestInfo } from '@playwright/test'
const instant = '2026-12-17T10:00:00.000Z'
const id = (i: number) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0')
export const staff = ['Alex Morgan', 'Sam Rivera', 'Noor Hassan', 'Omar Khaled'].map((name, i) => ({
  id: id(i),
  name,
  role: 'employee',
  avatar_path: null,
  weekly_target_hours: 40,
}))
const manager = { ...staff[0], name: 'Ada Stone', role: 'manager', id: id(10) }
const shifts = staff.map((p, i) => ({
  user_id: p.id,
  id: id(i + 20),
  planned_start: '2026-12-17T07:00:00Z',
  planned_end: '2026-12-17T15:30:00Z',
  cancelled_at: null,
  location: 'Cairo HQ',
}))
const entries = shifts.slice(0, 3).map((shift, i) => ({
  id: id(40 + i),
  user_id: shift.user_id,
  shift,
  shift_id: shift.id,
  employee_name: staff[i].name,
  clock_in: shift.planned_start,
  clock_out: i === 0 ? '2026-12-17T09:00:00Z' : null,
  status: 'pending' as const,
  corrected_by: null,
  correction_note: null,
  net_seconds: i ? 10800 : 7200,
  overtime_seconds: 0,
  break_shortfall_seconds: 0,
  breaks:
    i === 2
      ? [{ id: id(70), time_entry_id: id(42), start_at: '2026-12-17T09:45:00Z', end_at: null }]
      : [],
}))
const totals = { net_seconds: 7200, overtime_seconds: 0, late_arrivals: 0 }
function summary(period: string) {
  const from = period === 'day' ? '2026-12-17' : period === 'month' ? '2026-12-01' : '2026-12-14'
  const dates = Array.from({ length: period === 'day' ? 1 : period === 'month' ? 31 : 7 }, (_, i) =>
    new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10),
  )
  return {
    from,
    period,
    to: new Date(Date.parse(from) + dates.length * 86400000).toISOString().slice(0, 10),
    totals,
    clocked_in_now: 2,
    late_today: 0,
    rows: staff.flatMap((p) =>
      dates.map((date) => ({
        ...totals,
        net_seconds: date === '2026-12-17' && p === staff[0] ? 7200 : 0,
        date,
        name: p.name,
        user_id: p.id,
        weekly_target_hours: 40,
      })),
    ),
  }
}
export async function setup(page: Page, info: TestInfo, mobile: boolean) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  let frameTime = Date.parse(instant)
  await page.clock.setFixedTime(new Date(frameTime))
  // Replay an Expo export without the development overlay, keeping the same origin and API fixtures.
  if (mobile && process.env.EXPO_CAPTURE_DIR) {
    const root = resolve(process.env.EXPO_CAPTURE_DIR)
    await page.route('http://localhost:8081/**', (route) => {
      const url = new URL(route.request().url())
      const file = resolve(root, decodeURIComponent(url.pathname.slice(1)) || 'index.html')
      if (!file.startsWith(root + sep)) return route.abort()
      return route.fulfill({ path: file })
    })
  }
  const profile = mobile ? staff[0] : manager
  let current = shifts[0]
  await page.route('http://localhost:3000/**', async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname
    if (path === '/attendance/events' || path === '/push/events')
      return route.fulfill({ contentType: 'text/event-stream', body: ': ready\n\n' })
    const period = url.searchParams.get('period') || 'week'
    const search = url.searchParams.get('search')?.toLowerCase() || ''
    const matches = entries.filter((e) => e.employee_name.toLowerCase().includes(search))
    const active = { ...entries[0], clock_out: null, net_seconds: 0 }
    const pause = { id: id(71), time_entry_id: active.id, start_at: instant, end_at: null }
    const clock = (entry: import('../../shared/api.js').Entry) => ({ entry, server_time: instant })
    const endpoints: Record<string, unknown> = {
      '/auth/login': { profile, access_token: 'fixture', expires_at: 1900000000 },
      '/auth/me': profile,
      '/employees': staff,
      '/shifts': shifts,
      '/shifts/my': [current],
      '/time-entries/clock-in': clock(active),
      [`/time-entries/${active.id}/breaks`]: clock({ ...active, breaks: [pause] }),
      [`/breaks/${pause.id}/end`]: clock(active),
      '/time-entries/clock-out': clock(entries[0]),
      '/time-entries': { items: matches, total: matches.length, page: 1, server_time: instant },
      '/time-entries/my': {
        items: [],
        total: 0,
        page: 1,
        server_time: instant,
        open_entry: null,
        break_rules: [],
      },
      '/reports/summary': summary(period),
      '/auth/register': { message: 'Verify email' },
      '/auth/forgot-password': { message: 'Sent' },
      '/auth/reset-password': { message: 'Updated' },
      '/health': { status: 'ok' },
    }
    if (!(path in endpoints)) {
      errors.push(path)
      return route.abort()
    }
    if (path === '/reports/summary' && period === 'month')
      await new Promise((resolve) => setTimeout(resolve, 850))
    await route.fulfill({ json: endpoints[path] })
  })
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  const go = (name: string) => page.getByText(name, { exact: true }).last().click()
  async function signInEmployee() {
    await page.locator('input').first().fill('employee@example.test')
    await page.locator('input').last().fill('test-only')
    await go('Sign in')
  }
  const snap = async (name: string) => {
    await page.evaluate(() => document.fonts.ready)
    // Let the longest entrance animation settle before recording the reference frame.
    if (mobile) {
      // React Native Animated uses Date.now(). Advance it deterministically while browser
      // frames paint so the saved videos show motion and screenshots show settled states.
      for (let frame = 0; frame < 16; frame++) {
        frameTime += 32
        await page.clock.setFixedTime(new Date(frameTime))
        await page.waitForTimeout(28)
      }
    } else await page.waitForTimeout(460)
    await page.mouse.move(0, 0)
    await page.screenshot({ path: info.outputPath(name + '.png'), fullPage: true })
    expect(errors).toEqual([])
  }
  return {
    go,
    signInEmployee,
    snap,
    changeShift: () => {
      current = { ...current, planned_start: '2026-12-17T09:15:00Z' }
    },
  }
}
