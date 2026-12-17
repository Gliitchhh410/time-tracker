import { PassThrough } from 'node:stream'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { pokeSchema } from '../contracts.js'
import { fail } from '../errors.js'
import { getProfile, type Clients } from '../supabase.js'
import { expoSender } from './dispatcher.js'

const empty = z.strictObject({})
const message = 'Your manager would like you to check in.'

export function registerPokes(
  app: FastifyInstance,
  { identify, admin }: Pick<Clients, 'identify' | 'admin'>,
  send = expoSender(),
) {
  const streams = new Map<string, Set<PassThrough>>()
  const pending = new Set<string>()
  app.addHook('preClose', async () => {
    for (const clients of streams.values()) for (const stream of clients) stream.destroy()
  })

  // A signed-in web tab can receive a poke without registering a native push token.
  app.get('/push/events', async (req, reply) => {
    empty.parse(req.query)
    const { profile, token } = await identify(req.headers.authorization)
    if (profile.role !== 'employee') fail(403, 'Employee access required.')
    const { exp } = z
      .object({ exp: z.number() })
      .parse(JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()))
    const stream = new PassThrough()
    const clients = streams.get(profile.id) ?? new Set<PassThrough>()
    streams.set(profile.id, clients)
    clients.add(stream)
    const expire = setTimeout(() => stream.end(), Math.min(300000, exp * 1000 - Date.now()))
    const heartbeat = setInterval(() => {
      if (!stream.write(': ping\n\n')) stream.destroy()
    }, 15000)
    stream.once('close', () => {
      clearInterval(heartbeat)
      clearTimeout(expire)
      clients.delete(stream)
      if (!clients.size) streams.delete(profile.id)
    })
    reply.raw.once('close', () => stream.destroy())
    stream.write(': ready\n\n')
    return reply
      .type('text/event-stream')
      .header('Cache-Control', 'no-store')
      .header('X-Accel-Buffering', 'no')
      .send(stream)
  })

  app.post('/push/poke', async (req) => {
    empty.parse(req.query)
    const { profile, db } = await identify(req.headers.authorization)
    if (profile.role !== 'manager' && profile.role !== 'admin') fail(403, 'Staff access required.')
    const { employee_id: id } = pokeSchema.parse(req.body)
    const target = await getProfile(db, id)
    if (target.role !== 'employee') fail(400, 'Select an employee.')
    if (pending.has(id)) fail(429, 'Please wait a minute before poking this employee again.')
    pending.add(id)
    let accepted = false
    try {
      const { data, error } = await admin
        .from('push_devices')
        .select('expo_push_token')
        .eq('user_id', id)
        .or('shift_enabled.eq.true,break_enabled.eq.true')
      if (error) fail(502, 'Could not check notification settings.')
      for (const stream of streams.get(id) ?? []) {
        if (!stream.destroyed && !stream.writableEnded && stream.write('data: poke\n\n'))
          accepted = true
      }
      if (!data.length && !accepted)
        fail(
          409,
          'No device available. Ask the employee to open Time Tracker on the web or enable mobile reminders.',
        )
      for (let i = 0; i < data.length; i += 100) {
        const tickets = await send(
          data
            .slice(i, i + 100)
            .map(({ expo_push_token }) => ({
              expo_push_token,
              title: 'Time Tracker',
              body: message,
              data: { type: 'poke' },
            })),
        ).catch(() => null)
        if (tickets?.data?.some((ticket) => ticket.status === 'ok')) accepted = true
      }
      if (!accepted) fail(502, 'Could not send the poke. Try again later.')
      return { sent: true }
    } finally {
      if (accepted) setTimeout(() => pending.delete(id), 60000).unref()
      else pending.delete(id)
    }
  })
}
