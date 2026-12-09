-- krossi_join_waitlist_code: refuse an address whose ending is no top-level domain at all
-- (gmail.con, icloud.cmo, luukku.fii). On 8.12. a visitor joined as …@gmail.con and no mail
-- could reach her. The landing and the app's Luo tili first ask "Tarkoititko …?" (krossi/web/src/
-- lib/emailTypo.js); this is the same strict list for old cached pages. Real endings are never
-- refused here. Krossi-only; Koutsi is not touched.
create or replace function public.krossi_join_waitlist_code(email_input text, ref_input text default null)
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(trim(coalesce(email_input, '')));
  v_code text;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254
     or v_email ~ '\.(con|cmo|ocm|vom|xom|cpm|cim|comm|coom|clm|ckm|cok|fii|fu)$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  insert into public.krossi_waitlist (email, ref)
  values (v_email, nullif(left(trim(coalesce(ref_input, '')), 64), ''))
  on conflict (email) do nothing;
  select invite_code into v_code from public.krossi_waitlist where email = v_email;
  return jsonb_build_object('place', coalesce(public.krossi_waitlist_place(v_email, null), 0), 'code', v_code);
end;
$function$;
