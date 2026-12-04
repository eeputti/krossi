-- krossi.app odotuslista (2026-12-04): before the launch the landing page only collects e-mail
-- addresses — no account, no sign-in. One row per address (lower-cased). Nobody reads the table
-- through the API (RLS on, no policies); the landing page calls two SECURITY DEFINER functions:
--   krossi_join_waitlist(email, ref) -> my place in the queue (same place again for a known address)
--   krossi_waitlist_count(city)      -> now counts the e-mail list (+ Krossi players not on it)

create table if not exists public.krossi_waitlist (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  ref text check (ref is null or length(ref) <= 64),
  created_at timestamptz not null default now()
);
alter table public.krossi_waitlist enable row level security;
revoke all on public.krossi_waitlist from anon, authenticated;

create or replace function public.krossi_join_waitlist(email_input text, ref_input text default null)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
  v_id bigint;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  insert into public.krossi_waitlist (email, ref)
  values (v_email, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email) do nothing;
  select id into v_id from public.krossi_waitlist where email = v_email;
  return (select count(*)::int from public.krossi_waitlist where id <= v_id);
end;
$$;

-- The public counter: everyone on the e-mail list. (city_input is kept for the old callers.)
create or replace function public.krossi_waitlist_count(city_input text default null)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select count(*)::int from public.krossi_waitlist;
$$;

revoke execute on function public.krossi_join_waitlist(text, text) from public;
grant execute on function public.krossi_join_waitlist(text, text) to anon, authenticated;
