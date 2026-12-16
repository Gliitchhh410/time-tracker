import { buildApp, config } from './app.js'

const { HOST, PORT, WEB_ORIGINS } = config.parse(process.env)
const app = buildApp(WEB_ORIGINS, true)
await app.listen({ host: HOST, port: PORT })
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { void app.close() })
}
