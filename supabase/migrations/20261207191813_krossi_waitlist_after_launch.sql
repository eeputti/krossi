-- krossi_waitlist after the opening (launch audit 2026-12-07).
--
-- 1. After krossi_waitlist_launched() (7.1.2027 09.00 Helsinki) no welcome mail goes out any more:
--    a pending welcome is skipped (rows made before the opening still get the one launch mail), and a
--    row made after the opening gets no launch mail either. index.ts also stops the "Uusi jonottaja"
--    owner note and the lot notice then.
-- 2. A deleted Krossi account takes its waitlist row with it (was ON DELETE SET NULL, so the address
--    kept getting mail and the row kept counting). A friend's lot counts only while that friend's
--    account exists (krossi_waitlist_lots + krossi_draw_participants).
-- 3. A changed account e-mail moves to the waitlist row too, so the mails follow it.
-- 4. Kutsuja badge (krossi_my_invites_joined): friends who finished a profile with the player's
--    ?ref link before the opening count as well as app invites (krossi_referrals), each person once.
-- 5. krossi_claim_waitlist_mails + krossi_dispatch_waitlist_welcome are written out whole as they run
--    in production (the repo migrations missed the lastcall check in dispatch).

-- ── 2. deleted accounts ────────────────────────────────────────────────────────────────────────
delete from public.krossi_waitlist where user_id is null and profile_done_at is not null; -- left by deleted accounts

alter table public.krossi_waitlist drop constraint krossi_waitlist_user_id_fkey;
alter table public.krossi_waitlist
  add constraint krossi_waitlist_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;

create or replace function public.krossi_waitlist_lots(code_input text)
returns integer
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce((
    select (w.profile_done_at is not null and w.user_id is not null)::int
         + (select count(*)::int
              from public.krossi_waitlist f
             where f.ref = w.invite_code
               and f.profile_done_at is not null
               and f.user_id is not null
               and f.id <> w.id
               and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = f.user_id))
      from public.krossi_waitlist w
     where w.invite_code = code_input
  ), 0);
$function$;

create or replace function public.krossi_draw_participants()
returns table(waitlist_id bigint, user_id uuid, email text, name text, lots integer)
language sql
stable security definer
set search_path to 'public'
as $function$
  with c as (select least(now(), public.krossi_draw_cutoff()) as at)
  select w.id, w.user_id, w.email, p.name,
         1 + (select count(*)::int
                from public.krossi_waitlist f
               where f.ref = w.invite_code
                 and f.id <> w.id
                 and f.user_id is not null
                 and f.profile_done_at is not null
                 and f.profile_done_at < c.at
                 and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = f.user_id))
    from public.krossi_waitlist w
    cross join c
    join auth.users u on u.id = w.user_id
    left join public.profiles p on p.id = w.user_id
   where w.profile_done_at is not null
     and w.profile_done_at < c.at
     and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = w.user_id)
     and not exists (select 1 from public.koutsi_admins a where a.user_id = w.user_id);
$function$;

-- ── 3. changed e-mail ──────────────────────────────────────────────────────────────────────────
create or replace function public.krossi_waitlist_follow_email()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  if v_email = '' or v_email = lower(coalesce(old.email, '')) or length(v_email) > 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return null;
  end if;
  if not exists (select 1 from public.krossi_waitlist where user_id = new.id) then
    return null;
  end if;
  -- the same person's bare e-mail join (no account, no profile) at the new address makes way
  delete from public.krossi_waitlist
   where email = v_email and user_id is null and profile_done_at is null;
  update public.krossi_waitlist w set email = v_email
   where w.user_id = new.id
     and not exists (select 1 from public.krossi_waitlist o where o.email = v_email and o.id <> w.id);
  return null;
end;
$function$;

revoke all on function public.krossi_waitlist_follow_email() from public, anon, authenticated;

drop trigger if exists krossi_waitlist_follow_email on auth.users;
create trigger krossi_waitlist_follow_email
  after update of email on auth.users
  for each row execute function public.krossi_waitlist_follow_email();

-- ── 4. Kutsuja badge ───────────────────────────────────────────────────────────────────────────
create or replace function public.krossi_my_invites_joined()
returns integer
language sql
stable security definer
set search_path to ''
as $function$
  select count(*)::int from (
    select r.invitee_id as friend
      from public.krossi_referrals r
     where r.inviter_id = (select auth.uid())
    union
    select f.user_id
      from public.krossi_waitlist w
      join public.krossi_waitlist f on f.ref = w.invite_code and f.id <> w.id
     where w.user_id = (select auth.uid())
       and f.user_id is not null
       and f.user_id <> w.user_id
       and f.profile_done_at is not null
  ) friends;
$function$;

-- ── 1 + 5. the mail queue ──────────────────────────────────────────────────────────────────────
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

  -- after the opening: no welcomes; rows made after it get nothing (launch audit 7.12.)
  if public.krossi_waitlist_launched() then
    update public.krossi_waitlist w set welcome_status = 'skipped'
     where w.welcome_status = 'pending';
    update public.krossi_waitlist w set launch_status = 'skipped'
     where w.launch_status = 'waiting' and w.created_at >= timestamptz '2027-01-07 07:00:00+00';
  end if;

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
            and p.welcome_status in ('sent', 'failed', 'waiting_profile', 'skipped')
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
