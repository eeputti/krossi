-- krossi.app odotuslista: joining also gives back my own invite code, so the landing's
-- "Kutsu kaveri" link is https://krossi.app/?ref=<code> and friends who join through it count
-- (pallotuubiarvonta: one lot per friend who joined via my link; 3-day reminder skipped once
-- someone has). The old krossi_join_waitlist stays for pages still open with the old script.
create or replace function public.krossi_join_waitlist_code(email_input text, ref_input text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
  v_id bigint;
  v_code text;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  insert into public.krossi_waitlist (email, ref)
  values (v_email, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email) do nothing;
  select id, invite_code into v_id, v_code from public.krossi_waitlist where email = v_email;
  return jsonb_build_object(
    'place', (select count(*)::int from public.krossi_waitlist where id <= v_id),
    'code', v_code
  );
end;
$$;
revoke execute on function public.krossi_join_waitlist_code(text, text) from public;
grant execute on function public.krossi_join_waitlist_code(text, text) to anon, authenticated;
