import assert from 'node:assert/strict'
import test from 'node:test'
import { buildApp, config } from '../src/app.js'
import { apiError, routes } from '../src/contracts.js'

test('base server validates health, CORS, email redirects and errors before API registration', async (t) => {
  const origin = 'http://localhost:5173'
  const app = buildApp([origin])
  t.after(() => app.close())
  const result = await app.inject({ url: '/health', headers: { origin } })
  const callback = await app.inject({ url: '/?next=https://example.org' })
  assert.equal(callback.statusCode, 302)
  assert.equal(callback.headers.location, 'http://localhost:8081/')
  const expired = await app.inject({ url: '/?error_code=otp_expired' })
  assert.equal(expired.headers.location, 'http://localhost:8081/?email_error=1')
  assert.deepEqual(result.json(), { status: 'ok' })
  assert.equal(result.headers['access-control-allow-origin'], origin)
  const other = await app.inject({ url: '/health', headers: { origin: 'https://example.org' } })
  assert.equal(other.headers['access-control-allow-origin'], undefined)
  for (const [url, code] of [
    ['/health?x=y', 400],
    ['/auth/me', 404],
  ] as const) {
    const response = await app.inject({ url })
    assert.equal(response.statusCode, code)
    assert.equal(apiError.parse(response.json()).statusCode, code)
  }
  assert.equal(config.safeParse({ WEB_ORIGINS: '*' }).success, false)
  assert.equal(config.safeParse({}).success, true)
})

test('unique contracts reject client timestamps, role injection and blank corrections', () => {
  assert.equal(new Set(routes.map((r) => r.method + r.path)).size, 18)
  const body = (path: string) => routes.find((r) => r.path === path)!.body!
  assert.equal(
    body('/time-entries/clock-in').safeParse({ clock_in: new Date().toISOString() }).success,
    false,
  )
  const signup = { name: 'Sam', email: 'sam@example.com', password: 'example1' }
  assert.equal(body('/auth/register').safeParse(signup).success, true)
  assert.equal(body('/auth/register').safeParse({ ...signup, role: 'admin' }).success, false)
  const correction = { clock_in: '2026-12-16T09:00:00Z', clock_out: '2026-12-16T18:00:00Z' }
  assert.equal(
    body('/time-entries/:id').safeParse({ ...correction, correction_note: ' ' }).success,
    false,
  )
  assert.equal(
    body('/time-entries/:id').safeParse({
      ...correction,
      clock_out: correction.clock_in,
      correction_note: 'fix',
    }).success,
    false,
  )
  const shifts = routes.find((r) => r.path === '/shifts/my')!
  assert.equal(shifts.query!.safeParse({ from: '2026-12-17', to: '2026-12-16' }).success, false)
})
