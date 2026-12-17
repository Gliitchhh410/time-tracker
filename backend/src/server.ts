import { buildApp, config } from './app.js'
import { registerApi } from './api.js'
import { clients, settings } from './supabase.js'
import { registerPushApi } from './push/api.js'
import { startPushDispatcher } from './push/index.js'

const { HOST, PORT, WEB_ORIGINS } = config.parse(process.env)
const app = buildApp(WEB_ORIGINS, true, process.env.EMPLOYEE_WEB_URL)
let stopPushDispatcher: (() => void) | undefined
if (process.env.SUPABASE_URL) {
  const env = settings.parse(process.env)
  registerApi(app, env, true)
  registerPushApi(app, env)
  if (process.env.PUSH_ENABLED === 'true')
    stopPushDispatcher = startPushDispatcher(clients(env).admin)
}
await app.listen({ host: HOST, port: PORT })
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopPushDispatcher?.()
    void app.close()
  })
}
