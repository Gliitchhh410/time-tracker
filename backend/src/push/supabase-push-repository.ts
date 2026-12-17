import type { SupabaseClient } from '@supabase/supabase-js'
import type { PushMessage, PushQueueRepository } from './dispatcher.js'

export class SupabasePushQueueRepository implements PushQueueRepository {
  constructor(private readonly admin: SupabaseClient) {}
  async enqueueDue(now: string) {
    const { error } = await this.admin.rpc('enqueue_due_push_notifications', { p_now: now })
    if (error) throw error
  }
  async claim(limit: number): Promise<PushMessage[]> {
    const { data, error } = await this.admin.rpc('claim_due_push_notifications', { p_limit: limit })
    if (error) throw error
    return data ?? []
  }
  async finish(id: number, sent: boolean) {
    const { error } = await this.admin.rpc('finish_push_notification', { p_id: id, p_sent: sent })
    if (error) throw error
  }
  async disableDevice(id: string) {
    const { error } = await this.admin
      .from('push_devices')
      .update({ shift_enabled: false, break_enabled: false })
      .eq('id', id)
    if (error) throw error
  }
}
