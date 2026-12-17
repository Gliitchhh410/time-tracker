import type { SupabaseClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const credentialsPath = path.join(root, '.env.seed.json')
export const namespace = 'time-tracker-assessment-seed-v1:'
const accountSpecs = [
  {
    key: 'employee-1',
    name: 'Alex Morgan',
    email: 'alex.morgan@time-tracker-demo.example.com',
    role: 'employee',
  },
  {
    key: 'employee-2',
    name: 'Jordan Lee',
    email: 'jordan.lee@time-tracker-demo.example.com',
    role: 'employee',
  },
  {
    key: 'employee-3',
    name: 'Sam Rivera',
    email: 'sam.rivera@time-tracker-demo.example.com',
    role: 'employee',
  },
  {
    key: 'employee-4',
    name: 'Taylor Kim',
    email: 'taylor.kim@time-tracker-demo.example.com',
    role: 'employee',
  },
  {
    key: 'employee-5',
    name: 'Casey Patel',
    email: 'casey.patel@time-tracker-demo.example.com',
    role: 'employee',
  },
  {
    key: 'manager',
    name: 'Morgan Ellis',
    email: 'morgan.ellis@time-tracker-demo.example.com',
    role: 'manager',
  },
] as const

const credentialSchema = z.object({
  version: z.literal(1),
  accounts: z.array(
    z.object({
      key: z.string().min(1),
      name: z.string().min(1),
      email: z.email(),
      role: z.enum(['employee', 'manager']),
      password: z.string().min(1),
      id: z.uuid().optional(),
    }),
  ),
})
export type CredentialFile = z.infer<typeof credentialSchema>
const password = () => randomBytes(32).toString('base64url')
export async function credentials(): Promise<CredentialFile> {
  try {
    const parsed = credentialSchema.parse(JSON.parse(await readFile(credentialsPath, 'utf8')))
    for (const spec of accountSpecs)
      if (!parsed.accounts.some((a) => a.key === spec.key))
        parsed.accounts.push({ ...spec, password: password() })
    return parsed
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return { version: 1, accounts: accountSpecs.map((spec) => ({ ...spec, password: password() })) }
  }
}
export async function ensureAccounts(
  client: SupabaseClient,
  data: CredentialFile,
  hadCredentialFile: boolean,
) {
  const { data: listed, error } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (error) throw error
  const known = new Map(listed.users.map((user) => [user.email?.toLowerCase(), user]))
  if (!hadCredentialFile) {
    const preexisting = data.accounts.filter((account) => known.has(account.email.toLowerCase()))
    if (preexisting.length)
      throw new Error(
        'Seed accounts already exist but backend/.env.seed.json is missing; refusing to reset existing passwords. Restore the ignored credentials file or remove only disposable demo accounts manually.',
      )
  }
  for (const account of data.accounts) {
    let user = known.get(account.email.toLowerCase())
    if (user && user.id !== account.id && user.app_metadata.seed_key !== namespace + account.key)
      throw new Error('Account ownership could not be confirmed.')
    if (!user) {
      const created = await client.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: { name: account.name },
        app_metadata: { seed_key: namespace + account.key },
      })
      if (created.error) throw created.error
      user = created.data.user
      known.set(account.email.toLowerCase(), user)
    }
    const updated = await client.auth.admin.updateUserById(user.id, {
      app_metadata: { ...user.app_metadata, app_role: account.role },
    })
    if (updated.error) throw updated.error
    const profile = await client
      .from('profiles')
      .upsert(
        { id: user.id, name: account.name, role: account.role, weekly_target_hours: 40 },
        { onConflict: 'id' },
      )
    if (profile.error) throw profile.error
    account.id = user.id
  }
}
export async function exists(file: string) {
  try {
    await readFile(file)
    return true
  } catch {
    return false
  }
}
export async function preflight(client: SupabaseClient, data: CredentialFile, hadFile: boolean) {
  const { data: listed, error } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (error) throw error
  const known = new Map(listed.users.map((user) => [user.email?.toLowerCase(), user]))
  if (!hadFile && data.accounts.some((a) => known.has(a.email.toLowerCase()))) {
    throw new Error(
      'Demo accounts already exist but backend/.env.seed.json is missing; refusing to reset passwords. Restore the ignored credentials file.',
    )
  }
  if (hadFile) {
    const saved = credentialSchema.parse(JSON.parse(await readFile(credentialsPath, 'utf8')))
    const savedKeys = new Set(saved.accounts.map((account) => account.key))
    if (data.accounts.some((a) => !savedKeys.has(a.key) && known.has(a.email.toLowerCase()))) {
      throw new Error(
        'A demo account exists without a saved local password record; refusing to claim or reset its credentials. Restore the ignored credentials file.',
      )
    }
  }
}
