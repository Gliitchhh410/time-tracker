import { clients, settings } from '../supabase.js'
import { startPushDispatcher } from './index.js'

// Standalone alternative for deployments that run the API and queue separately.
const { admin } = clients(settings.parse(process.env))
const stop = startPushDispatcher(admin, 60_000, true)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop)
