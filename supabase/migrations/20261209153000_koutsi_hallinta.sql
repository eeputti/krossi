-- koutsi_hallinta_data (2026-12-09, the user's wish): everything the owner's admin page
-- krossi.app/hallinta shows about Krossi Koutsi, in one read-only call. The in-app Ylläpito stays as it
-- is; this only gathers the same facts in one place.
--
--   coaches   one row per coach: name, e-mail, joined, last sign-in, last Koutsi open, plan (the same
--             answer as koutsi_coach_plan: free / trial / active / past_due / ended), trial end, the key
--             that was used, cancel-at-period-end, players / groups / trainings, billing figures.
--   players   one row per player account (placeholders made by a coach are not accounts and not here).
--   keys      every valmentaja-avain as the owner sees it in Ylläpito → Avaimet, with who used it.
--             Key names are read from the table only; nothing about them is in this file.
--   usage     anonymous usage per day (sessions by app, role, test or not), devices, most viewed pages
--             and errors, from koutsi_usage_events (180 days kept).
--   invoices  Laskutus invoices without payer details: status, total, dates, coach.
--
-- own = admins (koutsi_admins) and koutsi_usage_test_accounts, so the page can leave the owner's test
-- accounts out of the numbers. Only for admins (koutsi_is_admin()); everyone else gets 'not allowed'.
-- Reads only; nothing is written, no mail is sent. Additive: no existing function or table changes.

create or replace function public.koutsi_hallinta_data()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_coaches jsonb;
  v_players jsonb;
  v_keys jsonb;
  v_usage jsonb;
  v_invoices jsonb;
  v_since timestamptz := now() - interval '181 days';
begin
  if not public.koutsi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_data order by joined_at desc), '[]'::jsonb)
    into v_coaches
    from (
      select c.created_at as joined_at,
             jsonb_build_object(
               'id', c.id,
               'name', coalesce(nullif(btrim(p.name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'Nimetön'),
               'email', u.email,
               'joinedAt', c.created_at,
               'archived', c.archived_at is not null,
               'lastSignInAt', u.last_sign_in_at,
               'lastOpenAt', o.last_opened_at,
               'opens', o.open_count,
               'plan', public.koutsi_coach_plan(c.id),
               'trialEndsAt', cp.trial_ends_at,
               'periodEnd', cp.current_period_end,
               'cancelAtPeriodEnd', coalesce(cp.cancel_at_period_end, false),
               'stripeStatus', cp.stripe_status,
               'keyShown', coalesce(tc.shown, tc.code),
               'players', (select count(*)::int from public.koutsi_coach_students cs where cs.coach_id = c.id and cs.ended_at is null),
               'groups', (select count(*)::int from public.koutsi_groups g where g.coach_id = c.id),
               'trainings', (select count(*)::int from public.koutsi_trainings t where t.coach_id = c.id),
               'lastTrainingAt', (select max(t.created_at) from public.koutsi_trainings t where t.coach_id = c.id),
               'billing', exists (select 1 from public.koutsi_billers b where b.coach_id = c.id),
               'invoices', (select count(*)::int from public.koutsi_invoices i where i.coach_id = c.id and i.status <> 'draft'),
               'own', exists (select 1 from public.koutsi_admins a where a.user_id = c.id)
                      or exists (select 1 from public.koutsi_usage_test_accounts t2 where t2.email = lower(u.email))
             ) as row_data
        from public.koutsi_coaches c
        left join auth.users u on u.id = c.id
        left join public.profiles p on p.id = c.id
        left join public.koutsi_coach_plans cp on cp.coach_id = c.id
        left join public.koutsi_trial_codes tc on tc.code = cp.trial_code
        left join lateral (
          select sum(ao.open_count)::int as open_count, max(ao.last_opened_at) as last_opened_at
            from public.koutsi_app_opens ao
           where ao.user_id = c.id and ao.app in ('koutsi_valmentaja', 'koutsi_pelaaja')
        ) o on true
    ) x;

  select coalesce(jsonb_agg(row_data order by joined_at desc), '[]'::jsonb)
    into v_players
    from (
      select s.created_at as joined_at,
             jsonb_build_object(
               'id', s.id,
               'joinedAt', s.created_at,
               'lastSignInAt', u.last_sign_in_at,
               'lastOpenAt', o.last_opened_at,
               'hasCoach', exists (select 1 from public.koutsi_coach_students cs where cs.student_id = s.id and cs.ended_at is null),
               'own', exists (select 1 from public.koutsi_admins a where a.user_id = s.id)
                      or exists (select 1 from public.koutsi_usage_test_accounts t2 where t2.email = lower(u.email))
             ) as row_data
        from public.koutsi_students s
        join auth.users u on u.id = s.id
        left join lateral (
          select max(ao.last_opened_at) as last_opened_at
            from public.koutsi_app_opens ao
           where ao.user_id = s.id and ao.app in ('koutsi_valmentaja', 'koutsi_pelaaja')
        ) o on true
       where s.placeholder_coach_id is null
    ) x;

  select coalesce(jsonb_agg(row_data order by created_at desc), '[]'::jsonb)
    into v_keys
    from (
      select k.created_at,
             jsonb_build_object(
               'shown', coalesce(k.shown, k.code),
               'months', k.months,
               'maxUses', k.max_uses,
               'useCount', k.use_count,
               'expiresAt', k.expires_at,
               'note', k.note,
               'createdAt', k.created_at,
               'revokedAt', k.revoked_at,
               'uses', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'coachId', ku.coach_id,
                          'name', coalesce(nullif(btrim(p.name), ''), 'Nimetön'),
                          'usedAt', ku.used_at) order by ku.used_at desc)
                   from public.koutsi_trial_code_uses ku
                   left join public.profiles p on p.id = ku.coach_id
                  where ku.code = k.code), '[]'::jsonb)
             ) as row_data
        from public.koutsi_trial_codes k
    ) x;

  with ev as (
    select e.*,
           (e.at at time zone 'Europe/Helsinki') as local_at,
           lead(e.at) over (partition by e.session_id order by e.at, e.id) as next_at
      from public.koutsi_usage_events e
     where e.at >= v_since
  )
  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'app', app, 'role', role, 'test', is_test,
                                          'sessions', sessions, 'views', views, 'clicks', clicks, 'errors', errors)
                       order by day)
        from (select local_at::date as day, app, role, is_test,
                     count(distinct session_id) as sessions,
                     count(*) filter (where kind = 'view' and label is distinct from 'paluu') as views,
                     count(*) filter (where kind = 'click') as clicks,
                     count(*) filter (where kind = 'error') as errors
                from ev group by 1, 2, 3, 4) x), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'device', device, 'role', role, 'test', is_test, 'sessions', sessions))
        from (select local_at::date as day, device, role, is_test, count(distinct session_id) as sessions
                from ev group by 1, 2, 3, 4) x), '[]'::jsonb),
    'views', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'role', role, 'path', path, 'test', is_test,
                                          'views', views, 'seconds', seconds))
        from (select local_at::date as day, role, path, is_test,
                     count(*) filter (where label is distinct from 'paluu') as views,
                     round(avg(least(extract(epoch from (next_at - at)), 600)) filter (where next_at is not null))::int as seconds
                from ev where kind = 'view' group by 1, 2, 3, 4) x), '[]'::jsonb),
    'errors', coalesce((
      select jsonb_agg(jsonb_build_object('at', at, 'role', role, 'path', path, 'message', detail, 'test', is_test)
                       order by at desc)
        from (select at, role, path, detail, is_test from ev where kind = 'error' order by at desc limit 60) x), '[]'::jsonb)
  ) into v_usage;

  select coalesce(jsonb_agg(jsonb_build_object(
           'coachId', i.coach_id, 'status', i.status, 'totalCents', i.total_cents,
           'createdAt', i.created_at, 'sentAt', i.sent_at, 'paidAt', i.paid_at, 'dueDate', i.due_date,
           'paidVia', i.paid_via) order by i.created_at desc), '[]'::jsonb)
    into v_invoices
    from public.koutsi_invoices i;

  return jsonb_build_object(
    'generatedAt', now(),
    'coaches', v_coaches,
    'players', v_players,
    'keys', v_keys,
    'usage', v_usage,
    'invoices', v_invoices
  );
end;
$function$;

revoke all on function public.koutsi_hallinta_data() from public, anon;
grant execute on function public.koutsi_hallinta_data() to authenticated;
