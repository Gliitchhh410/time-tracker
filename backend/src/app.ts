import Fastify from 'fastify'
import cors from '@fastify/cors'
import { STATUS_CODES } from 'node:http'
import { z } from 'zod'
import { Failure } from './errors.js'

export const config = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  WEB_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:8081')
    .transform((value) => value.split(',').map((origin) => origin.trim()))
    .pipe(
      z.array(
        z.url({ protocol: /^https?$/ }).refine((value) => URL.parse(value)?.origin === value),
      ),
    ),
})

export function buildApp(
  origins: string[],
  logger = false,
  employeeUrl = 'http://localhost:8081/',
) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 })
  app.register(cors, { origin: origins, methods: ['GET', 'POST', 'PATCH'] })

  // Supabase can fall back to the project's Site URL. Browsers carry the
  // fragment through this redirect without exposing access tokens to Fastify.
  app.get('/', async (req, reply) => {
    const destination = new URL(employeeUrl)
    const query = z
      .object({ error: z.string().optional(), error_code: z.string().optional() })
      .parse(req.query)
    if (query.error || query.error_code) destination.searchParams.set('email_error', '1')
    return reply
      .header('Cache-Control', 'no-store')
      .header('Referrer-Policy', 'no-referrer')
      .redirect(destination.href)
  })

  app.setErrorHandler((err, _, reply) => {
    if (err instanceof z.ZodError) {
      const issue = err.issues[0]
      const message = [issue?.path.join('.'), issue?.message].filter(Boolean).join(' — ')
      return reply.code(400).send({ statusCode: 400, error: 'Bad Request', message })
    }
    const code = err instanceof Error && 'statusCode' in err ? err.statusCode : undefined
    const statusCode =
      typeof code === 'number' && Number.isInteger(code) && code >= 400 && code < 600 ? code : 500
    const error = STATUS_CODES[statusCode] ?? 'Error'
    if (statusCode >= 500) reply.log.error({ err }, 'Request failed')
    return reply
      .code(statusCode)
      .send({ statusCode, error, message: err instanceof Failure ? err.message : error })
  })
  app.setNotFoundHandler((_, reply) =>
    reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Route not found' }),
  )

  app.get('/health', async (request, reply) => {
    if (!z.strictObject({}).safeParse(request.query).success) {
      return reply
        .code(400)
        .send({ statusCode: 400, error: 'Bad Request', message: 'Unexpected query parameters' })
    }
    return { status: 'ok' }
  })
  return app
}
