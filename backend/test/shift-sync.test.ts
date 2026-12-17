import assert from 'node:assert/strict'
import test from 'node:test'
import { buildApp } from '../src/app.js'
import { registerApi } from '../src/api.js'
import type { Shift } from '../../shared/api.js'

const employee = '10000000-0000-4000-8000-000000000001'
const manager = '10000000-0000-4000-8000-000000000002'
const shiftId = '20000000-0000-4000-8000-000000000001'
function bearer(role: 'employee' | 'manager') {
  const claims = JSON.stringify({ app_metadata: { app_role: role } })
  return 'Bearer e30.' + Buffer.from(claims).toString('base64url') + '.fixture'
}

test('a manager edit appears on the employee schedule and employees cannot change shifts', async (t) => {
  // Only replace the Supabase transport. Exercise the actual HTTP contracts and service logic.
  let row: Shift | null = null
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init)
    const url = new URL(req.url)
    const staff = req.headers.get('authorization') === bearer('manager')
    const role = staff ? 'manager' : 'employee'
    if (url.pathname === '/auth/v1/user')
      return Response.json({ id: staff ? manager : employee, app_metadata: { app_role: role } })
    if (url.pathname === '/rest/v1/profiles') {
      const isStaff = url.searchParams.get('id') === 'eq.' + manager
      return Response.json({
        id: isStaff ? manager : employee,
        name: 'Example',
        role: isStaff ? 'manager' : 'employee',
        avatar_path: null,
        weekly_target_hours: 40,
      })
    }
    if (url.pathname === '/rest/v1/time_entries') return Response.json([])
    assert.equal(url.pathname, '/rest/v1/shifts')
    if (req.method === 'POST') {
      row = { id: shiftId, cancelled_at: null, ...(await req.json()) }
      return Response.json(row)
    }
    if (req.method === 'PATCH') {
      assert.equal(url.searchParams.get('id'), 'eq.' + shiftId)
      row = { ...row, ...(await req.json()) }
      return Response.json(row)
    }
    if (url.searchParams.get('id') === 'eq.' + shiftId) return Response.json(row)
    return Response.json(row && !row.cancelled_at ? [row] : [])
  })
  const app = buildApp([])
  t.after(() => app.close())
  registerApi(app, {
    SUPABASE_URL: 'http://fixture.invalid',
    SUPABASE_PUBLISHABLE_KEY: 'test',
    SUPABASE_SECRET_KEY: 'test-admin',
    EMPLOYEE_WEB_URL: 'http://localhost:8081/',
    SUPABASE_RESET_REDIRECT_URL: 'timetracker://reset-password',
  })
  async function call(
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    role: 'employee' | 'manager',
    payload?: object,
    status = 200,
  ) {
    const res = await app.inject({
      method,
      url,
      headers: { authorization: bearer(role) },
      ...(payload ? { payload } : {}),
    })
    assert.equal(res.statusCode, status, res.body)
    return res.json()
  }
  const start = '2026-12-17T07:00:00Z'
  const edited = '2026-12-17T09:15:00Z'
  const path = '/shifts/' + shiftId
  const mine = () => call('GET', '/shifts/my?from=2026-12-17&to=2026-12-18', 'employee')
  await call('POST', '/shifts', 'manager', {
    user_id: employee,
    planned_start: start,
    planned_end: '2026-12-17T15:00:00Z',
    location: 'Office',
  })
  assert.equal((await mine())[0].planned_start, start)
  await call('PATCH', path, 'employee', { planned_start: edited }, 403)
  assert.equal((await mine())[0].planned_start, start)
  await call('PATCH', path, 'manager', { planned_start: edited })
  assert.equal((await mine())[0].planned_start, edited)
  await call('PATCH', path, 'manager', { cancel: true })
  assert.deepEqual(await mine(), [])
})
