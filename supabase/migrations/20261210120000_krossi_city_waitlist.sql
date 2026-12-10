-- krossi.app/lahti (2026-12-10): Lahti's own e-mail list before Krossi opens there.
--
-- Kept apart from public.krossi_waitlist on purpose: every row there is Helsinki's launch (the
-- arvonta, the X/100 meter, the welcome / reminder / joulu / "Krossi on auki!" mails all run off
-- that table). An address here gets none of those and is in no draw: it is a list of people to
-- write to once, when Krossi opens in their city. Krossi-only; Koutsi is not touched.
--
--   krossi_join_city_waitlist(email, city, ref) -> {"ok": true}; the same answer for a known address
--
-- ref = the ?ref the visitor came with (krossi.app/lahti?ref=lvs for the club's own mail).
create table if not exists public.krossi_city_waitlist (
  id bigint generated always as identity primary key,
  email text not null check (length(email) <= 254),
  city text not null check (city in ('Lahti')),
  ref text check (ref is null or length(ref) <= 64),
  created_at timestamptz not null default now(),
  unique (email, city)
);
alter table public.krossi_city_waitlist enable row level security; -- no policies: only the functions below
revoke all on table public.krossi_city_waitlist from anon, authenticated;

create or replace function public.krossi_join_city_waitlist(email_input text, city_input text, ref_input text default null)
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
  v_city text := initcap(lower(trim(coalesce(city_input, ''))));
begin
  -- the same address check as krossi_join_waitlist_code (20261209133208)
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254
     or v_email ~ '\.(con|cmo|ocm|vom|xom|cpm|cim|comm|coom|clm|ckm|cok|fii|fu)$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if v_city not in ('Lahti') then
    raise exception 'unknown_city' using errcode = '22023';
  end if;
  insert into public.krossi_city_waitlist (email, city, ref)
  values (v_email, v_city, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email, city) do nothing;
  return jsonb_build_object('ok', true);
end;
$function$;
revoke all on function public.krossi_join_city_waitlist(text, text, text) from public;
grant execute on function public.krossi_join_city_waitlist(text, text, text) to anon, authenticated;
