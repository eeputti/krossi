-- "Aika sovitaan" -peli saa ajan jälkikäteen.
--
-- Peli ilman aikaa saa luodessa expires_at = nyt + 48 h, eikä sille voinut myöhemmin antaa aikaa:
-- RLS sallii luojalle vain status = 'cancelled' -päivityksen. Tämä funktio antaa pelin luojan
-- asettaa (tai siirtää) pelin ajan, kun peli on yhä auki tai täynnä eikä lopputulosta ole
-- kirjattu. expires_at = aika + 3 h (GAME_DURATION_HOURS), kuten uutta peliä luodessa.
-- Myös vanhentunut "aika sovitaan" -peli herää näin henkiin.

create or replace function public.krossi_set_challenge_time(challenge_id_input uuid, scheduled_at_input timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  ch public.challenges%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into ch from public.challenges where id = challenge_id_input for update;
  if not found or ch.creator_id <> auth.uid() then
    raise exception 'only the creator can set the time' using errcode = '42501';
  end if;
  if ch.status not in ('open', 'filled') or ch.outcome is not null then
    raise exception 'challenge is closed' using errcode = '22023';
  end if;
  if scheduled_at_input is null
     or scheduled_at_input < now() - interval '5 minutes'
     or scheduled_at_input > now() + interval '60 days' then
    raise exception 'invalid time' using errcode = '22023';
  end if;

  update public.challenges
     set scheduled_at = scheduled_at_input,
         expires_at = scheduled_at_input + interval '3 hours'
   where id = challenge_id_input;
end;
$function$;

revoke all on function public.krossi_set_challenge_time(uuid, timestamptz) from public, anon;
grant execute on function public.krossi_set_challenge_time(uuid, timestamptz) to authenticated;
