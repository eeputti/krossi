-- Krossi launch queue: one queue for the counter, my number and the landing's place.
-- Before: the counter counted only the krossi.app e-mail list, while the app's "#N" counted every
-- Krossi player, so a new player could see "#7" next to "1 / 100 helsinkiläistä mukana".
-- Now a city's queue = the e-mail list (krossi.app is the Helsinki launch, so it counts for
-- Helsinki) + Krossi players whose home city is that city, one row per e-mail address, ordered
-- by when the address first joined either way. No city = the launch city (Helsinki).

create or replace function public.krossi_waitlist_queue(city_input text default null)
returns table (email text, joined_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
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
  )
  select r.email, min(r.created_at)
    from rows r, city
   where r.email is not null and r.home = city.name
   group by r.email;
$$;
revoke all on function public.krossi_waitlist_queue(text) from public, anon, authenticated;

-- Place of an address in a city's queue (1 = first); null when it is not in it.
create or replace function public.krossi_waitlist_place(email_input text, city_input text default null)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  with q as (select * from public.krossi_waitlist_queue(city_input)),
       me as (select * from q where q.email = lower(trim(email_input)))
  select (select count(*)::int from q, me where (q.joined_at, q.email) <= (me.joined_at, me.email))
   where exists (select 1 from me);
$$;
revoke all on function public.krossi_waitlist_place(text, text) from public, anon, authenticated;

create or replace function public.krossi_waitlist_count(city_input text default null)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select count(*)::int from public.krossi_waitlist_queue(city_input);
$$;

create or replace function public.krossi_waitlist_status()
returns table (total integer, in_city integer, city text, my_number integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  with me as (
    select lower(u.email) as email, nullif(trim(split_part(coalesce(p.area, ''), ',', 1)), '') as home
      from auth.users u
      left join public.profiles p on p.id = u.id
     where u.id = auth.uid()
  )
  select
    public.krossi_waitlist_count(null),
    (select public.krossi_waitlist_count(me.home) from me),
    (select coalesce(me.home, 'Helsinki') from me),
    (select public.krossi_waitlist_place(me.email, me.home) from me);
$$;

-- The landing's "olet listalla #N" uses the same queue.
create or replace function public.krossi_join_waitlist_code(email_input text, ref_input text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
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
  return jsonb_build_object('place', public.krossi_waitlist_place(v_email, null), 'code', v_code);
end;
$$;

create or replace function public.krossi_join_waitlist(email_input text, ref_input text default null)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  insert into public.krossi_waitlist (email, ref)
  values (v_email, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email) do nothing;
  return public.krossi_waitlist_place(v_email, null);
end;
$$;

revoke execute on function public.krossi_waitlist_count(text) from public;
grant execute on function public.krossi_waitlist_count(text) to anon, authenticated;
revoke execute on function public.krossi_waitlist_status() from public, anon;
grant execute on function public.krossi_waitlist_status() to authenticated;
revoke execute on function public.krossi_join_waitlist_code(text, text) from public;
grant execute on function public.krossi_join_waitlist_code(text, text) to anon, authenticated;
revoke execute on function public.krossi_join_waitlist(text, text) from public;
grant execute on function public.krossi_join_waitlist(text, text) to anon, authenticated;
