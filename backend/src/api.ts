import { registerAttendanceFeed } from './attendance-feed.js'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { avatarSchema, resetSchema, routes } from './contracts.js'
import { clients, data, signedProfile, type Settings } from './supabase.js'
import { fail } from './errors.js'
import { dispatch } from './http/dispatch.js'
import { SupabaseRegisterRepository } from './repositories/register.js'

const credentials = z.strictObject({ email: z.email(), password: z.string().min(1).max(128) })
const empty = z.strictObject({})
export function registerApi(app: FastifyInstance, env: Settings, live = false) {
  const { client, identify, admin } = clients(env)
  const notify = live ? registerAttendanceFeed(app, { admin, identify }) : undefined
  app.get('/employees', async (req) => {
    empty.parse(req.query)
    const session = await identify(req.headers.authorization)
    if (session.profile.role === 'employee') fail(403, 'Staff access required.')
    return new SupabaseRegisterRepository(session.db).employees()
  })
  app.post('/auth/avatar', { bodyLimit: 3000000 }, async (req) => {
    empty.parse(req.query)
    const { profile } = await identify(req.headers.authorization)
    const { image, mime_type } = avatarSchema.parse(req.body)
    const bytes = Buffer.from(image, 'base64')
    const signature = mime_type === 'image/jpeg' ? 'ffd8ff' : '89504e470d0a1a0a'
    if (
      bytes.length > 2097152 ||
      !bytes.subarray(0, signature.length / 2).equals(Buffer.from(signature, 'hex'))
    )
      fail(400, 'Choose a PNG or JPEG up to 2 MB.')
    const path = profile.id + '/' + crypto.randomUUID()
    const bucket = admin.storage.from('avatars')
    data(await bucket.upload(path, bytes, { contentType: mime_type }))
    data(
      await admin
        .from('profiles')
        .update({ avatar_path: path })
        .eq('id', profile.id)
        .select('id')
        .single(),
    )
    if (profile.avatar_path?.startsWith(profile.id + '/'))
      await bucket.remove([profile.avatar_path])
    return signedProfile(admin, { ...profile, avatar_path: path })
  })
  app.post('/auth/reset-password', async (req) => {
    empty.parse(req.query)
    const { password } = resetSchema.parse(req.body)
    const { token } = await identify(req.headers.authorization)
    const response = await fetch(env.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user', {
      method: 'PUT',
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password }),
    })
    if (!response.ok)
      fail(400, 'Could not change the password. Use a different password or request a fresh link.')
    return { message: 'Password updated.' }
  })
  for (const route of routes) {
    const { method, path, access } = route
    app.route({
      method,
      url: path,
      async handler(req) {
        const query = (route.query ?? empty).parse(req.query)
        const params = (route.params ?? empty).parse(req.params)
        const input = (route.body ?? empty).parse(req.body ?? {})
        if (access === 'public') {
          const auth = client().auth
          if (path === '/auth/register') {
            const result = await auth.signUp({
              email: z.email().parse(input.email),
              password: z.string().parse(input.password),
              options: { data: { name: input.name }, emailRedirectTo: env.EMPLOYEE_WEB_URL },
            })
            if (result.error) fail(400, result.error.message)
            return { message: 'Check your inbox to finish registration.' }
          }
          if (path === '/auth/forgot-password') {
            const result = await auth.resetPasswordForEmail(z.email().parse(input.email), {
              redirectTo: env.SUPABASE_RESET_REDIRECT_URL,
            })
            if (result.error) fail(400, 'Could not send the reset email. Please try later.')
            return { message: 'If the account exists, check your inbox.' }
          }
          const result = await auth.signInWithPassword(credentials.parse(input))
          if (result.error || !result.data.session)
            fail(401, 'Check your email, password and email verification.')
          const { access_token, expires_at } = result.data.session
          const session = await identify('Bearer ' + access_token)
          return route.response.parse({
            access_token,
            expires_at,
            profile: await signedProfile(admin, session.profile),
          })
        }
        const session = await identify(req.headers.authorization)
        if (
          (access === 'staff' && session.profile.role === 'employee') ||
          (access === 'employee' && session.profile.role !== 'employee')
        )
          fail(403, 'This action is unavailable for your account.')
        const result =
          path === '/auth/me'
            ? await signedProfile(admin, session.profile)
            : await dispatch(method, path, query, params.id, input, session, admin)
        const parsed = route.response.safeParse(result)
        if (!parsed.success) {
          req.log.error(
            { fields: parsed.error.issues.map((i) => i.path) },
            'Response contract mismatch',
          )
          fail(500, 'Unexpected data. Refresh and try again.')
        }
        if (method !== 'GET' && (path.startsWith('/time-entries') || path.startsWith('/breaks')))
          notify?.()
        return parsed.data
      },
    })
  }
}
