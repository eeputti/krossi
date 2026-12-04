-- Krossi launch (2026-12-04): free, and a queue until the launch on 7.1.2027.
--
-- 1) No more paywall. Every RLS policy and RPC that asked current_user_has_paid() (profiles
--    visibility, creating and joining games …) now asks "is the caller a Krossi player"
--    (a tennis_preferences row), so a Koutsi-only account still sees no Krossi players.
--    paid_at stays as history; the Stripe unlock is simply no longer offered in the app.
-- 2) The launch queue: counts only, no names.
--    krossi_waitlist_count(city)  players whose home city (first area) is the city; null = all.
--                                 Callable without an account (the krossi.app counter).
--    krossi_waitlist_status()     total, in my home city, my home city, my place (by sign-up time).

create or replace function public.current_user_has_paid()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (select 1 from public.tennis_preferences where user_id = auth.uid());
$$;

create or replace function public.krossi_home_city(area text)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select nullif(lower(trim(split_part(coalesce(area, ''), ',', 1))), '');
$$;

create or replace function public.krossi_waitlist_count(city_input text default null)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select count(*)::int
  from public.tennis_preferences t
  join public.profiles p on p.id = t.user_id
  where city_input is null
     or public.krossi_home_city(p.area) = lower(trim(city_input));
$$;

create or replace function public.krossi_waitlist_status()
returns table (total integer, in_city integer, city text, my_number integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  with me as (
    select split_part(coalesce(p.area, ''), ',', 1) as home, t.created_at
    from public.profiles p
    join public.tennis_preferences t on t.user_id = p.id
    where p.id = auth.uid()
  )
  select
    public.krossi_waitlist_count(null),
    (select public.krossi_waitlist_count(nullif(trim(me.home), '')) from me),
    (select trim(me.home) from me),
    (select count(*)::int from public.tennis_preferences t, me where t.created_at <= me.created_at);
$$;

revoke execute on function public.krossi_waitlist_count(text) from public;
grant execute on function public.krossi_waitlist_count(text) to anon, authenticated;
revoke execute on function public.krossi_waitlist_status() from public, anon;
grant execute on function public.krossi_waitlist_status() to authenticated;
