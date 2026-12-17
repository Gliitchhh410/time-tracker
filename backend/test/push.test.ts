import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import {
  expoSender,
  PushDispatcher,
  type PushMessage,
  type PushQueueRepository,
} from '../src/push/dispatcher.js'

class FakeQueue implements PushQueueRepository {
  outbox = new Map<number, PushMessage & { status: string }>()
  disabled: string[] = []
  async enqueueDue() {
    const message = {
      id: 1,
      device_id: 'device-1',
      expo_push_token: 'ExpoPushToken[fixture]',
      title: 'Shift',
      body: 'Soon',
      data: {},
      status: 'queued',
    }
    if (
      ![...this.outbox.values()].some(
        (row) => row.device_id === message.device_id && row.title === message.title,
      )
    )
      this.outbox.set(message.id, message)
  }
  async claim() {
    const due = [...this.outbox.values()].filter((row) => row.status === 'queued')
    due.forEach((row) => {
      row.status = 'sending'
    })
    return due
  }
  async finish(id: number, sent: boolean) {
    this.outbox.get(id)!.status = sent ? 'sent' : 'queued'
  }
  async disableDevice(id: string) {
    this.disabled.push(id)
  }
}

test('dispatcher sends an idempotently queued reminder once and records successful delivery', async () => {
  const queue = new FakeQueue()
  const payloads: unknown[] = []
  const dispatcher = new PushDispatcher(
    queue,
    async (messages) => {
      payloads.push(messages)
      return { data: messages.map(() => ({ status: 'ok' })) }
    },
    () => '2026-12-17T10:00:00Z',
  )
  assert.equal(await dispatcher.runOnce(), 1)
  assert.equal(await dispatcher.runOnce(), 0)
  assert.equal(payloads.length, 1)
  assert.equal(queue.outbox.get(1)?.status, 'sent')
})

test('Expo sender can be tested with a fake transport and never needs a real push', async () => {
  let requestBody = ''
  const sender = expoSender(async (_input, init) => {
    requestBody = String(init?.body)
    return Response.json({ data: [{ status: 'ok' }] })
  }, 'https://expo.invalid/fake')
  const result = await sender([
    {
      expo_push_token: 'ExpoPushToken[fixture]',
      title: 'Break',
      body: 'Time',
      data: { type: 'break' },
    },
  ])
  assert.equal(result.data?.[0]?.status, 'ok')
  assert.deepEqual(JSON.parse(requestBody), [
    {
      to: 'ExpoPushToken[fixture]',
      title: 'Break',
      body: 'Time',
      data: { type: 'break' },
      sound: 'default',
    },
  ])
})

test('push migration applies to an offline PostgreSQL fixture and defines unique outbox/RPCs', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin;
      create table public.profiles(id uuid primary key);
      create table public.shifts(id uuid primary key,user_id uuid,planned_start timestamptz,planned_end timestamptz,cancelled_at timestamptz);
      create table public.break_rules(min_work_minutes integer,required_break_minutes integer);
      create table public.time_entries(id uuid primary key,user_id uuid,clock_in timestamptz,clock_out timestamptz);
      create table public.breaks(id uuid primary key,time_entry_id uuid,start_at timestamptz,end_at timestamptz);
    `)
    const sql = await readFile(
      resolve('supabase/migrations/202612170001_push_reminders.sql'),
      'utf8',
    )
    await db.exec(sql)
    const user = '10000000-0000-4000-8000-000000000001'
    const shift = '20000000-0000-4000-8000-000000000001'
    await db.query('insert into public.profiles(id) values ($1)', [user])
    await db.query(
      "select public.register_push_device($1,'ExpoPushToken[fixture]','ios',true,false)",
      [user],
    )
    await db.query(
      "insert into public.shifts(id,user_id,planned_start,planned_end) values ($1,$2,now()+interval '10 minutes',now()+interval '8 hours')",
      [shift, user],
    )
    await db.query('select public.enqueue_due_push_notifications(now())')
    await db.query('select public.enqueue_due_push_notifications(now())')
    const queued = await db.query<{ count: number }>(
      'select count(*)::int count from public.push_outbox where event_key=$1',
      [`shift:${shift}`],
    )
    assert.equal(queued.rows[0]?.count, 1)
    const claimed = await db.query<{ id: number; expo_push_token: string }>(
      'select * from public.claim_due_push_notifications(10)',
    )
    assert.equal(claimed.rows.length, 1)
    assert.equal(claimed.rows[0]?.expo_push_token, 'ExpoPushToken[fixture]')
    assert.equal(
      (await db.query('select * from public.claim_due_push_notifications(10)')).rows.length,
      0,
    )
    await db.query('select public.finish_push_notification($1,true)', [claimed.rows[0]!.id])
    assert.equal(
      (await db.query('select * from public.claim_due_push_notifications(10)')).rows.length,
      0,
    )
    // A short break does not satisfy a longer rule. A running break suppresses delivery.
    const entry = '30000000-0000-4000-8000-000000000001'
    await db.query(
      "select public.register_push_device($1,'ExpoPushToken[fixture]','ios',true,true)",
      [user],
    )
    await db.query('insert into public.break_rules values (360,30)')
    await db.query("insert into public.time_entries values ($1,$2,now()-interval '7 hours',null)", [
      entry,
      user,
    ])
    await db.query(
      "insert into public.breaks values (gen_random_uuid(),$1,now()-interval '5 minutes',null)",
      [entry],
    )
    const enqueue = async () =>
      (await db.query<{ n: number }>('select public.enqueue_due_push_notifications(now()) as n'))
        .rows[0]?.n
    assert.equal(await enqueue(), 0)
    await db.query('update public.breaks set end_at=now()')
    assert.equal(await enqueue(), 1)
    assert.equal(await enqueue(), 0)
    await db.query('update public.push_devices set break_enabled=false')
    const claim = async () =>
      (await db.query('select * from public.claim_due_push_notifications(10)')).rows.length
    assert.equal(await claim(), 0)
    await db.query('update public.push_devices set break_enabled=true')
    assert.equal(await claim(), 1)
    await db.query("update public.push_outbox set status='queued' where status='sending'")
    await db.query('update public.time_entries set clock_out=now()')
    assert.equal(await claim(), 0)
    const unique = await db.query<{ indexdef: string }>(
      "select indexdef from pg_indexes where tablename='push_outbox' and indexdef like '%UNIQUE%'",
    )
    assert.ok(
      unique.rows.some(
        (row) => row.indexdef.includes('device_id') && row.indexdef.includes('event_key'),
      ),
    )
    const routines = await db.query<{ proname: string }>(
      "select proname from pg_proc where proname like '%push%'",
    )
    assert.ok(routines.rows.some((row) => row.proname === 'claim_due_push_notifications'))
    assert.ok(routines.rows.some((row) => row.proname === 'register_push_device'))
  } finally {
    await db.close()
  }
})
