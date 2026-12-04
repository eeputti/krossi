-- krossi.app odotuslista: tervetuloviesti (2026-12-04).
--
-- Everyone who joins the waitlist gets one welcome e-mail ("Ui juma! Ylensin sut
-- perustajajäseneksi!"), sent by the edge function krossi-waitlist-welcome.
--
-- The landing page lets anyone add any address without signing in, so the mail must not be
-- a spam cannon:
--   * the caller never talks to the mail function: a row-level AFTER INSERT trigger on
--     krossi_waitlist asks pg_net to call it (krossi_join_waitlist's ON CONFLICT DO NOTHING
--     means a known address inserts nothing, so it never triggers a second mail)
--   * one mail per address, ever: welcome_status goes pending -> sending -> sent
--   * at most 60 welcome mails per rolling hour (krossi_claim_waitlist_welcomes); the rest
--     wait in 'pending' for the 10-minute sweep
--   * addresses already on the list when this migration runs are marked 'skipped' and get
--     nothing automatically (sending to them is a separate decision)
--
--   krossi_claim_waitlist_welcomes(n)   edge function: claim up to n pending rows
--   krossi_dispatch_waitlist_welcome()  trigger / pg_cron -> edge function (x-krossi-cron-key)
--   trigger krossi_waitlist_welcome     after insert, per row
--   cron job 'krossi-waitlist-welcome'  every 10 minutes, only calls out when rows are pending
--
-- Uses the Vault secret 'krossi_cron_key' and krossi_cron_key_valid() from
-- 20261005120000_krossi_game_reminders. Krossi-only, additive; nothing of Koutsi is touched.

alter table public.krossi_waitlist
  add column if not exists welcome_status text not null default 'pending',
  add column if not exists welcome_attempts smallint not null default 0,
  add column if not exists welcome_attempt_at timestamptz,
  add column if not exists welcome_sent_at timestamptz;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'krossi_waitlist_welcome_status_check') then
    alter table public.krossi_waitlist
      add constraint krossi_waitlist_welcome_status_check
      check (welcome_status in ('pending', 'sending', 'sent', 'failed', 'skipped'));
  end if;
end;
$do$;

-- Already on the list before the welcome mail existed: no automatic mail.
update public.krossi_waitlist
set welcome_status = 'skipped'
where welcome_status = 'pending' and created_at < now();

create index if not exists krossi_waitlist_welcome_pending_idx
  on public.krossi_waitlist (id) where welcome_status in ('pending', 'sending');
create index if not exists krossi_waitlist_welcome_sent_at_idx
  on public.krossi_waitlist (welcome_sent_at) where welcome_sent_at is not null;


-- ── Claim (edge function only) ───────────────────────────────────────────────
-- Frees rows stuck in 'sending' for 15 min (a crashed run), then claims the oldest pending rows,
-- never more than the hourly room left (60 minus mails sent or being sent in the last hour).
create or replace function public.krossi_claim_waitlist_welcomes(max_rows integer default 20)
returns table (id bigint, email text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_room integer;
begin
  update public.krossi_waitlist w
  set welcome_status = 'pending'
  where w.welcome_status = 'sending' and w.welcome_attempt_at < now() - interval '15 minutes';

  select 60 - count(*)::int into v_room
  from public.krossi_waitlist w
  where (w.welcome_sent_at > now() - interval '1 hour')
     or (w.welcome_status = 'sending');

  v_room := least(greatest(v_room, 0), greatest(least(coalesce(max_rows, 20), 50), 0));
  if v_room = 0 then
    return;
  end if;

  return query
  with claimed as (
    update public.krossi_waitlist w
    set welcome_status = 'sending',
        welcome_attempts = w.welcome_attempts + 1,
        welcome_attempt_at = now()
    where w.id in (
      select p.id from public.krossi_waitlist p
      where p.welcome_status = 'pending'
      order by p.id
      limit v_room
      for update skip locked
    )
    returning w.id, w.email
  )
  select c.id, c.email from claimed c order by c.id;
end;
$function$;

revoke all on function public.krossi_claim_waitlist_welcomes(integer) from public, anon, authenticated;
grant execute on function public.krossi_claim_waitlist_welcomes(integer) to service_role;


-- ── Dispatcher (trigger / pg_cron -> krossi-waitlist-welcome) ────────────────
create or replace function public.krossi_dispatch_waitlist_welcome()
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_key text;
begin
  if not exists (select 1 from public.krossi_waitlist where welcome_status = 'pending') then
    return;
  end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'krossi_cron_key';
  if v_key is null or v_key = '' then
    return;
  end if;
  perform net.http_post(
    url     := 'https://hhybjpgrvlbazbqiaaao.supabase.co/functions/v1/krossi-waitlist-welcome',
    headers := jsonb_build_object('content-type', 'application/json', 'x-krossi-cron-key', v_key),
    body    := '{"type":"waitlist_welcome"}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$function$;

revoke all on function public.krossi_dispatch_waitlist_welcome() from public, anon, authenticated;
grant execute on function public.krossi_dispatch_waitlist_welcome() to service_role;

create or replace function public.krossi_waitlist_welcome_trigger()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public.krossi_dispatch_waitlist_welcome();
  return null;
end;
$function$;

revoke all on function public.krossi_waitlist_welcome_trigger() from public, anon, authenticated;

drop trigger if exists krossi_waitlist_welcome on public.krossi_waitlist;
create trigger krossi_waitlist_welcome
  after insert on public.krossi_waitlist
  for each row execute function public.krossi_waitlist_welcome_trigger();


-- ── Sweep every 10 minutes (retries, and whatever the hourly cap held back) ──
do $do$
declare
  v_job record;
begin
  for v_job in select jobid from cron.job where jobname = 'krossi-waitlist-welcome' loop
    perform cron.unschedule(v_job.jobid);
  end loop;
  perform cron.schedule('krossi-waitlist-welcome', '*/10 * * * *', 'select public.krossi_dispatch_waitlist_welcome()');
end;
$do$;
