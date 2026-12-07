-- Krossin viesti- ja peli-RPC:t repoon (launch audit 7.12.2026). Five functions the web app calls
-- existed only in production; their bodies are copied here from prod (pg_get_functiondef, 7.12.)
-- so a rebuilt database has them. Two of them change:
--
--   delete_conversation_for_all  was: any participant deleted any conversation for everyone,
--                                game chats included. Now: a 1:1 chat (no game, not a group) by
--                                either participant; a game chat only by the game's creator.
--                                Others leave a game chat by archiving it (client side).
--   mark_conversation_read       was: marked p_user_id's row, so anyone could mark anyone's
--                                conversation read. Now: always the caller's own row; p_user_id
--                                is kept for the existing clients (mobile + web) and ignored.
--
-- Unchanged copies: leave_challenge (leaving reopens a full game: filled -> open),
-- record_challenge_outcome, ignore_connection_request.
-- Grants stay as they are (create or replace keeps them).

create or replace function public.delete_conversation_for_all(conversation_id_input uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  conv record;
begin
  if not exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = conversation_id_input
      and cp.user_id = auth.uid()
  ) then
    raise exception 'Keskustelua ei löytynyt tai sinulla ei ole oikeutta poistaa sitä.';
  end if;

  select c.id, c.challenge_id, c.is_group
  into conv
  from public.conversations c
  where c.id = conversation_id_input;

  if conv.challenge_id is not null then
    if not exists (
      select 1 from public.challenges ch
      where ch.id = conv.challenge_id and ch.creator_id = auth.uid()
    ) then
      raise exception 'Vain pelin järjestäjä voi poistaa pelin keskustelun kaikilta.';
    end if;
  elsif coalesce(conv.is_group, false) then
    raise exception 'Ryhmäkeskustelua ei voi poistaa kaikilta.';
  end if;

  delete from public.conversations
  where id = conversation_id_input;
end;
$function$;

create or replace function public.mark_conversation_read(p_conversation_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  -- p_user_id is ignored: only the caller's own read mark can move.
  update public.conversation_participants
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = auth.uid();
end;
$function$;

create or replace function public.leave_challenge(challenge_id_input uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  delete from challenge_participants
  where challenge_id = challenge_id_input
    and user_id = auth.uid();

  update challenges
  set status = 'open'
  where id = challenge_id_input
    and status = 'filled';
end;
$function$;

create or replace function public.record_challenge_outcome(challenge_id_input uuid, outcome_input text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  allowed boolean;
begin
  if outcome_input is null or outcome_input not in ('played', 'not_played') then
    raise exception 'Invalid outcome: %', outcome_input;
  end if;

  select exists (
    select 1
    from public.challenges c
    where c.id = challenge_id_input
      and (
        c.creator_id = auth.uid()
        or exists (
          select 1 from public.challenge_participants cp
          where cp.challenge_id = c.id and cp.user_id = auth.uid()
        )
      )
  ) into allowed;

  if not allowed then
    raise exception 'Not allowed to record outcome for this challenge';
  end if;

  update public.challenges
  set outcome = outcome_input,
      outcome_recorded_at = now()
  where id = challenge_id_input
    and outcome is null;
end;
$function$;

create or replace function public.ignore_connection_request(request_id_input uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  req record;
begin
  select *
  into req
  from public.connection_requests
  where id = request_id_input
    and receiver_id = auth.uid()
    and status = 'pending';

  if not found then
    raise exception 'Pyyntöä ei löytynyt tai sitä ei voi ohittaa.';
  end if;

  update public.connection_requests
  set status = 'ignored'
  where id = request_id_input;
end;
$function$;
