import { fail } from './errors.js'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Profile } from './hours.js'
import { z } from 'zod'
export const settings = z.object({
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  EMPLOYEE_WEB_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:8081/'),
  SUPABASE_RESET_REDIRECT_URL: z.url().default('timetracker://reset-password'),
})
export type Settings = z.infer<typeof settings>
export function data<T>(result: {
  data: T | null
  error: { code?: string; message: string } | null
}): NonNullable<T> {
  if (result.error) {
    const code = result.error.code
    if (code === '23505') fail(409, 'This action has already been recorded.')
    if (code === '23514' || code === '23503')
      fail(400, 'Check the selected employee, shift and time range.')
    if (code === '42501') fail(403, 'Access denied.')
    if (code === 'PGRST116') fail(409, 'The record changed. Refresh and try again.')
    fail(502, 'The data service could not complete this request.')
  }
  if (result.data == null) fail(404, 'Record not found.')
  return result.data
}
export function clients(env: Settings) {
  const options = {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }
  const client = (jwt?: string) =>
    createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      ...options,
      global: jwt ? { headers: { Authorization: 'Bearer ' + jwt } } : undefined,
    })
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, options)
  async function identify(authorization?: string) {
    const token = authorization?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) fail(401, 'Please sign in.')
    const auth = await client().auth.getUser(token)
    if (auth.error || !auth.data.user) fail(401, 'Session expired. Please sign in again.')
    const user = auth.data.user
    const db = client(token)
    const profile = await getProfile(db, user.id)
    const claim = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()).app_metadata
      ?.app_role
    if (profile.role !== claim || user.app_metadata.app_role !== claim)
      fail(401, 'Your permissions changed. Please sign in again.')
    return { db, profile, token }
  }
  return { client, admin, identify }
}
export const profileFields = 'id,name,role,weekly_target_hours,avatar_path'
export async function getProfile(db: SupabaseClient, id: string): Promise<Profile> {
  return data(await db.from('profiles').select(profileFields).eq('id', id).single())
}
export async function signedProfile(admin: SupabaseClient, profile: Profile) {
  if (!profile.avatar_path) return profile
  if (!profile.avatar_path.startsWith(profile.id + '/')) return { ...profile, avatar_path: null }
  const result = await admin.storage.from('avatars').createSignedUrl(profile.avatar_path, 3600)
  return { ...profile, avatar_path: result.data?.signedUrl ?? null }
}
export type Clients = ReturnType<typeof clients>
export type Session = Awaited<ReturnType<Clients['identify']>>
