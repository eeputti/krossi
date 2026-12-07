-- krossi.app: "Luo profiili, niin olet mukana arvonnassa" + pallomeri (2026-12-07, the user's wish).
--
-- Before: an e-mail address on krossi_waitlist was a place on the list and a lot in the arvonta.
-- Now a FINISHED Krossi player profile is (profiles + tennis_preferences, the same thing the app's
-- onboarding makes). The landing still takes the e-mail first (krossi_join_waitlist_code, so a
-- visitor who stops there can get one "viimeistele profiilisi" mail), then sends the visitor to
-- /pelaa to create the account and the profile; the app then calls krossi_waitlist_claim().
--
--   counter   krossi_waitlist_count()  = finished Krossi profiles in Helsinki, minus
--             krossi_waitlist_excluded (the owner's test accounts). Bare e-mails no longer count.
--   lots      krossi_waitlist_lots(code) = 1 for my own finished profile + 1 for every friend who
--             joined with my ?ref=<invite_code> and finished their profile.
--   mails     welcome ("Sait arpasi!") only once the profile is done: an e-mail-only row waits in
--             welcome_status 'waiting_profile'. New kind 'profile_nudge' ("Viimeistele profiilisi"):
--             once per address, an hour after joining without a profile (rows already on the list
--             get it once too), 9–20 Helsinki time, never after the opening or to an unsubscribed
--             address. The "Viimeistele" button: krossi.app/pelaa/liity?t=<profile_token>
--             (krossi_waitlist_email_for_token prefills the address; the token is personal, unlike
--             the public invite_code).
--   pallomeri krossi_waitlist_faces() = one ball per finished Helsinki profile whose owner ticked
--             "Olen täyttänyt 18 vuotta" (adult_ok): the profile photo only with "Näytä kuvani
--             etusivulla" (show_face), else the first letter of the name. Nobody without adult_ok,
--             no names, no ids.
-- Krossi-only and additive; Koutsi is not touched.

alter table public.krossi_waitlist
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists profile_done_at timestamptz,
  add column if not exists profile_token uuid not null default gen_random_uuid(),
  add column if not exists adult_ok boolean not null default false,
  add column if not exists show_face boolean not null default false,
  add column if not exists profile_nudge_status text not null default 'waiting',
  add column if not exists profile_nudge_attempts smallint not null default 0,
  add column if not exists profile_nudge_attempt_at timestamptz,
  add column if not exists profile_nudge_sent_at timestamptz;

do $do$
begin
  alter table public.krossi_waitlist drop constraint if exists krossi_waitlist_welcome_status_check;
  alter table public.krossi_waitlist
    add constraint krossi_waitlist_welcome_status_check
    check (welcome_status in ('waiting_profile', 'pending', 'sending', 'sent', 'failed', 'skipped'));
  if not exists (select 1 from pg_constraint where conname = 'krossi_waitlist_profile_nudge_status_check') then
    alter table public.krossi_waitlist
      add constraint krossi_waitlist_profile_nudge_status_check
      check (profile_nudge_status in ('waiting', 'sending', 'sent', 'failed', 'skipped'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'krossi_waitlist_face_needs_adult') then
    alter table public.krossi_waitlist
      add constraint krossi_waitlist_face_needs_adult check (not show_face or adult_ok);
  end if;
end;
$do$;

-- New rows wait for the profile before the welcome.
alter table public.krossi_waitlist alter column welcome_status set default 'waiting_profile';
update public.krossi_waitlist set welcome_status = 'waiting_profile' where welcome_status = 'pending';

create unique index if not exists krossi_waitlist_user_id_key on public.krossi_waitlist (user_id) where user_id is not null;
create unique index if not exists krossi_waitlist_profile_token_key on public.krossi_waitlist (profile_token);
create index if not exists krossi_waitlist_profile_done_idx on public.krossi_waitlist (ref) where profile_done_at is not null;
create index if not exists krossi_waitlist_profile_nudge_idx on public.krossi_waitlist (created_at) where profile_nudge_status in ('waiting', 'sending');


-- ── Who counts: finished Krossi profiles in Helsinki, test accounts out ─────
-- joined_at = when the address first joined either way (e-mail row or profile).
create or replace function public.krossi_waitlist_queue(city_input text default null)
returns table(email text, joined_at timestamptz)
language sql stable security definer
set search_path to 'public'
as $function$
  with city as (
    select lower(trim(coalesce(nullif(trim(city_input), ''), 'Helsinki'))) as name
  )
  select lower(u.email), least(t.created_at, min(w.created_at))
    from public.tennis_preferences t
    join public.profiles p on p.id = t.user_id
    join auth.users u on u.id = t.user_id
    left join public.krossi_waitlist w on w.email = lower(u.email)
    cross join city
   where u.email is not null
     and public.krossi_home_city(p.area) = city.name
     and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = t.user_id)
   group by lower(u.email), t.created_at;
$function$;
revoke all on function public.krossi_waitlist_queue(text) from public, anon, authenticated;


-- ── Lots of an invite code ──────────────────────────────────────────────────
create or replace function public.krossi_waitlist_lots(code_input text)
returns integer
language sql stable security definer
set search_path to 'public'
as $function$
  select coalesce((
    select (w.profile_done_at is not null)::int
         + (select count(*)::int
              from public.krossi_waitlist f
             where f.ref = w.invite_code
               and f.profile_done_at is not null
               and f.id <> w.id
               and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = f.user_id))
      from public.krossi_waitlist w
     where w.invite_code = code_input
  ), 0);
$function$;
revoke all on function public.krossi_waitlist_lots(text) from public, anon, authenticated;
grant execute on function public.krossi_waitlist_lots(text) to service_role;


-- ── The app: my profile is done → my row, my lot, my invite code ────────────
-- Called by the app after onboarding and on the queue screen (also to change the two ticks).
-- Needs a finished Krossi profile. ref_input = the ?ref the visitor came with (only taken while
-- the row has no ref and no finished profile yet, never my own code). adult_input / face_input:
-- null keeps the current value; the photo is shown only with adult_ok.
create or replace function public.krossi_waitlist_claim(ref_input text default null, adult_input boolean default null, face_input boolean default null)
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_ref text := nullif(left(trim(coalesce(ref_input, '')), 64), '');
  v_row public.krossi_waitlist%rowtype;
  v_newly_done boolean := false;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not exists (select 1 from public.tennis_preferences where user_id = v_uid) then
    raise exception 'profile_not_done' using errcode = '22023';
  end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'no_email' using errcode = '22023';
  end if;

  -- my row: the one already linked to me, else the one with my address, else a new one
  select * into v_row from public.krossi_waitlist where user_id = v_uid;
  if not found then
    insert into public.krossi_waitlist (email, ref, user_id)
    values (v_email, v_ref, v_uid)
    on conflict (email) do update set user_id = coalesce(public.krossi_waitlist.user_id, excluded.user_id)
    returning * into v_row;
    if v_row.user_id is distinct from v_uid then
      raise exception 'email_taken' using errcode = '23505';
    end if;
  end if;

  if v_row.profile_done_at is null then
    v_newly_done := true;
    update public.krossi_waitlist w
       set profile_done_at = now(),
           ref = case when w.ref is null and v_ref is not null and v_ref <> w.invite_code then v_ref else w.ref end,
           welcome_status = case when w.welcome_status = 'waiting_profile' then 'pending' else w.welcome_status end,
           profile_nudge_status = case when w.profile_nudge_status = 'waiting' then 'skipped' else w.profile_nudge_status end
     where w.id = v_row.id
    returning * into v_row;
  end if;

  if adult_input is not null or face_input is not null then
    update public.krossi_waitlist w
       set adult_ok = coalesce(adult_input, w.adult_ok),
           show_face = coalesce(adult_input, w.adult_ok) and coalesce(face_input, w.show_face)
     where w.id = v_row.id
    returning * into v_row;
  end if;

  if v_newly_done then
    perform public.krossi_dispatch_waitlist_welcome();
  end if;

  return jsonb_build_object(
    'code', v_row.invite_code,
    'lots', public.krossi_waitlist_lots(v_row.invite_code),
    'adult', v_row.adult_ok,
    'face', v_row.show_face
  );
end;
$function$;
revoke all on function public.krossi_waitlist_claim(text, boolean, boolean) from public, anon;
grant execute on function public.krossi_waitlist_claim(text, boolean, boolean) to authenticated;


-- ── The "Viimeistele profiilisi" link: token → address (prefills the sign-up) ──
create or replace function public.krossi_waitlist_email_for_token(token_input uuid)
returns text
language sql stable security definer
set search_path to 'public'
as $function$
  select w.email from public.krossi_waitlist w
   where w.profile_token = token_input and w.profile_done_at is null and w.unsubscribed_at is null;
$function$;
revoke all on function public.krossi_waitlist_email_for_token(uuid) from public;
grant execute on function public.krossi_waitlist_email_for_token(uuid) to anon, authenticated;


-- ── Pallomeri (krossi.app, no sign-in) ──────────────────────────────────────
-- Oldest first, at most 200 balls. hue = a stable colour for the initials ball (not an id).
create or replace function public.krossi_waitlist_faces()
returns table(initial text, photo text, hue integer)
language sql stable security definer
set search_path to 'public'
as $function$
  select upper(left(trim(p.name), 1)),
         case when w.show_face and p.avatar_url ~ '^https://' then p.avatar_url end,
         (abs(hashtext(w.invite_code)) % 360)::int
    from public.krossi_waitlist w
    join public.tennis_preferences t on t.user_id = w.user_id
    join public.profiles p on p.id = w.user_id
   where w.profile_done_at is not null
     and w.adult_ok
     and coalesce(trim(p.name), '') <> ''
     and public.krossi_home_city(p.area) = 'helsinki'
     and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = w.user_id)
   order by w.profile_done_at
   limit 200;
$function$;
revoke all on function public.krossi_waitlist_faces() from public;
grant execute on function public.krossi_waitlist_faces() to anon, authenticated;


-- ── Landing join: the e-mail step (old pages expect a number in place) ──────
create or replace function public.krossi_join_waitlist_code(email_input text, ref_input text default null)
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
  v_code text;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  insert into public.krossi_waitlist (email, ref)
  values (v_email, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email) do nothing;
  select invite_code into v_code from public.krossi_waitlist where email = v_email;
  return jsonb_build_object('place', coalesce(public.krossi_waitlist_place(v_email, null), 0), 'code', v_code);
end;
$function$;


-- ── Mail queue: welcome after the profile, + profile_nudge ──────────────────
-- Same as 20261207172406 except: the reminder is dropped once a friend FINISHED a profile with my
-- link; the opening mail also goes to rows still waiting for a profile; profile_nudge rows come
-- after the opening mails and before the reminders. profile_token is returned last.
drop function if exists public.krossi_claim_waitlist_mails(integer);
create function public.krossi_claim_waitlist_mails(max_rows integer default 20)
returns table(id bigint, email text, kind text, invite_code text, unsub_token uuid, profile_token uuid)
language plpgsql security definer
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

  update public.krossi_waitlist w set reminder_status = 'skipped'
   where w.reminder_status = 'waiting'
     and (w.unsubscribed_at is not null
          or public.krossi_waitlist_launched()
          or exists (select 1 from public.krossi_waitlist f where f.ref = w.invite_code and f.profile_done_at is not null));
  update public.krossi_waitlist w set launch_status = 'skipped'
   where w.launch_status = 'waiting' and w.unsubscribed_at is not null;
  update public.krossi_waitlist w set profile_nudge_status = 'skipped'
   where w.profile_nudge_status = 'waiting'
     and (w.unsubscribed_at is not null or w.profile_done_at is not null or public.krossi_waitlist_launched());

  select 60 - count(*)::int into v_room
    from public.krossi_waitlist w
   where w.welcome_sent_at > now() - interval '1 hour'
      or w.reminder_sent_at > now() - interval '1 hour'
      or w.launch_sent_at > now() - interval '1 hour'
      or w.profile_nudge_sent_at > now() - interval '1 hour'
      or w.welcome_status = 'sending'
      or w.reminder_status = 'sending'
      or w.launch_status = 'sending'
      or w.profile_nudge_status = 'sending';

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
revoke all on function public.krossi_claim_waitlist_mails(integer) from public, anon, authenticated;
grant execute on function public.krossi_claim_waitlist_mails(integer) to service_role;


-- ── Dispatcher: also wakes up for a due profile_nudge ───────────────────────
create or replace function public.krossi_dispatch_waitlist_welcome()
returns void
language plpgsql security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_key text;
begin
  if not exists (select 1 from public.krossi_waitlist where welcome_status = 'pending')
     and not (public.krossi_waitlist_launched() and exists (
       select 1 from public.krossi_waitlist where launch_status = 'waiting' and unsubscribed_at is null))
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
revoke all on function public.krossi_dispatch_waitlist_welcome() from public, anon, authenticated;
grant execute on function public.krossi_dispatch_waitlist_welcome() to service_role;
