-- "Treenit ohi! Miten meni?" at most once a week per player (8.12.2026, applied to production the same day).
--
-- Until now every coach-run session asked again (at most once a day). With Alpo's groups that
-- meant 62 questions in two and a half weeks and 3 answers, all from one player: the question had
-- become noise. Now a player is asked only when
--   - they haven't been asked about any session in the 6 days before this one, and
--   - they haven't told how it goes (a mood) in the 6 days before the session or after it began.
-- Everything else is the live function as it was (20261026110257 + 20261030070237's commas).
-- The player app's own pop-up follows the same rule (koutsi/web/src/domain/player.js checkInCandidate).

create or replace function public.koutsi_queue_session_checkins()
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_session record;
  v_student uuid;
  v_queued integer := 0;
begin
  for v_session in
    select t.id, t.date, t.time, t.type, t.coach_id, g.name as group_name,
           (t.date + t.time) at time zone 'Europe/Helsinki' as starts_at,
           ((t.date + t.time) at time zone 'Europe/Helsinki')
             + make_interval(mins => coalesce(t.duration_minutes, g.duration_minutes, 60)) as ends_at
      from public.koutsi_trainings t
      left join public.koutsi_groups g on g.id = t.group_id
     where t.logged_by = 'coach'
       and t.date between ((now() at time zone 'Europe/Helsinki')::date - 1) and (now() at time zone 'Europe/Helsinki')::date
  loop
    continue when v_session.ends_at > now() - interval '15 minutes'
               or v_session.ends_at < now() - interval '3 hours';

    for v_student in
      select a.id
        from public.koutsi_training_audience(
               (select t from public.koutsi_trainings t where t.id = v_session.id)
             ) as a(id)
    loop
      continue when not exists (select 1 from auth.users u where u.id = v_student);
      continue when exists (
        select 1 from public.koutsi_training_absences ab
         where ab.training_id = v_session.id and ab.student_id = v_student
      );
      -- told how it goes this week (or since the session began): no need to ask
      continue when exists (
        select 1 from public.koutsi_moods m
         where m.student_id = v_student and m.created_at >= v_session.starts_at - interval '6 days'
      );
      -- asked about this session, or about any session in the 6 days before it
      continue when exists (
        select 1 from public.koutsi_session_checkin_log l
         where l.student_id = v_student
           and (l.training_id = v_session.id or l.session_date > v_session.date - 7)
      );

      insert into public.koutsi_session_checkin_log (training_id, student_id, session_date)
      values (v_session.id, v_student, v_session.date);

      -- no actor: the question comes from Koutsi, not from the coach
      perform public.koutsi_notify(
        v_student, null, 'session_checkin',
        'Treenit ohi! Miten meni?',
        coalesce(v_session.group_name, v_session.type) || ', ' || to_char(v_session.date, 'FMDD.FMMM.') || ' klo '
          || to_char(v_session.time, 'HH24:MI')
          || '. Toivottavasti oli hyvä valmennus! Kerro yhdellä napautuksella, millaiset fiilikset jäi.',
        '/pelaaja?uusi=1&fiilis=' || v_session.id
      );
      v_queued := v_queued + 1;
    end loop;
  end loop;
  return v_queued;
end;
$function$;

revoke all on function public.koutsi_queue_session_checkins() from public, anon, authenticated;
grant execute on function public.koutsi_queue_session_checkins() to service_role;
