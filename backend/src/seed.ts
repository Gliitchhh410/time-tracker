import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { writeFile } from 'node:fs/promises'
import { credentials, credentialsPath, ensureAccounts, exists, preflight } from './seed/accounts.js'
import { seedRecords } from './seed/attendance.js'

async function ensureBuckets(client: SupabaseClient) {
  const { data, error } = await client.storage.listBuckets()
  if (error) throw error
  for (const name of ['avatars', 'exports'])
    if (!data.some((bucket) => bucket.name === name)) {
      const result = await client.storage.createBucket(name, { public: false })
      if (result.error) throw result.error
    }
}
async function main() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in the environment.')
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const hadCredentialFile = await exists(credentialsPath)
  const data = await credentials()
  await preflight(client, data, hadCredentialFile)
  // Persist newly generated passwords before making any Auth changes so reruns can recover.
  await writeFile(credentialsPath, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' }).catch(
    async (error) => {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      await writeFile(credentialsPath, `${JSON.stringify(data, null, 2)}\n`)
    },
  )
  await ensureAccounts(client, data, hadCredentialFile)
  await writeFile(credentialsPath, `${JSON.stringify(data, null, 2)}\n`)
  await ensureBuckets(client)
  await seedRecords(client, data)
  console.log(
    'Seed complete: 5 employees, 1 manager, schedules, time records, and private Storage buckets.',
  )
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Seed failed')
  process.exitCode = 1
})
