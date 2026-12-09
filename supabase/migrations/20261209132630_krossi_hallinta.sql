-- krossi_hallinta_data (2026-12-09, the user's wish): everything the owner's own admin page
-- krossi.app/hallinta (hallinta.krossi.app redirects there) shows about the Krossi odotuslista, in
-- one read-only call:
--
--   people    one row per address on krossi_waitlist: when it joined, where from (same sources as
--             the weekly report), how far it got (email = only the address, account = a Krossi
--             account with that address or linked to the row, profile = a finished profile), the
--             account's sign-up and last sign-in, unsubscribe, and every waitlist mail's status and
--             send time (welcome, reminder, profile nudge, xmas, lastcall, launch).
--   accounts  Krossi accounts with no waitlist row (made in the app or with Google/Apple without
--             typing the address on the landing): sign-up, last sign-in, Krossi app opens, whether
--             the profile is done.
--   own       true for the owner's test accounts (krossi_waitlist_excluded) and admins, so the
--             page can leave them out of the numbers like the weekly report does.
--
-- Only for admins (krossi_is_admin() = koutsi_admins, today only the owner); everyone else gets
-- 'not allowed'. Reads only; nothing is written and no mail is sent. Krossi-only and additive.

create or replace function public.krossi_hallinta_data()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_people jsonb;
  v_accounts jsonb;
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_data order by joined_at desc), '[]'::jsonb)
    into v_people
    from (
      select w.created_at as joined_at,
             jsonb_build_object(
               'id', w.id,
               'email', w.email,
               'joinedAt', w.created_at,
               'ref', w.ref,
               'source', case
                 when w.ref like 'meta-%' then w.ref
                 when w.ref like 'valm-%' then w.ref
                 when w.ref in ('insta', 'tiktok') then w.ref
                 when w.ref is not null and exists (select 1 from public.krossi_waitlist f where f.invite_code = w.ref) then 'kaveri'
                 when w.ref is not null and w.ref <> '' then 'muu'
                 else 'suora'
               end,
               'stage', case
                 when w.profile_done_at is not null then 'profile'
                 when acc.id is not null and exists (select 1 from public.tennis_preferences t where t.user_id = acc.id) then 'profile'
                 when acc.id is not null then 'account'
                 else 'email'
               end,
               'accountAt', acc.created_at,
               'lastSignInAt', acc.last_sign_in_at,
               'profileAt', w.profile_done_at,
               'name', nullif(btrim(p.name), ''),
               'unsubscribedAt', w.unsubscribed_at,
               'invited', (select count(*)::int from public.krossi_waitlist f where f.ref = w.invite_code),
               'own', (acc.id is not null and (
                         exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = acc.id)
                         or exists (select 1 from public.koutsi_admins a where a.user_id = acc.id))),
               'mails', jsonb_build_object(
                 'welcome',  jsonb_build_object('status', w.welcome_status,       'sentAt', w.welcome_sent_at),
                 'reminder', jsonb_build_object('status', w.reminder_status,      'sentAt', w.reminder_sent_at),
                 'nudge',    jsonb_build_object('status', w.profile_nudge_status, 'sentAt', w.profile_nudge_sent_at),
                 'xmas',     jsonb_build_object('status', w.xmas_status,          'sentAt', w.xmas_sent_at),
                 'lastcall', jsonb_build_object('status', w.lastcall_status,      'sentAt', w.lastcall_sent_at),
                 'launch',   jsonb_build_object('status', w.launch_status,        'sentAt', w.launch_sent_at)
               )
             ) as row_data
        from public.krossi_waitlist w
        left join lateral (
          select u.id, u.created_at, u.last_sign_in_at
            from auth.users u
           where u.id = w.user_id
              or (w.user_id is null and lower(u.email) = w.email)
           order by (u.id = w.user_id) desc nulls last
           limit 1
        ) acc on true
        left join public.profiles p on p.id = acc.id
    ) people;

  select coalesce(jsonb_agg(row_data order by account_at desc), '[]'::jsonb)
    into v_accounts
    from (
      select u.created_at as account_at,
             jsonb_build_object(
               'id', u.id,
               'email', u.email,
               'name', nullif(btrim(p.name), ''),
               'accountAt', u.created_at,
               'lastSignInAt', u.last_sign_in_at,
               'opens', o.open_count,
               'lastOpenAt', o.last_opened_at,
               'profile', exists (select 1 from public.tennis_preferences t where t.user_id = u.id),
               'own', exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = u.id)
                      or exists (select 1 from public.koutsi_admins a where a.user_id = u.id)
             ) as row_data
        from auth.users u
        join lateral (
          select sum(ao.open_count)::int as open_count, max(ao.last_opened_at) as last_opened_at
            from public.koutsi_app_opens ao
           where ao.user_id = u.id and ao.app = 'krossi_web'
        ) o on o.open_count is not null
        left join public.profiles p on p.id = u.id
       where not exists (
               select 1 from public.krossi_waitlist w
                where w.user_id = u.id or w.email = lower(u.email)
             )
    ) accounts;

  return jsonb_build_object(
    'generatedAt', now(),
    'people', v_people,
    'accounts', v_accounts
  );
end;
$function$;

revoke all on function public.krossi_hallinta_data() from public, anon;
grant execute on function public.krossi_hallinta_data() to authenticated;
