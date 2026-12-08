// 20261208111609_koutsi_checkin_weekly.check.mjs — runs the "Miten meni? at most once a week" version of
// koutsi_queue_session_checkins (supabase/migrations/20261208111609_koutsi_checkin_weekly.sql) in PGlite on a
// small stub (koutsi_notify only records who would hear), then checks who is asked after a session that ended
// half an hour ago.
// PGlite is not a dependency of the repo, so this is not part of `npm run test:koutsi`. To run it:
//   (in an empty temp folder) npm i @electric-sql/pglite@0.3
//   PGLITE=<that folder>/node_modules/@electric-sql/pglite/dist/index.js node --test koutsi/web/sql/20261208111609_koutsi_checkin_weekly.check.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { PGlite } = await import(process.env.PGLITE || '@electric-sql/pglite');

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = await readFile(join(here, '../../../supabase/migrations/20261208111609_koutsi_checkin_weekly.sql'), 'utf8');

const COACH = '00000000-0000-4000-8000-0000000000a1';
const GROUP = '00000000-0000-4000-8000-00000000c001';
const SESSION = '00000000-0000-4000-8000-00000000d001';
const OLD_SESSION = '00000000-0000-4000-8000-00000000d002';
const P = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const FRESH = P(1); // nothing this week: asked
const ASKED_3D = P(2); // asked about a session 3 days ago: not asked
const ASKED_7D = P(3); // asked a week ago: asked again
const MOOD_5D = P(4); // told how it goes 5 days ago: not asked
const MOOD_8D = P(5); // told 8 days ago: asked
const ABSENT = P(6); // missed the session: not asked
const NOACC = P(7); // no account: not asked

const STUB = `
create schema if not exists auth;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$;
create table auth.users (id uuid primary key);
create table public.koutsi_groups (id uuid primary key, coach_id uuid not null, name text, duration_minutes integer);
create table public.koutsi_group_members (group_id uuid, student_id uuid, ended_at timestamptz, primary key (group_id, student_id));
create table public.koutsi_trainings (
  id uuid primary key default gen_random_uuid(), coach_id uuid not null, group_id uuid, student_id uuid,
  date date not null, time time not null, type text not null, logged_by text not null default 'coach',
  duration_minutes integer);
create table public.koutsi_training_absences (training_id uuid, student_id uuid, primary key (training_id, student_id));
create table public.koutsi_moods (id uuid primary key default gen_random_uuid(), student_id uuid not null, created_at timestamptz not null default now());
create table public.koutsi_session_checkin_log (
  training_id uuid not null references public.koutsi_trainings(id) on delete cascade,
  student_id uuid not null, session_date date not null, created_at timestamptz not null default now(),
  primary key (training_id, student_id));
create table public.heard (recipient uuid, kind text, title text, body text, link text);
create function public.koutsi_notify(p_recipient uuid, p_actor uuid, p_kind text, p_title text, p_body text, p_link text)
  returns void language sql as $$ insert into public.heard values (p_recipient, p_kind, p_title, p_body, p_link) $$;
create function public.koutsi_training_audience(p_training koutsi_trainings) returns setof uuid language sql stable set search_path to 'public' as $$
  select p_training.student_id where p_training.student_id is not null
  union
  select gm.student_id from koutsi_group_members gm
   where p_training.group_id is not null and gm.group_id = p_training.group_id and gm.ended_at is null;
$$;
`;

// A session that started an hour ago and lasted 30 minutes (so it ended 30 minutes ago), in Helsinki time.
const SEED = `
insert into auth.users values ('${FRESH}'), ('${ASKED_3D}'), ('${ASKED_7D}'), ('${MOOD_5D}'), ('${MOOD_8D}'), ('${ABSENT}');
insert into public.koutsi_groups values ('${GROUP}', '${COACH}', 'Ti aikuiset', 30);
insert into public.koutsi_group_members (group_id, student_id)
  select '${GROUP}', id from (values ('${FRESH}'::uuid), ('${ASKED_3D}'), ('${ASKED_7D}'), ('${MOOD_5D}'), ('${MOOD_8D}'), ('${ABSENT}'), ('${NOACC}')) v(id);
insert into public.koutsi_trainings (id, coach_id, group_id, date, time, type)
  select '${SESSION}', '${COACH}', '${GROUP}', (h)::date, date_trunc('minute', h)::time, 'Ryhmätreeni'
    from (select (now() at time zone 'Europe/Helsinki') - interval '1 hour' as h) x;
insert into public.koutsi_trainings (id, coach_id, group_id, date, time, type)
  values ('${OLD_SESSION}', '${COACH}', '${GROUP}', current_date - 20, '17:00', 'Ryhmätreeni');
insert into public.koutsi_training_absences values ('${SESSION}', '${ABSENT}');
insert into public.koutsi_session_checkin_log (training_id, student_id, session_date)
  select '${OLD_SESSION}'::uuid, '${ASKED_3D}'::uuid, date - 3 from public.koutsi_trainings where id = '${SESSION}'
  union all
  select '${OLD_SESSION}'::uuid, '${ASKED_7D}'::uuid, date - 7 from public.koutsi_trainings where id = '${SESSION}';
insert into public.koutsi_moods (student_id, created_at) values
  ('${MOOD_5D}', now() - interval '5 days'),
  ('${MOOD_8D}', now() - interval '8 days');
`;

test('"Treenit ohi! Miten meni?" goes to a player at most once a week', async () => {
  const db = new PGlite();
  await db.exec(STUB);
  await db.exec(MIGRATION);
  await db.exec(SEED);

  const first = await db.query('select public.koutsi_queue_session_checkins() as n');
  const heard = (await db.query('select recipient, kind, title, body, link from public.heard order by recipient')).rows;
  assert.deepEqual(heard.map((r) => r.recipient).sort(), [FRESH, ASKED_7D, MOOD_8D].sort());
  assert.equal(first.rows[0].n, 3);
  assert.ok(heard.every((r) => r.kind === 'session_checkin' && r.title === 'Treenit ohi! Miten meni?'));
  assert.match(heard[0].body, /^Ti aikuiset, \d+\.\d+\. klo \d\d:\d\d\. Toivottavasti oli hyvä valmennus!/);
  assert.equal(heard[0].link, `/pelaaja?uusi=1&fiilis=${SESSION}`);

  // the cron runs every 15 minutes: nobody hears twice
  const again = await db.query('select public.koutsi_queue_session_checkins() as n');
  assert.equal(again.rows[0].n, 0);

  // and only the service role may run it
  const grants = (await db.query(`select grantee from information_schema.routine_privileges
     where routine_name = 'koutsi_queue_session_checkins' and privilege_type = 'EXECUTE'`)).rows.map((r) => r.grantee);
  assert.ok(grants.includes('service_role'));
  assert.ok(!grants.includes('anon') && !grants.includes('authenticated') && !grants.includes('PUBLIC'));
  await db.close();
});
