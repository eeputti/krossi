-- "Viikko aikaa!" (2026-12-07, launch plan): one mail to everyone on the odotuslista on Thursday
-- 31.12.2026 at 10.00 Helsinki (08:00 UTC), a week before the opening and the draw (7.1.2027).
-- Only rows that joined before that moment; once per address; never to an unsubscribed one; same
-- 60-per-hour queue. From that moment the reminder and the profile nudge still waiting for those
-- rows are skipped (this mail replaces them). After the opening (krossi_waitlist_launched()) it
-- is no longer sent. krossi_claim_waitlist_mails() = the 20261207180400 version + the lastcall step.
alter table public.krossi_waitlist
  add column if not exists lastcall_status text not null default 'waiting'
    check (lastcall_status in ('waiting', 'sending', 'sent', 'failed', 'skipped')),
  add column if not exists lastcall_attempts smallint not null default 0,
  add column if not exists lastcall_attempt_at timestamptz,
  add column if not exists lastcall_sent_at timestamptz;

create or replace function public.krossi_waitlist_lastcall_at()
returns timestamptz language sql immutable
as $$ select timestamptz '2026-12-31 08:00:00+00' $$;

create or replace function public.krossi_waitlist_lastcall_due()
returns boolean language sql stable
as $$ select now() >= public.krossi_waitlist_lastcall_at() and not public.krossi_waitlist_launched() $$;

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

  select 60 - count(*)::int into v_room
    from public.krossi_waitlist w
   where w.welcome_sent_at > now() - interval '1 hour'
      or w.reminder_sent_at > now() - interval '1 hour'
      or w.launch_sent_at > now() - interval '1 hour'
      or w.profile_nudge_sent_at > now() - interval '1 hour'
      or w.lastcall_sent_at > now() - interval '1 hour'
      or w.welcome_status = 'sending'
      or w.reminder_status = 'sending'
      or w.launch_status = 'sending'
      or w.profile_nudge_status = 'sending'
      or w.lastcall_status = 'sending';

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
