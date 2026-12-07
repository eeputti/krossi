-- krossi_weekly_report (2026-12-07, launch plan): a Monday 9.00 mail to the owner about the week
-- before (Mon 00.00 to Mon 00.00 Helsinki): new joiners on the odotuslista by source (each Meta ad by
-- its ?ref=meta-…, Instagram, TikTok, a friend's invite link, direct), how many finished a profile,
-- the list size, and what each ad cost per joiner. Ad spend isn't read from Meta (no token is kept
-- anywhere): the owner types it per ad and week in Ylläpito → Viikkoraportti (krossi_ad_spend).
-- Own test accounts (krossi_waitlist_excluded) and admins are left out of the counts.

create table if not exists public.krossi_ad_spend (
  week_start date not null check (extract(isodow from week_start) = 1),
  ad text not null check (ad ~ '^meta-[a-z0-9-]{1,40}$'),
  eur numeric(9,2) not null check (eur >= 0 and eur < 100000),
  updated_at timestamptz not null default now(),
  primary key (week_start, ad)
);
alter table public.krossi_ad_spend enable row level security;
-- no policies: read and written only through the functions below

-- The ads in Meta (Roisku Media, arvonta-12-2026): always listed so their spend can be typed in.
create or replace function public.krossi_report_known_ads()
returns text[] language sql immutable
as $$ select array['meta-peruu', 'meta-arvonta', 'meta-taso'] $$;

-- Monday of the Helsinki week that `at` falls in.
create or replace function public.krossi_report_week_of(at timestamptz)
returns date language sql stable
as $$ select date_trunc('week', at at time zone 'Europe/Helsinki')::date $$;

create or replace function public.krossi_weekly_report_data(week_start_input date)
returns jsonb
language sql stable security definer
set search_path to 'public'
as $function$
  with b as (
    select public.krossi_report_week_of(week_start_input::timestamp at time zone 'Europe/Helsinki') as wk
  ), bounds as (
    select b.wk, (b.wk::timestamp at time zone 'Europe/Helsinki') as s,
           ((b.wk + 7)::timestamp at time zone 'Europe/Helsinki') as e
      from b
  ), joins as (
    select w.id, w.profile_done_at,
           case
             when w.ref like 'meta-%' then w.ref
             when w.ref in ('insta', 'tiktok') then w.ref
             when w.ref is not null and exists (select 1 from public.krossi_waitlist f where f.invite_code = w.ref) then 'kaveri'
             when w.ref is not null and w.ref <> '' then 'muu'
             else 'suora'
           end as src
      from public.krossi_waitlist w, bounds
     where w.created_at >= bounds.s and w.created_at < bounds.e
       and (w.user_id is null or not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = w.user_id))
       and (w.user_id is null or not exists (select 1 from public.koutsi_admins a where a.user_id = w.user_id))
  ), spend as (
    select s.ad, s.eur from public.krossi_ad_spend s, bounds where s.week_start = bounds.wk
  ), srcs as (
    select src from joins
    union select unnest(public.krossi_report_known_ads())
    union select ad from spend
  ), rows as (
    select s.src,
           (select count(*)::int from joins j where j.src = s.src) as joined,
           (select count(*)::int from joins j where j.src = s.src and j.profile_done_at is not null) as profiles,
           (select sp.eur from spend sp where sp.ad = s.src) as eur
      from srcs s
  )
  select jsonb_build_object(
    'weekStart', (select wk from bounds),
    'weekEnd', (select wk + 6 from bounds),
    'joined', (select count(*)::int from joins),
    'profiles', (select count(*)::int from joins where profile_done_at is not null),
    'adJoined', (select count(*)::int from joins where src like 'meta-%'),
    'spend', (select coalesce(sum(eur), 0) from spend),
    'total', public.krossi_waitlist_count(null),
    'helsinki', public.krossi_draw_helsinki_count(),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', r.src, 'joined', r.joined, 'profiles', r.profiles, 'eur', r.eur)
                                          order by (r.src like 'meta-%') desc, r.joined desc, r.src)
                           from rows r), '[]'::jsonb)
  );
$function$;

revoke all on function public.krossi_weekly_report_data(date) from public, anon, authenticated;
grant execute on function public.krossi_weekly_report_data(date) to service_role;

-- Ylläpito: this week (week_start_input null) or any other week.
create or replace function public.krossi_weekly_report(week_start_input date default null)
returns jsonb
language plpgsql stable security definer
set search_path to 'public'
as $function$
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return public.krossi_weekly_report_data(coalesce(week_start_input, public.krossi_report_week_of(now())));
end;
$function$;

-- Ylläpito: one ad's spend for one week; null or 0 clears it.
create or replace function public.krossi_ad_spend_set(week_start_input date, ad_input text, eur_input numeric)
returns void
language plpgsql volatile security definer
set search_path to 'public'
as $function$
declare
  v_wk date := public.krossi_report_week_of(week_start_input::timestamp at time zone 'Europe/Helsinki');
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(eur_input, 0) = 0 then
    delete from public.krossi_ad_spend where week_start = v_wk and ad = ad_input;
  else
    insert into public.krossi_ad_spend (week_start, ad, eur) values (v_wk, ad_input, round(eur_input, 2))
    on conflict (week_start, ad) do update set eur = excluded.eur, updated_at = now();
  end if;
end;
$function$;

revoke all on function public.krossi_weekly_report(date) from public, anon;
revoke all on function public.krossi_ad_spend_set(date, text, numeric) from public, anon;
grant execute on function public.krossi_weekly_report(date) to authenticated;
grant execute on function public.krossi_ad_spend_set(date, text, numeric) to authenticated;

-- Monday 07.00 UTC (9.00 Helsinki in winter): the edge function mails last week's report to the owner.
create or replace function public.krossi_dispatch_weekly_report()
returns void
language plpgsql security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_key text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'krossi_cron_key' limit 1;
  if v_key is null then
    return;
  end if;
  perform net.http_post(
    url     := 'https://hhybjpgrvlbazbqiaaao.supabase.co/functions/v1/krossi-waitlist-welcome',
    headers := jsonb_build_object('content-type', 'application/json', 'x-krossi-cron-key', v_key),
    body    := '{"type":"weekly_report"}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$function$;

revoke all on function public.krossi_dispatch_weekly_report() from public, anon, authenticated;
grant execute on function public.krossi_dispatch_weekly_report() to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'krossi-weekly-report';
select cron.schedule('krossi-weekly-report', '0 7 * * 1', 'select public.krossi_dispatch_weekly_report()');
