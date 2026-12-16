import Fastify from 'fastify'
import cors from '@fastify/cors'
import { STATUS_CODES } from 'node:http'
import { z } from 'zod'

export const config = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  WEB_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8081')
    .transform(value => value.split(',').map(origin => origin.trim()))
    .pipe(z.array(z.url({ protocol: /^https?$/ }).refine(value => URL.parse(value)?.origin === value))),
})

export function buildApp(origins: string[], logger = false) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 })
  app.register(cors, { origin: origins, methods: ['GET', 'POST', 'PATCH'] })

  app.setErrorHandler((err, _, reply) => {
    const code = err instanceof Error && 'statusCode' in err ? err.statusCode : undefined
    const statusCode = typeof code === 'number' && Number.isInteger(code) && code >= 400 && code < 600
      ? code : 500
    const error = STATUS_CODES[statusCode] ?? 'Error'
    if (statusCode >= 500) reply.log.error({ err }, 'Request failed')
    return reply.code(statusCode).send({ statusCode, error, message: error })
  })
  app.setNotFoundHandler((_, reply) =>
    reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Route not found' }))

  app.get('/health', async (request, reply) => {
    if (!z.strictObject({}).safeParse(request.query).success) {
      return reply.code(400).send({ statusCode: 400, error: 'Bad Request', message: 'Unexpected query parameters' })
    }
    return { status: 'ok' }
  })
  return app
}
