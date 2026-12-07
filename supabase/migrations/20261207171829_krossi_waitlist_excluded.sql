-- krossi_waitlist_excluded (2026-12-07): app accounts the owner leaves out of the waitlist counter
-- (own test accounts). The ids are added by hand in SQL, never in git (the repo is public).
-- krossi_waitlist_queue() = the 20261204200502 version, minus these accounts.
create table if not exists public.krossi_waitlist_excluded (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.krossi_waitlist_excluded enable row level security;
-- no policies: only the service role and SECURITY DEFINER functions read it

create or replace function public.krossi_waitlist_queue(city_input text default null)
returns table(email text, joined_at timestamptz)
language sql stable security definer
set search_path to 'public'
as $function$
  with city as (
    select lower(trim(coalesce(nullif(trim(city_input), ''), 'Helsinki'))) as name
  ), rows as (
    select w.email, w.created_at, 'helsinki' as home
      from public.krossi_waitlist w
    union all
    select lower(u.email), t.created_at, public.krossi_home_city(p.area)
      from public.tennis_preferences t
      join public.profiles p on p.id = t.user_id
      join auth.users u on u.id = t.user_id
     where not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = t.user_id)
  )
  select r.email, min(r.created_at)
    from rows r, city
   where r.email is not null and r.home = city.name
   group by r.email;
$function$;
