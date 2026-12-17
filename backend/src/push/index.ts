import type { SupabaseClient } from '@supabase/supabase-js'
import { PushDispatcher, expoSender } from './dispatcher.js'
import { SupabasePushQueueRepository } from './supabase-push-repository.js'

export function startPushDispatcher(admin: SupabaseClient, intervalMs = 60_000, keepAlive = false) {
  const dispatcher = new PushDispatcher(new SupabasePushQueueRepository(admin), expoSender())
  let running = false
  const timer = setInterval(() => {
    if (running) return
    running = true
    void dispatcher
      .runOnce()
      .catch((error) => {
        console.error('Push dispatcher failed', error)
      })
      .finally(() => {
        running = false
      })
  }, intervalMs)
  if (!keepAlive) timer.unref()
  return () => clearInterval(timer)
}
