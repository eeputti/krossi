-- "Hyvää joulua!" (2026-12-07, the user's wish): a greeting only, no selling, once to everyone on
-- the odotuslista on Wednesday 23.12.2026 at 10.00 Helsinki (08:00 UTC). Only rows that joined before
-- that moment; never to an unsubscribed one; same 60-per-hour queue; given up after three days. While
-- it is due (23.–25.12.) no reminder or profile nudge is claimed: Christmas is quiet.
-- krossi_claim_waitlist_mails() = the 20261207183740 version + the xmas step.
alter table public.krossi_waitlist
  add column if not exists xmas_status text not null default 'waiting'
    check (xmas_status in ('waiting', 'sending', 'sent', 'failed', 'skipped')),
  add column if not exists xmas_attempts smallint not null default 0,
  add column if not exists xmas_attempt_at timestamptz,
  add column if not exists xmas_sent_at timestamptz;

create or replace function public.krossi_waitlist_xmas_at()
returns timestamptz language sql immutable
as $$ select timestamptz '2026-12-23 08:00:00+00' $$;

create or replace function public.krossi_waitlist_xmas_due()
returns boolean language sql stable
as $$ select now() >= public.krossi_waitlist_xmas_at() and now() < public.krossi_waitlist_xmas_at() + interval '3 days' $$;

create or replace function public.krossi_claim_waitlist_mails(max_rows integer default 20)
 returns table(id bigint, email text, kind text, invite_code text, unsub_token uuid, profile_token uuid)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_room integer;
  v_taken integer;
begin
  update public.krossi_waitlist w set welcome_status = 'pending'
   where w.welcome_status = 'sending' and w.welcome_attempt_at < now() - interval '15 minutes';
  update public.krossi_waitlist w set reminder_status = 'waiting'
   where w.reminder_status = 'sending' and w.reminder_attempt_at < now() - interval '15 minutes';
  update public.krossi_waitlist w set launch_status = 'waiting'
   where w.launch_status = 'sending' and w.launch_attempt_at < now() - interval '15 minutes';
  update public.krossi_waitlist w set profile_nudge_status = 'waiting'
   where w.profile_nudge_status = 'sending' and w.profile_nudge_attempt_at < now() - interval '15 minutes';
  update public.krossi_waitlist w set lastcall_status = 'waiting'
   where w.lastcall_status = 'sending' and w.lastcall_attempt_at < now() - interval '15 minutes';
  update public.krossi_waitlist w set xmas_status = 'waiting'
   where w.xmas_status = 'sending' and w.xmas_attempt_at < now() - interval '15 minutes';

  update public.krossi_waitlist w set reminder_status = 'skipped'
   where w.reminder_status = 'waiting'
     and (w.unsubscribed_at is not null
          or public.krossi_waitlist_launched()
          or exists (select 1 from public.krossi_waitlist f where f.ref = w.invite_code and f.profile_done_at is not null)
          or (now() >= public.krossi_waitlist_lastcall_at() and w.created_at < public.krossi_waitlist_lastcall_at()));
  update public.krossi_waitlist w set launch_status = 'skipped'
   where w.launch_status = 'waiting' and w.unsubscribed_at is not null;
  update public.krossi_waitlist w set profile_nudge_status = 'skipped'
   where w.profile_nudge_status = 'waiting'
     and (w.unsubscribed_at is not null or w.profile_done_at is not null or public.krossi_waitlist_launched()
          or (now() >= public.krossi_waitlist_lastcall_at() and w.created_at < public.krossi_waitlist_lastcall_at()));
  update public.krossi_waitlist w set lastcall_status = 'skipped'
   where w.lastcall_status = 'waiting'
     and (w.unsubscribed_at is not null or public.krossi_waitlist_launched()
          or w.created_at >= public.krossi_waitlist_lastcall_at());
  update public.krossi_waitlist w set xmas_status = 'skipped'
   where w.xmas_status = 'waiting'
     and (w.unsubscribed_at is not null
          or w.created_at >= public.krossi_waitlist_xmas_at()
          or now() >= public.krossi_waitlist_xmas_at() + interval '3 days');

  select 60 - count(*)::int into v_room
    from public.krossi_waitlist w
   where w.welcome_sent_at > now() - interval '1 hour'
      or w.reminder_sent_at > now() - interval '1 hour'
      or w.launch_sent_at > now() - interval '1 hour'
      or w.profile_nudge_sent_at > now() - interval '1 hour'
      or w.lastcall_sent_at > now() - interval '1 hour'
      or w.xmas_sent_at > now() - interval '1 hour'
      or w.welcome_status = 'sending'
      or w.reminder_status = 'sending'
      or w.launch_status = 'sending'
      or w.profile_nudge_status = 'sending'
      or w.lastcall_status = 'sending'
      or w.xmas_status = 'sending';

  v_room := least(greatest(v_room, 0), greatest(least(coalesce(max_rows, 20), 50), 0));
  if v_room = 0 then
    return;
  end if;

  return query
  with claimed as (
    update public.krossi_waitlist w
       set welcome_status = 'sending', welcome_attempts = w.welcome_attempts + 1, welcome_attempt_at = now()
     where w.id in (
       select p.id from public.krossi_waitlist p
        where p.welcome_status = 'pending'
        order by p.id limit v_room for update skip locked)
    returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
  )
  select c.id, c.email, 'welcome'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
  get diagnostics v_taken = row_count;
  v_room := v_room - v_taken;
  if v_room <= 0 then
    return;
  end if;

  if public.krossi_waitlist_launched() then
    return query
    with claimed as (
      update public.krossi_waitlist w
         set launch_status = 'sending', launch_attempts = w.launch_attempts + 1, launch_attempt_at = now()
       where w.id in (
         select p.id from public.krossi_waitlist p
          where p.launch_status = 'waiting'
            and p.welcome_status in ('sent', 'failed', 'waiting_profile')
            and p.unsubscribed_at is null
          order by p.id limit v_room for update skip locked)
      returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
    )
    select c.id, c.email, 'launch'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
    return;
  end if;

  if public.krossi_waitlist_lastcall_due() then
    return query
    with claimed as (
      update public.krossi_waitlist w
         set lastcall_status = 'sending', lastcall_attempts = w.lastcall_attempts + 1, lastcall_attempt_at = now()
       where w.id in (
         select p.id from public.krossi_waitlist p
          where p.lastcall_status = 'waiting'
            and p.welcome_status in ('sent', 'failed', 'waiting_profile')
            and p.unsubscribed_at is null
            and p.created_at < public.krossi_waitlist_lastcall_at()
          order by p.id limit v_room for update skip locked)
      returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
    )
    select c.id, c.email, 'lastcall'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
    get diagnostics v_taken = row_count;
    v_room := v_room - v_taken;
    if v_room <= 0 then
      return;
    end if;
  end if;

  -- Christmas (23.12. 10.00 for 3 days): the greeting only, no reminders or nudges these days
  if public.krossi_waitlist_xmas_due() then
    return query
    with claimed as (
      update public.krossi_waitlist w
         set xmas_status = 'sending', xmas_attempts = w.xmas_attempts + 1, xmas_attempt_at = now()
       where w.id in (
         select p.id from public.krossi_waitlist p
          where p.xmas_status = 'waiting'
            and p.welcome_status in ('sent', 'failed', 'waiting_profile')
            and p.unsubscribed_at is null
            and p.created_at < public.krossi_waitlist_xmas_at()
          order by p.id limit v_room for update skip locked)
      returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
    )
    select c.id, c.email, 'xmas'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
    return;
  end if;

  if not public.krossi_waitlist_reminder_hour() then
    return;
  end if;

  return query
  with claimed as (
    update public.krossi_waitlist w
       set profile_nudge_status = 'sending', profile_nudge_attempts = w.profile_nudge_attempts + 1, profile_nudge_attempt_at = now()
     where w.id in (
       select p.id from public.krossi_waitlist p
        where p.profile_nudge_status = 'waiting'
          and p.profile_done_at is null
          and p.unsubscribed_at is null
          and p.created_at < now() - interval '1 hour'
        order by p.id limit v_room for update skip locked)
    returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
  )
  select c.id, c.email, 'profile_nudge'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
  get diagnostics v_taken = row_count;
  v_room := v_room - v_taken;
  if v_room <= 0 then
    return;
  end if;

  return query
  with claimed as (
    update public.krossi_waitlist w
       set reminder_status = 'sending', reminder_attempts = w.reminder_attempts + 1, reminder_attempt_at = now()
     where w.id in (
       select p.id from public.krossi_waitlist p
        where p.reminder_status = 'waiting'
          and p.welcome_status = 'sent'
          and p.welcome_sent_at < now() - interval '3 days'
          and p.unsubscribed_at is null
        order by p.id limit v_room for update skip locked)
    returning w.id, w.email, w.invite_code, w.unsub_token, w.profile_token
  )
  select c.id, c.email, 'reminder'::text, c.invite_code, c.unsub_token, c.profile_token from claimed c order by c.id;
end;
$function$;

-- The 10-minute dispatcher also calls out when "Hyvää joulua!" or "Hyvää uutta vuotta! Viikko aikaa"
-- (lastcall) is due and waiting: before this, those two went out only if some other mail was due too.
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
     and not (public.krossi_waitlist_launched() and exists (
       select 1 from public.krossi_waitlist where launch_status = 'waiting' and unsubscribed_at is null))
     and not (public.krossi_waitlist_lastcall_due() and exists (
       select 1 from public.krossi_waitlist where lastcall_status = 'waiting' and unsubscribed_at is null
          and created_at < public.krossi_waitlist_lastcall_at()))
     and not (public.krossi_waitlist_xmas_due() and exists (
       select 1 from public.krossi_waitlist where xmas_status = 'waiting' and unsubscribed_at is null
          and created_at < public.krossi_waitlist_xmas_at()))
     and not (public.krossi_waitlist_reminder_hour() and not public.krossi_waitlist_launched() and (
       exists (select 1 from public.krossi_waitlist
                where reminder_status = 'waiting' and welcome_status = 'sent'
                  and welcome_sent_at < now() - interval '3 days' and unsubscribed_at is null)
       or exists (select 1 from public.krossi_waitlist
                   where profile_nudge_status = 'waiting' and profile_done_at is null
                     and unsubscribed_at is null and created_at < now() - interval '1 hour'))) then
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
