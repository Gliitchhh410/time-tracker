import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { apiError, routes, auxiliaryRoutes } from './contracts.js'

const schema = (type: z.ZodType) => z.toJSONSchema(type, {})
const json = (type: z.ZodType) => ({ 'application/json': { schema: schema(type) } })
const paths: Record<string, Record<string, unknown>> = {}
for (const route of [...routes, ...auxiliaryRoutes]) {
  const path = route.path.replace(':id', '{id}')
  const parameters = (['params', 'query'] as const).flatMap((key) =>
    Object.entries(route[key]?.shape ?? {}).map(([name, type]) => ({
      name,
      in: key === 'params' ? 'path' : 'query',
      required: !type.safeParse(undefined).success,
      schema: schema(type),
    })),
  )
  paths[path] ??= {}
  paths[path][route.method.toLowerCase()] = {
    tags: [route.path.split('/')[1]],
    'x-access': route.access,
    security: route.access === 'public' ? [] : [{ bearerAuth: [] }],
    parameters,
    requestBody: route.body && { required: true, content: json(route.body) },
    responses: {
      '200': { description: 'Success', content: json(route.response) },
      default: { description: 'Request failed', content: json(apiError) },
    },
  }
}
paths['/attendance/events'] = {
  get: {
    tags: ['attendance'],
    'x-access': 'staff',
    security: [{ bearerAuth: [] }],
    responses: {
      '200': {
        description: 'Signals a manager to refresh attendance after a change.',
        content: { 'text/event-stream': { schema: { type: 'string' } } },
      },
      default: { description: 'Request failed', content: json(apiError) },
    },
  },
}
writeFileSync(
  'docs/openapi.json',
  JSON.stringify(
    {
      openapi: '3.1.0',
      info: {
        title: 'Time Tracker',
        version: '0.2.0',
        description:
          'The 18 assessment operations plus employee lookup, avatar upload, password reset, attendance events, device preferences and health. Protected routes require a Supabase user access token.',
      },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
      paths,
    },
    null,
    2,
  ) + '\n',
)
