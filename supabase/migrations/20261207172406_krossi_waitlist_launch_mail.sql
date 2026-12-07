-- "Krossi on auki!" (2026-12-07, the user's wish): one mail to everyone on the odotuslista when
-- Krossi opens in Helsinki, Thursday 7.1.2027 at 9.00 Helsinki time (07:00 UTC; the app itself opens
-- at 7.00, LAUNCH_AT in krossi/web/src/lib/constants.js). Same queue as the welcome + reminder:
-- krossi_claim_waitlist_mails() hands out 'launch' rows once the time has come, within the same
-- 60 mails per hour, never to an unsubscribed address, once per address. From then on reminders
-- still waiting are skipped (the reminder talks about the coming opening).
alter table public.krossi_waitlist
  add column if not exists launch_status text not null default 'waiting'
    check (launch_status in ('waiting', 'sending', 'sent', 'failed', 'skipped')),
  add column if not exists launch_attempts smallint not null default 0,
  add column if not exists launch_attempt_at timestamptz,
  add column if not exists launch_sent_at timestamptz;

create or replace function public.krossi_waitlist_launched()
returns boolean language sql stable
as $$ select now() >= timestamptz '2027-01-07 07:00:00+00' $$;

create or replace function public.krossi_claim_waitlist_mails(max_rows integer default 20)
returns table(id bigint, email text, kind text, invite_code text, unsub_token uuid)
language plpgsql security definer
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
  set launch_status = 'waiting'
  where w.launch_status = 'sending' and w.launch_attempt_at < now() - interval '15 minutes';

  update public.krossi_waitlist w
  set reminder_status = 'skipped'
  where w.reminder_status = 'waiting'
    and (w.unsubscribed_at is not null
         or public.krossi_waitlist_launched()
         or exists (select 1 from public.krossi_waitlist f where f.ref = w.invite_code));

  update public.krossi_waitlist w
  set launch_status = 'skipped'
  where w.launch_status = 'waiting' and w.unsubscribed_at is not null;

  select 60 - count(*)::int into v_room
  from public.krossi_waitlist w
  where w.welcome_sent_at > now() - interval '1 hour'
     or w.reminder_sent_at > now() - interval '1 hour'
     or w.launch_sent_at > now() - interval '1 hour'
     or w.welcome_status = 'sending'
     or w.reminder_status = 'sending'
     or w.launch_status = 'sending';

  v_room := least(greatest(v_room, 0), greatest(least(coalesce(max_rows, 20), 50), 0));
  if v_room = 0 then
    return;
  end if;

  -- after the opening a new joiner's welcome IS the launch mail (the function renders it so and
  -- marks launch_status sent), so nobody gets both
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
  if v_room <= 0 then
    return;
  end if;

  if public.krossi_waitlist_launched() then
    return query
    with claimed as (
      update public.krossi_waitlist w
      set launch_status = 'sending',
          launch_attempts = w.launch_attempts + 1,
          launch_attempt_at = now()
      where w.id in (
        select p.id from public.krossi_waitlist p
        where p.launch_status = 'waiting'
          and p.welcome_status in ('sent', 'failed')
          and p.unsubscribed_at is null
        order by p.id
        limit v_room
        for update skip locked
      )
      returning w.id, w.email, w.invite_code, w.unsub_token
    )
    select c.id, c.email, 'launch'::text, c.invite_code, c.unsub_token from claimed c order by c.id;
    return;
  end if;

  if not public.krossi_waitlist_reminder_hour() then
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
