import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { apiError, routes } from './contracts.js'

const schema = (type: z.ZodType) => z.toJSONSchema(type, {})
const json = (type: z.ZodType) => ({ 'application/json': { schema: schema(type) } })
const paths: Record<string, Record<string, unknown>> = {}
for (const route of routes) {
  const path = route.path.replace(':id', '{id}')
  const parameters = (['params', 'query'] as const).flatMap(key =>
    Object.entries(route[key]?.shape ?? {}).map(([name, type]) => ({
      name, in: key === 'params' ? 'path' : 'query',
      required: !type.safeParse(undefined).success, schema: schema(type),
    })))
  paths[path] ??= {}
  paths[path][route.method.toLowerCase()] = {
    tags: [route.path.split('/')[1]], 'x-access': route.access,
    security: route.access === 'public' ? [] : [{ bearerAuth: [] }],
    parameters, requestBody: route.body && { required: true, content: json(route.body) },
    responses: {
      '200': { description: 'Success', content: json(route.response) },
      default: { description: 'Request failed', content: json(apiError) },
    },
  }
}
writeFileSync('docs/openapi.json', JSON.stringify({
  openapi: '3.1.0',
  info: { title: 'Time Tracker • planned interfaces', version: '0.1.0',
    description: 'Design contract only. GET /health is the only live route in phase 1.' },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
}, null, 2) + '\n')
