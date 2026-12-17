import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

test('Phase 1 schema provisions identities, enforces constraints, and scopes RLS', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create schema auth;
      create table auth.users (
        id uuid primary key default gen_random_uuid(), email text,
        raw_user_meta_data jsonb default '{}'::jsonb,
        raw_app_meta_data jsonb default '{}'::jsonb
      );
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create function auth.jwt() returns jsonb language sql stable as $$
        select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
      $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid(), auth.jwt() to authenticated;
    `)
    const migration = await readFile(
      resolve('supabase/migrations/202612160001_phase1_schema.sql'),
      'utf8',
    )
    await db.exec(migration)
    const verification = await readFile(resolve('supabase/verification/phase1_schema.sql'), 'utf8')
    await db.exec(verification)

    const alice = '10000000-0000-4000-8000-000000000001'
    const bob = '10000000-0000-4000-8000-000000000002'
    const shiftA = '20000000-0000-4000-8000-000000000001'
    const shiftB = '20000000-0000-4000-8000-000000000002'
    await db.query(
      `insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
      ($1,'alice@example.test','{"name":"Alice"}','{"app_role":"admin"}'),
      ($2,'bob@example.test','{"name":"Bob","role":"manager"}','{"app_role":"manager"}')`,
      [alice, bob],
    )
    const provisioned = await db.query<{ role: string; app_role: string; name: string }>(
      `
      select p.role, u.raw_app_meta_data->>'app_role' app_role, p.name
      from public.profiles p join auth.users u on u.id=p.id where p.id=$1`,
      [alice],
    )
    assert.deepEqual(provisioned.rows[0], { role: 'employee', app_role: 'employee', name: 'Alice' })

    await db.query(
      `insert into public.shifts(id,user_id,planned_start,planned_end,location) values
      ($1,$3,'2026-12-16 08:00Z','2026-12-16 16:00Z','A'),
      ($2,$4,'2026-12-16 08:00Z','2026-12-16 16:00Z','B')`,
      [shiftA, shiftB, alice, bob],
    )
    await db.query(
      `insert into public.time_entries(id,user_id,shift_id,clock_in) values
      ('30000000-0000-4000-8000-000000000001',$1,$3,'2026-12-16 08:00Z'),
      ('30000000-0000-4000-8000-000000000002',$2,$4,'2026-12-16 08:00Z')`,
      [alice, bob, shiftA, shiftB],
    )
    await db.exec(`insert into public.breaks(time_entry_id,start_at,end_at)
      select id, clock_in + interval '1 hour', clock_in + interval '90 minutes' from public.time_entries`)
    await assert.rejects(db.query('update public.shifts set planned_end = planned_start'), {
      code: '23514',
    })
    await assert.rejects(
      db.query("update public.time_entries set clock_out = clock_in - interval '1 second'"),
      { code: '23514' },
    )
    await assert.rejects(
      db.query("update public.breaks set end_at = start_at - interval '1 second'"),
      { code: '23514' },
    )
    await db.exec('set role anon')
    await assert.rejects(db.query('select * from public.profiles'), { code: '42501' })
    await db.exec('reset role')

    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);
      select set_config('request.jwt.claims','{"sub":"${alice}","app_metadata":{"app_role":"employee"}}',false);`)
    const own = await db.query<{ id: string }>('select id from public.profiles order by id')
    assert.deepEqual(
      own.rows.map((row) => row.id),
      [alice],
    )
    const ownEntries = await db.query<{ user_id: string }>(
      'select user_id from public.time_entries order by user_id',
    )
    assert.deepEqual(
      ownEntries.rows.map((row) => row.user_id),
      [alice],
    )
    assert.deepEqual((await db.query('select id from public.shifts')).rows, [{ id: shiftA }])
    assert.deepEqual((await db.query('select time_entry_id from public.breaks')).rows, [
      { time_entry_id: '30000000-0000-4000-8000-000000000001' },
    ])
    await assert.rejects(db.query(`update public.profiles set role='admin' where id='${alice}'`), {
      code: '42501',
    })
    await assert.rejects(db.query(`delete from public.shifts where id='${shiftA}'`), {
      code: '42501',
    })
    await assert.rejects(
      db.query(`insert into public.time_entries(user_id,shift_id) values ($1,$2)`, [alice, shiftA]),
      { code: '42501' },
    )
    await db.exec('reset role')

    // The first Alice entry is still open here, so another open entry must fail.
    await assert.rejects(
      db.query(
        `insert into public.time_entries(user_id,shift_id,clock_in) values ('${alice}','${shiftA}','2026-12-16 09:00Z')`,
      ),
      (error: { code?: string }) => error.code === '23505',
    )

    await db.exec(
      `update auth.users set raw_app_meta_data='{"app_role":"manager"}' where id='${alice}'`,
    )
    assert.equal(
      (await db.query<{ role: string }>('select role from public.profiles where id=$1', [alice]))
        .rows[0]?.role,
      'manager',
    )
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);
      select set_config('request.jwt.claims','{"sub":"${alice}","app_metadata":{"app_role":"manager"}}',false);`)
    assert.equal(
      (await db.query<{ n: number }>('select count(*)::int n from public.profiles')).rows[0]?.n,
      2,
    )
    assert.equal(
      (await db.query<{ n: number }>('select count(*)::int n from public.time_entries')).rows[0]?.n,
      2,
    )
    await db.exec('reset role')

    await assert.rejects(
      db.query(
        `insert into public.time_entries(user_id,shift_id,clock_in,clock_out) values ('${alice}','${shiftB}','2026-12-16 09:00Z','2026-12-16 10:00Z')`,
      ),
      (error: { code?: string }) => error.code === '23503',
    )
    await db.query(
      `update public.time_entries set clock_out='2026-12-16 16:00Z' where user_id=$1`,
      [alice],
    )
    const closed = (
      await db.query<{ id: string }>('select id from public.time_entries where user_id=$1', [alice])
    ).rows[0]!.id
    await db.query(
      `insert into public.time_entries(user_id,shift_id,clock_in) values ($1,$2,'2026-12-17 08:00Z')`,
      [alice, shiftA],
    )
    await assert.rejects(
      db.query(
        `insert into public.breaks(time_entry_id,start_at) values ($1,'2026-12-16 10:00Z'),($1,'2026-12-16 11:00Z')`,
        [closed],
      ),
      (error: { code?: string }) => error.code === '23505',
    )
    await assert.rejects(
      db.query(`update public.time_entries set status='corrected' where id=$1`, [closed]),
      (error: { code?: string }) => error.code === '23514',
    )
    await db.query(
      `update public.time_entries set status='corrected',corrected_by=$2,correction_note='Fixed hours',clock_out='2026-12-16 16:00Z' where id=$1`,
      [closed, bob],
    )
    await db.query(`update public.time_entries set status='approved' where id=$1`, [closed])
    const correctedApproved = (
      await db.query<{ status: string; corrected_by: string; correction_note: string }>(
        'select status,corrected_by,correction_note from public.time_entries where id=$1',
        [closed],
      )
    ).rows[0]
    assert.deepEqual(correctedApproved, {
      status: 'approved',
      corrected_by: bob,
      correction_note: 'Fixed hours',
    })
  } finally {
    await db.close()
  }
})
