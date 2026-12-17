import assert from 'node:assert/strict'
import test from 'node:test'
import { buildApp } from '../src/app.js'
import { registerPokes } from '../src/push/pokes.js'
import { clients, settings } from '../src/supabase.js'

test('only staff can poke an eligible employee and only their opted-in devices receive it', async (t) => {
  const id = '10000000-0000-4000-8000-000000000001'
  const requester = '20000000-0000-4000-8000-000000000002'
  let role = 'employee'
  let registered = false
  let delivered = 0
  const original = globalThis.fetch
  t.after(() => {
    globalThis.fetch = original
  })
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.pathname === '/auth/v1/user')
      return Response.json({ id: requester, app_metadata: { app_role: role } })
    if (url.pathname === '/rest/v1/profiles') {
      const selected = url.searchParams.get('id') === 'eq.' + id
      return Response.json({ id: selected ? id : requester, role: selected ? 'employee' : role })
    }
    assert.equal(url.pathname, '/rest/v1/push_devices')
    assert.equal(url.searchParams.get('user_id'), 'eq.' + id)
    assert.equal(url.searchParams.get('or'), '(shift_enabled.eq.true,break_enabled.eq.true)')
    return Response.json(registered ? [{ expo_push_token: 'fixture' }] : [])
  }
  const app = buildApp([])
  t.after(() => app.close())
  registerPokes(
    app,
    clients(
      settings.parse({
        SUPABASE_URL: 'https://fixture.invalid',
        SUPABASE_PUBLISHABLE_KEY: 'public',
        SUPABASE_SECRET_KEY: 'private',
      }),
    ),
    async (messages) => {
      assert.deepEqual(
        messages.map((m) => m.expo_push_token),
        ['fixture'],
      )
      delivered++
      return { data: [{ status: 'ok' }] }
    },
  )
  const poke = async (employee_id: string) => {
    const claim = Buffer.from(JSON.stringify({ app_metadata: { app_role: role } })).toString(
      'base64url',
    )
    return (
      await app.inject({
        method: 'POST',
        url: '/push/poke',
        headers: { authorization: 'Bearer e30.' + claim + '.fixture' },
        payload: { employee_id },
      })
    ).statusCode
  }
  assert.equal(await poke(id), 403)
  role = 'manager'
  assert.equal(await poke('invalid'), 400)
  assert.equal(await poke(requester), 400)
  assert.equal(await poke(id), 409)
  registered = true
  assert.equal(await poke(id), 200)
  assert.equal(await poke(id), 429)
  assert.equal(delivered, 1)
})
