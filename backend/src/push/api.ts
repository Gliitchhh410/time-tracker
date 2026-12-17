import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { clients, type Settings } from '../supabase.js'
import { fail } from '../errors.js'
import { registerPokes } from './pokes.js'

import { pushDeviceSchema as device, unregisterDeviceSchema as unregister } from '../contracts.js'
const empty = z.strictObject({})

/** Authenticated opt-in device registration; service-role writes stay server-side. */
export function registerPushApi(app: FastifyInstance, env: Settings) {
  const { identify, admin } = clients(env)
  registerPokes(app,{identify,admin})
  app.post('/push/devices', async (request) => {
    empty.parse(request.query)
    const { profile } = await identify(request.headers.authorization)
    if (profile.role !== 'employee') fail(403, 'Employee access required.')
    const input = device.parse(request.body)
    const result = await admin.rpc('register_push_device', {
      p_user_id: profile.id,
      p_token: input.expo_push_token,
      p_platform: input.platform,
      p_shift_enabled: input.shift_enabled,
      p_break_enabled: input.break_enabled,
    })
    if (result.error?.code === '23505')
      fail(409, 'This push token is registered to another account.')
    if (result.error) fail(502, 'Could not register push device.')
    return { registered: true }
  })
  app.post('/push/devices/unregister', async (request) => {
    empty.parse(request.query)
    const { profile } = await identify(request.headers.authorization)
    if (profile.role !== 'employee') fail(403, 'Employee access required.')
    const { expo_push_token } = unregister.parse(request.body)
    const result = await admin
      .from('push_devices')
      .delete()
      .eq('user_id', profile.id)
      .eq('expo_push_token', expo_push_token)
      .select('id')
    if (result.error) fail(502, 'Could not unregister push device.')
    return { registered: false }
  })
}
