-- 11.12.2026: the owner digest "Krossin päivä" did not arrive. The 20.00 UTC call to the edge function
-- krossi-waitlist-welcome got a 503 from Supabase's gateway ("upstream connect error ... connection
-- timeout", the function never started), and the digest had one try a day.
-- Now two more tries, at 20.05 and 20.15 UTC: each sends the digest again only if this hour has no
-- answer {"digest":true,...,"sent":1} in net._http_response. The digest window is floored to the hour
-- in the function, so a retry within the same hour names exactly the same joiners.

create or replace function public.krossi_retry_owner_digest()
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
begin
  if exists (
    select 1 from net._http_response r
     where r.created >= date_trunc('hour', now())
       and r.status_code = 200
       and r.content like '%"digest":true%'
       and (r.content like '%"sent":1%' or r.content like '%"skipped"%')
  ) then
    return;
  end if;
  perform public.krossi_dispatch_owner_digest();
end;
$function$;

revoke all on function public.krossi_retry_owner_digest() from public, anon, authenticated;
grant execute on function public.krossi_retry_owner_digest() to service_role;

select cron.schedule('krossi-owner-digest-retry', '5,15 20 * * *', 'select public.krossi_retry_owner_digest()');
