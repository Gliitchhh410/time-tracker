import assert from 'node:assert/strict'
import test from 'node:test'
import { buildApp } from '../src/app.js'
import { registerApi } from '../src/api.js'

const employeeId = '10000000-0000-4000-8000-000000000001'
const token = `e30.${Buffer.from(JSON.stringify({ app_metadata: { app_role: 'employee' } })).toString('base64url')}.fixture`

test('Fastify shift route uses offline Supabase fixtures and filters by Cairo calendar day', async (t) => {
  const originalFetch = globalThis.fetch
  const requested: URL[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    requested.push(url)
    if (url.pathname === '/auth/v1/user') {
      return Response.json({ id: employeeId, app_metadata: { app_role: 'employee' } })
    }
    if (url.pathname === '/rest/v1/profiles') {
      return Response.json({
        id: employeeId,
        name: 'Fixture Employee',
        role: 'employee',
        weekly_target_hours: 40,
        avatar_path: null,
      })
    }
    if (url.pathname === '/rest/v1/shifts') {
      return Response.json([
        {
          id: '20000000-0000-4000-8000-000000000001',
          user_id: employeeId,
          planned_start: '2026-12-15T22:30:00Z',
          planned_end: '2026-12-16T06:00:00Z',
          location: 'Cairo',
          cancelled_at: null,
        },
        {
          id: '20000000-0000-4000-8000-000000000002',
          user_id: employeeId,
          planned_start: '2026-12-16T22:30:00Z',
          planned_end: '2026-12-17T06:00:00Z',
          location: 'Cairo',
          cancelled_at: null,
        },
      ])
    }
    throw new Error(`Unexpected fixture request: ${init?.method ?? 'GET'} ${url}`)
  }) as typeof fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })

  const app = buildApp([])
  registerApi(app, {
    SUPABASE_URL: 'http://fixture.invalid',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
    SUPABASE_SECRET_KEY: 'fixture-secret',
    EMPLOYEE_WEB_URL: 'http://localhost:8081/',
    SUPABASE_RESET_REDIRECT_URL: 'timetracker://reset-password',
  })
  t.after(() => app.close())

  const response = await app.inject({
    url: '/shifts/my?from=2026-12-16&to=2026-12-17',
    headers: { authorization: `Bearer ${token}` },
  })
  assert.equal(response.statusCode, 200, response.body)
  assert.deepEqual(
    response.json().map((shift: { id: string }) => shift.id),
    ['20000000-0000-4000-8000-000000000001'],
  )
  assert.ok(requested.some((url) => url.pathname === '/rest/v1/shifts'))
})
