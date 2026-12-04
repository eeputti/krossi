-- krossi.app odotuslista: tervetuloviesti + kolmen päivän kutsumuistutus (2026-12-04).
--
-- Everyone who joins the waitlist gets one welcome e-mail ("Ui juma! Ylensin sut
-- perustajajäseneksi!") with their own invite link https://krossi.app/?ref=<invite_code>. The
-- landing page already stores ?ref= in krossi_waitlist.ref, so a friend who joins through the link
-- is a row whose ref = the inviter's invite_code. Three days after the welcome, whoever has not
-- brought anyone in yet gets one reminder ("Haluatko pelata tennistä?"); nobody gets more than that.
-- Both mails are sent by the edge function krossi-waitlist-welcome.
--
-- The landing page lets anyone add any address without signing in, so the mails must not be
-- a spam cannon:
--   * the caller never talks to the mail function: a row-level AFTER INSERT trigger on
--     krossi_waitlist asks pg_net to call it (krossi_join_waitlist's ON CONFLICT DO NOTHING
--     means a known address inserts nothing, so it never triggers a second mail)
--   * one welcome + at most one reminder per address, ever (welcome_status / reminder_status)
--   * at most 60 mails per rolling hour, both kinds together (krossi_claim_waitlist_mails)
--   * reminders only 9–20 Helsinki time, never to anyone who unsubscribed (unsub_token link,
--     also as List-Unsubscribe one-click) or who already invited someone
--   * addresses already on the list when this migration runs get nothing automatically
--     (both statuses 'skipped'; sending to them is a separate decision)
--
--   krossi_claim_waitlist_mails(n)        edge function: claim up to n mails (welcomes first)
--   krossi_waitlist_unsubscribe(token)    edge function: the "en halua viestejä" link
--   krossi_dispatch_waitlist_welcome()    trigger / pg_cron -> edge function (x-krossi-cron-key)
--   trigger krossi_waitlist_welcome       after insert, per row
--   cron job 'krossi-waitlist-welcome'    every 10 minutes, only calls out when a mail is due
--
-- Uses the Vault secret 'krossi_cron_key' and krossi_cron_key_valid() from
-- 20261005120000_krossi_game_reminders. Krossi-only, additive; nothing of Koutsi is touched.

alter table public.krossi_waitlist
  add column if not exists invite_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  add column if not exists unsub_token uuid not null default gen_random_uuid(),
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists welcome_status text not null default 'pending',
  add column if not exists welcome_attempts smallint not null default 0,
  add column if not exists welcome_attempt_at timestamptz,
  add column if not exists welcome_sent_at timestamptz,
  add column if not exists reminder_status text not null default 'waiting',
  add column if not exists reminder_attempts smallint not null default 0,
  add column if not exists reminder_attempt_at timestamptz,
  add column if not exists reminder_sent_at timestamptz;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'krossi_waitlist_welcome_status_check') then
    alter table public.krossi_waitlist
      add constraint krossi_waitlist_welcome_status_check
      check (welcome_status in ('pending', 'sending', 'sent', 'failed', 'skipped'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'krossi_waitlist_reminder_status_check') then
    alter table public.krossi_waitlist
      add constraint krossi_waitlist_reminder_status_check
      check (reminder_status in ('waiting', 'sending', 'sent', 'failed', 'skipped'));
  end if;
end;
$do$;

-- Already on the list before these mails existed: no automatic mail.
update public.krossi_waitlist
set welcome_status = 'skipped', reminder_status = 'skipped'
where welcome_status = 'pending' and created_at < now();

create unique index if not exists krossi_waitlist_invite_code_key on public.krossi_waitlist (invite_code);
create unique index if not exists krossi_waitlist_unsub_token_key on public.krossi_waitlist (unsub_token);
create index if not exists krossi_waitlist_ref_idx on public.krossi_waitlist (ref) where ref is not null;
create index if not exists krossi_waitlist_welcome_pending_idx
  on public.krossi_waitlist (id) where welcome_status in ('pending', 'sending');
create index if not exists krossi_waitlist_reminder_waiting_idx
  on public.krossi_waitlist (welcome_sent_at) where reminder_status in ('waiting', 'sending');
create index if not exists krossi_waitlist_welcome_sent_at_idx
  on public.krossi_waitlist (welcome_sent_at) where welcome_sent_at is not null;
create index if not exists krossi_waitlist_reminder_sent_at_idx
  on public.krossi_waitlist (reminder_sent_at) where reminder_sent_at is not null;


-- ── When is a reminder allowed right now? ────────────────────────────────────
create or replace function public.krossi_waitlist_reminder_hour()
returns boolean
language sql
stable
set search_path to 'public'
as $function$
  select extract(hour from (now() at time zone 'Europe/Helsinki')) between 9 and 19;
$function$;

revoke all on function public.krossi_waitlist_reminder_hour() from public, anon, authenticated;


-- ── Claim (edge function only) ───────────────────────────────────────────────
-- Frees rows stuck in 'sending' for 15 min (a crashed run), drops reminders that are no longer
-- wanted (someone joined with the invite code, or the address unsubscribed), then claims the
-- oldest pending welcomes and, with the room left and in the daytime, reminders that are due.
-- Never more than the hourly room left (60 minus mails sent or being sent in the last hour).
create or replace function public.krossi_claim_waitlist_mails(max_rows integer default 20)
returns table (id bigint, email text, kind text, invite_code text, unsub_token uuid)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_room integer;
  v_taken integer;
begin
  update public.krossi_waitlist w
  set welcome_status = 'pending'
  where w.welcome_status = 'sending' and w.welcome_attempt_at < now() - interval '15 minutes';

  update public.krossi_waitlist w
  set reminder_status = 'waiting'
  where w.reminder_status = 'sending' and w.reminder_attempt_at < now() - interval '15 minutes';

  update public.krossi_waitlist w
  set reminder_status = 'skipped'
  where w.reminder_status = 'waiting'
    and (w.unsubscribed_at is not null
         or exists (select 1 from public.krossi_waitlist f where f.ref = w.invite_code));

  select 60 - count(*)::int into v_room
  from public.krossi_waitlist w
  where w.welcome_sent_at > now() - interval '1 hour'
     or w.reminder_sent_at > now() - interval '1 hour'
     or w.welcome_status = 'sending'
     or w.reminder_status = 'sending';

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
    returning w.id, w.email, w.invite_code, w.unsub_token
  )
  select c.id, c.email, 'welcome'::text, c.invite_code, c.unsub_token from claimed c order by c.id;
  get diagnostics v_taken = row_count;

  v_room := v_room - v_taken;
  if v_room <= 0 or not public.krossi_waitlist_reminder_hour() then
    return;
  end if;

  return query
  with claimed as (
    update public.krossi_waitlist w
    set reminder_status = 'sending',
        reminder_attempts = w.reminder_attempts + 1,
        reminder_attempt_at = now()
    where w.id in (
      select p.id from public.krossi_waitlist p
      where p.reminder_status = 'waiting'
        and p.welcome_status = 'sent'
        and p.welcome_sent_at < now() - interval '3 days'
        and p.unsubscribed_at is null
      order by p.id
      limit v_room
      for update skip locked
    )
    returning w.id, w.email, w.invite_code, w.unsub_token
  )
  select c.id, c.email, 'reminder'::text, c.invite_code, c.unsub_token from claimed c order by c.id;
end;
$function$;

revoke all on function public.krossi_claim_waitlist_mails(integer) from public, anon, authenticated;
grant execute on function public.krossi_claim_waitlist_mails(integer) to service_role;


-- ── Unsubscribe (edge function only, from the link in the mails) ─────────────
create or replace function public.krossi_waitlist_unsubscribe(token_input uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.krossi_waitlist w
  set unsubscribed_at = coalesce(w.unsubscribed_at, now()),
      reminder_status = case when w.reminder_status = 'waiting' then 'skipped' else w.reminder_status end
  where w.unsub_token = token_input;
  return found;
end;
$function$;

revoke all on function public.krossi_waitlist_unsubscribe(uuid) from public, anon, authenticated;
grant execute on function public.krossi_waitlist_unsubscribe(uuid) to service_role;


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
  if not exists (select 1 from public.krossi_waitlist where welcome_status = 'pending')
     and not (public.krossi_waitlist_reminder_hour() and exists (
       select 1 from public.krossi_waitlist
       where reminder_status = 'waiting' and welcome_status = 'sent'
         and welcome_sent_at < now() - interval '3 days' and unsubscribed_at is null)) then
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


-- ── Sweep every 10 minutes (reminders, retries, whatever the hourly cap held back) ──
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
