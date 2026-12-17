import assert from 'node:assert/strict'
import test from 'node:test'
import { KeyedLock } from '../src/keyed-lock.js'

test('keyed lock serializes same employee while allowing unrelated employees concurrently', async () => {
  const lock = new KeyedLock()
  const events: string[] = []
  let release!: () => void
  const blocked = new Promise<void>((resolve) => {
    release = resolve
  })
  const first = lock.run('employee-a', async () => {
    events.push('a-start')
    await blocked
    events.push('a-end')
  })
  const second = lock.run('employee-a', async () => {
    events.push('a-second')
  })
  await lock.run('employee-b', async () => {
    events.push('b')
  })
  assert.deepEqual(events, ['a-start', 'b'])
  release()
  await Promise.all([first, second])
  assert.deepEqual(events, ['a-start', 'b', 'a-end', 'a-second'])
})
