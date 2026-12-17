import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import type { Clients } from './supabase.js'
import { fail } from './errors.js'

// Only invalidations cross the private channel. The manager still reads rows through RLS.
export function registerAttendanceFeed(
  app: FastifyInstance,
  { admin, identify }: Pick<Clients, 'admin' | 'identify'>,
) {
  const events = new EventEmitter().setMaxListeners(0)
  const refresh = () => events.emit('refresh')
  let connected = false
  const channel = admin.channel('time-tracker:attendance', {
    config: { private: true, broadcast: { self: true, ack: true } },
  })
  channel.on('broadcast', { event: 'refresh' }, refresh).subscribe((status) => {
    connected = status === 'SUBSCRIBED'
    if (connected) refresh()
  })
  app.addHook('preClose', async () => {
    events.emit('stop')
    await admin.removeChannel(channel)
  })
  app.get('/attendance/events', async (req, reply) => {
    z.strictObject({}).parse(req.query)
    const { profile, token } = await identify(req.headers.authorization)
    if (profile.role === 'employee') fail(403, 'Staff access required.')
    const { exp } = z
      .object({ exp: z.number() })
      .parse(JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()))
    const stream = new PassThrough()
    const stop = () => stream.end()
    const send = (line: string) => {
      if (!stream.write(line)) stop()
    }
    const notify = () => send('data: refresh\n\n')
    const heartbeat = setInterval(() => send(': ping\n\n'), 15000)
    const expiry = setTimeout(stop, Math.max(0, Math.min(300000, exp * 1000 - Date.now())))
    events.on('refresh', notify)
    events.on('stop', stop)
    stream.once('close', () => {
      clearInterval(heartbeat)
      clearTimeout(expiry)
      events.off('refresh', notify)
      events.off('stop', stop)
    })
    reply.raw.once('close', () => stream.destroy())
    send(': ready\n\n')
    return reply
      .type('text/event-stream')
      .header('Cache-Control', 'no-cache, no-transform')
      .header('X-Accel-Buffering', 'no')
      .send(stream)
  })
  return () => {
    if (!connected) {
      refresh()
      return
    }
    void channel
      .send({ type: 'broadcast', event: 'refresh', payload: {} })
      .then((status) => {
        if (status !== 'ok') refresh()
      })
      .catch(refresh)
  }
}
