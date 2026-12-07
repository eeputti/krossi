-- krossi_waitlist_my_lots(): my lots in the krossi.app arvonta, read only.
-- After the opening (7.1.2027) the queue screen is gone, but the draw is that day: Koti shows
-- "Arvonta on tänään, sinulla N arpaa" for a week. krossi_waitlist_claim can't be used for that,
-- because it creates a row (and queues the waitlist mails) for a player who has none.
-- null = no finished lot (no row, or the profile was not done before).
create or replace function public.krossi_waitlist_my_lots()
returns integer
language sql stable security definer
set search_path to 'public'
as $function$
  select public.krossi_waitlist_lots(w.invite_code)
    from public.krossi_waitlist w
   where w.user_id = auth.uid()
     and w.profile_done_at is not null
   limit 1;
$function$;
revoke all on function public.krossi_waitlist_my_lots() from public, anon;
grant execute on function public.krossi_waitlist_my_lots() to authenticated;
