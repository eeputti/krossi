-- krossi_hallinta_data: bouncedAt (2026-12-09, the user's wish): every person row also carries the time of
-- the newest 'bounced' mail event (krossi_mail_events, written by krossi-resend-webhook), so the owner
-- sees on krossi.app/hallinta when an address does not work (for example a typo like gmail.con) and
-- can fix it. null = no bounce reported. Everything else in the function is unchanged.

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
               'bouncedAt', (select max(b.at) from public.krossi_mail_events b where b.waitlist_id = w.id and b.event = 'bounced'),
               'invited', (select count(*)::int from public.krossi_waitlist f where f.ref = w.invite_code),
               'own', (acc.id is not null and (
                         exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = acc.id)
                         or exists (select 1 from public.koutsi_admins a where a.user_id = acc.id))),
               'mails', jsonb_build_object(
                 'welcome', jsonb_build_object('status', w.welcome_status, 'sentAt', w.welcome_sent_at, 'openedAt', ev.e ->> 'welcome_opened', 'clickedAt', ev.e ->> 'welcome_clicked'),
                 'reminder', jsonb_build_object('status', w.reminder_status, 'sentAt', w.reminder_sent_at, 'openedAt', ev.e ->> 'reminder_opened', 'clickedAt', ev.e ->> 'reminder_clicked'),
                 'nudge', jsonb_build_object('status', w.profile_nudge_status, 'sentAt', w.profile_nudge_sent_at, 'openedAt', ev.e ->> 'nudge_opened', 'clickedAt', ev.e ->> 'nudge_clicked'),
                 'xmas', jsonb_build_object('status', w.xmas_status, 'sentAt', w.xmas_sent_at, 'openedAt', ev.e ->> 'xmas_opened', 'clickedAt', ev.e ->> 'xmas_clicked'),
                 'lastcall', jsonb_build_object('status', w.lastcall_status, 'sentAt', w.lastcall_sent_at, 'openedAt', ev.e ->> 'lastcall_opened', 'clickedAt', ev.e ->> 'lastcall_clicked'),
                 'launch', jsonb_build_object('status', w.launch_status, 'sentAt', w.launch_sent_at, 'openedAt', ev.e ->> 'launch_opened', 'clickedAt', ev.e ->> 'launch_clicked')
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
        left join lateral (
          select jsonb_object_agg(m.kind || '_' || m.event, m.first_at) as e
            from (
              select e.kind, e.event, min(e.at) as first_at
                from public.krossi_mail_events e
               where e.waitlist_id = w.id and e.event in ('opened', 'clicked')
               group by e.kind, e.event
            ) m
        ) ev on true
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
