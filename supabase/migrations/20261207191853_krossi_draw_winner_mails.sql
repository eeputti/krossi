-- "Voitit!" (2026-12-07, the user's wish): every saved winner of the 7.1.2027 arvonta gets a mail at
-- once, sent by krossi-waitlist-welcome in its normal run. A dry run saves nothing, so mails nothing.
-- "Arvo uusi tilalle" inserts a new row, so the new winner gets a mail too; a replaced winner whose
-- mail hasn't gone yet gets none. Answer time = drawn_at + 14 days (krossi.app/arvonta §6).
-- Sent even to an address that said "ei enää viestejä": it is the prize notice the rules promise.
alter table public.krossi_draw_results
  add column if not exists mail_status text not null default 'pending'
    check (mail_status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  add column if not exists mail_attempts smallint not null default 0,
  add column if not exists mail_attempt_at timestamptz,
  add column if not exists mail_sent_at timestamptz;

-- At most 11 winners ever, so no hourly room count: claim every due one.
create or replace function public.krossi_claim_draw_mails()
returns table(id bigint, email text, prize text, place smallint, drawn_at timestamptz, unsub_token uuid, invite_code text)
language plpgsql volatile security definer
set search_path to 'public'
as $function$
begin
  update public.krossi_draw_results r set mail_status = 'pending'
   where r.mail_status = 'sending' and r.mail_attempt_at < now() - interval '15 minutes';
  update public.krossi_draw_results r set mail_status = 'skipped'
   where r.mail_status = 'pending' and r.replaced_at is not null;
  return query
  with claimed as (
    update public.krossi_draw_results r
       set mail_status = 'sending', mail_attempts = r.mail_attempts + 1, mail_attempt_at = now()
     where r.id in (select p.id from public.krossi_draw_results p
                     where p.mail_status = 'pending' and p.replaced_at is null
                     order by p.id for update skip locked)
    returning r.id, r.email, r.prize, r.place, r.drawn_at, r.waitlist_id
  )
  select c.id, c.email, c.prize, c.place, c.drawn_at, w.unsub_token, w.invite_code
    from claimed c left join public.krossi_waitlist w on w.id = c.waitlist_id
   order by c.id;
end;
$function$;
revoke all on function public.krossi_claim_draw_mails() from public, anon, authenticated;
grant execute on function public.krossi_claim_draw_mails() to service_role;

-- Ylläpito shows whether each winner's mail went.
create or replace function public.krossi_draw_results_json()
returns jsonb
language sql stable security definer
set search_path to 'public'
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id, 'prize', r.prize, 'place', r.place, 'name', r.name, 'email', r.email,
           'lots', r.lots, 'totalLots', r.total_lots, 'participants', r.participants,
           'drawnAt', r.drawn_at, 'replaces', r.replaces, 'replacedAt', r.replaced_at,
           'mailStatus', r.mail_status, 'mailSentAt', r.mail_sent_at)
         order by (r.prize = 'pallotuubi'), r.place, r.id), '[]'::jsonb)
    from public.krossi_draw_results r;
$function$;
revoke all on function public.krossi_draw_results_json() from public, anon, authenticated;

-- The dispatcher (= the 20261207185915 version) also calls out when a winner's mail is waiting.
create or replace function public.krossi_dispatch_waitlist_welcome()
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare
  v_key text;
begin
  if not exists (select 1 from public.krossi_waitlist where welcome_status = 'pending')
     and not exists (select 1 from public.krossi_draw_results where mail_status = 'pending' and replaced_at is null)
     and not (public.krossi_waitlist_launched() and exists (
       select 1 from public.krossi_waitlist where launch_status = 'waiting' and unsubscribed_at is null))
     and not (public.krossi_waitlist_lastcall_due() and exists (
       select 1 from public.krossi_waitlist where lastcall_status = 'waiting' and unsubscribed_at is null
          and created_at < public.krossi_waitlist_lastcall_at()))
     and not (public.krossi_waitlist_xmas_due() and exists (
       select 1 from public.krossi_waitlist where xmas_status = 'waiting' and unsubscribed_at is null
          and created_at < public.krossi_waitlist_xmas_at()))
     and not (public.krossi_waitlist_reminder_hour() and not public.krossi_waitlist_launched() and (
       exists (select 1 from public.krossi_waitlist
                where reminder_status = 'waiting' and welcome_status = 'sent'
                  and welcome_sent_at < now() - interval '3 days' and unsubscribed_at is null)
       or exists (select 1 from public.krossi_waitlist
                   where profile_nudge_status = 'waiting' and profile_done_at is null
                     and unsubscribed_at is null and created_at < now() - interval '1 hour'))) then
    return;
  end if;
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'krossi_cron_key';
  if v_key is null or v_key = '' then
    return;
  end if;
  perform net.http_post(
    url     := 'https://hhybjpgrvlbazbqiaaao.supabase.co/functions/v1/krossi-waitlist-welcome',
    headers := jsonb_build_object('content-type', 'application/json', 'x-krossi-cron-key', v_key),
    body    := '{"type":"waitlist_welcome"}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$function$;

-- Right after the draw (or a replacement) is saved: one call per statement, not per winner.
create or replace function public.krossi_draw_results_mail_trigger()
returns trigger
language plpgsql security definer
set search_path to 'public'
as $function$
begin
  perform public.krossi_dispatch_waitlist_welcome();
  return null;
end;
$function$;
revoke all on function public.krossi_draw_results_mail_trigger() from public, anon, authenticated;

drop trigger if exists krossi_draw_results_mail on public.krossi_draw_results;
create trigger krossi_draw_results_mail
  after insert on public.krossi_draw_results
  for each statement execute function public.krossi_draw_results_mail_trigger();
