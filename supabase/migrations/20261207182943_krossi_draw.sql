-- krossi_draw (2026-12-07): the 7.1.2027 arvonta in Ylläpito (krossi.app/arvonta rules).
--   * lots: own finished profile = 1, + 1 per friend who finished a profile with my invite link
--     (krossi_waitlist.ref = my invite_code), both before the cutoff 6.1.2027 23.59 Helsinki time
--   * not in it: Krossi's admins (järjestäjä) and krossi_waitlist_excluded (own test accounts)
--   * kymppikortti first, only when the Helsinki counter had >= 100 by the cutoff; then 10 tubes
--   * one prize per person, weighted by lots, randomness from gen_random_bytes
--   * the real draw is saved once, from the cutoff on; a dry run (save_input = false) saves nothing
--   * a winner who doesn't answer in 14 days is replaced by krossi_draw_replace()

create table if not exists public.krossi_draw_results (
  id bigint generated always as identity primary key,
  prize text not null check (prize in ('kymppikortti', 'pallotuubi')),
  place smallint not null,
  waitlist_id bigint not null,
  user_id uuid,
  email text not null,
  name text,
  lots integer not null,
  total_lots integer not null,
  participants integer not null,
  drawn_at timestamptz not null default now(),
  drawn_by uuid,
  replaces bigint references public.krossi_draw_results(id),
  replaced_at timestamptz
);
alter table public.krossi_draw_results enable row level security;
-- no policies: read and written only through the admin functions below

create or replace function public.krossi_draw_cutoff()
returns timestamptz
language sql immutable
set search_path to ''
as $function$ select '2027-01-07 00:00:00+02'::timestamptz $function$;

-- Everybody in the draw with their lots, as at the cutoff (or now, before it).
create or replace function public.krossi_draw_participants()
returns table(waitlist_id bigint, user_id uuid, email text, name text, lots integer)
language sql stable security definer
set search_path to 'public'
as $function$
  with c as (select least(now(), public.krossi_draw_cutoff()) as at)
  select w.id, w.user_id, w.email, p.name,
         1 + (select count(*)::int
                from public.krossi_waitlist f
               where f.ref = w.invite_code
                 and f.id <> w.id
                 and f.profile_done_at is not null
                 and f.profile_done_at < c.at
                 and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = f.user_id))
    from public.krossi_waitlist w
    cross join c
    join auth.users u on u.id = w.user_id
    left join public.profiles p on p.id = w.user_id
   where w.profile_done_at is not null
     and w.profile_done_at < c.at
     and not exists (select 1 from public.krossi_waitlist_excluded x where x.user_id = w.user_id)
     and not exists (select 1 from public.koutsi_admins a where a.user_id = w.user_id);
$function$;

-- Helsinki counter as at the cutoff: the same list as the krossi.app meter.
create or replace function public.krossi_draw_helsinki_count()
returns integer
language sql stable security definer
set search_path to 'public'
as $function$
  select count(*)::int from public.krossi_waitlist_queue('Helsinki') q
   where q.joined_at < least(now(), public.krossi_draw_cutoff());
$function$;

-- One weighted pick among the participants who haven't won (or been drawn) yet.
create or replace function public.krossi_draw_pick(skip_ids bigint[])
returns table(waitlist_id bigint, user_id uuid, email text, name text, lots integer, total_lots integer, participants integer)
language plpgsql volatile security definer
set search_path to 'public'
as $function$
declare
  v_total bigint;
  v_count integer;
  v_target bigint;
begin
  select coalesce(sum(d.lots), 0), count(*) into v_total, v_count
    from public.krossi_draw_participants() d
   where not (d.waitlist_id = any(coalesce(skip_ids, '{}')));
  if v_total = 0 then
    return;
  end if;
  -- 62 random bits, mod the total: the bias is far below one in a billion.
  v_target := (('x' || encode(extensions.gen_random_bytes(8), 'hex'))::bit(64)::bigint & 4611686018427387903) % v_total;
  return query
    select r.waitlist_id, r.user_id, r.email, r.name, r.lots, v_total::int, v_count
      from (
        select d.*, sum(d.lots) over (order by d.waitlist_id) as upto
          from public.krossi_draw_participants() d
         where not (d.waitlist_id = any(coalesce(skip_ids, '{}')))
      ) r
     where r.upto > v_target
     order by r.upto
     limit 1;
end;
$function$;

create or replace function public.krossi_draw_results_json()
returns jsonb
language sql stable security definer
set search_path to 'public'
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id, 'prize', r.prize, 'place', r.place, 'name', r.name, 'email', r.email,
           'lots', r.lots, 'totalLots', r.total_lots, 'participants', r.participants,
           'drawnAt', r.drawn_at, 'replaces', r.replaces, 'replacedAt', r.replaced_at)
         order by (r.prize = 'pallotuubi'), r.place, r.id), '[]'::jsonb)
    from public.krossi_draw_results r;
$function$;

create or replace function public.krossi_draw_overview()
returns jsonb
language plpgsql stable security definer
set search_path to 'public'
as $function$
declare
  v_hki integer := public.krossi_draw_helsinki_count();
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'cutoff', public.krossi_draw_cutoff(),
    'open', now() >= public.krossi_draw_cutoff(),
    'helsinki', v_hki,
    'mainPrize', v_hki >= 100,
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object('name', d.name, 'email', d.email, 'lots', d.lots)
                       order by d.lots desc, d.waitlist_id)
        from public.krossi_draw_participants() d), '[]'::jsonb),
    'results', public.krossi_draw_results_json()
  );
end;
$function$;

-- The draw: kymppikortti (if >= 100 in Helsinki) and 10 tubes. save_input = false is a dry run.
create or replace function public.krossi_draw_run(save_input boolean default false)
returns jsonb
language plpgsql volatile security definer
set search_path to 'public'
as $function$
declare
  v_main boolean := public.krossi_draw_helsinki_count() >= 100;
  v_skip bigint[] := '{}';
  v_winners jsonb := '[]'::jsonb;
  v_pick record;
  v_prize text;
  v_place integer;
  v_slot integer;
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if save_input then
    if now() < public.krossi_draw_cutoff() then
      raise exception 'too_early' using errcode = '22023';
    end if;
    -- one draw only: concurrent presses wait here, then see the first one's rows
    lock table public.krossi_draw_results in exclusive mode;
    if exists (select 1 from public.krossi_draw_results) then
      raise exception 'already_drawn' using errcode = '23505';
    end if;
  end if;

  for v_slot in 0..10 loop
    if v_slot = 0 and not v_main then
      continue;
    end if;
    v_prize := case when v_slot = 0 then 'kymppikortti' else 'pallotuubi' end;
    v_place := greatest(v_slot, 1);
    select * into v_pick from public.krossi_draw_pick(v_skip);
    exit when v_pick.waitlist_id is null;
    v_skip := v_skip || v_pick.waitlist_id;
    if save_input then
      insert into public.krossi_draw_results
        (prize, place, waitlist_id, user_id, email, name, lots, total_lots, participants, drawn_by)
      values (v_prize, v_place, v_pick.waitlist_id, v_pick.user_id, v_pick.email, v_pick.name,
              v_pick.lots, v_pick.total_lots, v_pick.participants, auth.uid());
    end if;
    v_winners := v_winners || jsonb_build_object(
      'prize', v_prize, 'place', v_place, 'name', v_pick.name, 'email', v_pick.email,
      'lots', v_pick.lots, 'totalLots', v_pick.total_lots, 'participants', v_pick.participants);
  end loop;

  return jsonb_build_object('saved', save_input, 'mainPrize', v_main,
                            'winners', case when save_input then public.krossi_draw_results_json() else v_winners end);
end;
$function$;

-- A winner who didn't answer in 14 days: a new winner for the same prize, among those not drawn yet.
create or replace function public.krossi_draw_replace(result_id_input bigint)
returns jsonb
language plpgsql volatile security definer
set search_path to 'public'
as $function$
declare
  v_old public.krossi_draw_results%rowtype;
  v_pick record;
begin
  if not public.krossi_is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  lock table public.krossi_draw_results in exclusive mode;
  select * into v_old from public.krossi_draw_results where id = result_id_input;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_old.replaced_at is not null then
    raise exception 'already_replaced' using errcode = '23505';
  end if;
  select * into v_pick
    from public.krossi_draw_pick((select coalesce(array_agg(r.waitlist_id), '{}') from public.krossi_draw_results r));
  if v_pick.waitlist_id is null then
    raise exception 'nobody_left' using errcode = 'P0002';
  end if;
  update public.krossi_draw_results set replaced_at = now() where id = v_old.id;
  insert into public.krossi_draw_results
    (prize, place, waitlist_id, user_id, email, name, lots, total_lots, participants, drawn_by, replaces)
  values (v_old.prize, v_old.place, v_pick.waitlist_id, v_pick.user_id, v_pick.email, v_pick.name,
          v_pick.lots, v_pick.total_lots, v_pick.participants, auth.uid(), v_old.id);
  return public.krossi_draw_results_json();
end;
$function$;

revoke all on function public.krossi_draw_participants() from public, anon, authenticated;
revoke all on function public.krossi_draw_helsinki_count() from public, anon, authenticated;
revoke all on function public.krossi_draw_pick(bigint[]) from public, anon, authenticated;
revoke all on function public.krossi_draw_results_json() from public, anon, authenticated;
revoke all on function public.krossi_draw_overview() from public, anon;
revoke all on function public.krossi_draw_run(boolean) from public, anon;
revoke all on function public.krossi_draw_replace(bigint) from public, anon;
grant execute on function public.krossi_draw_overview() to authenticated;
grant execute on function public.krossi_draw_run(boolean) to authenticated;
grant execute on function public.krossi_draw_replace(bigint) to authenticated;
