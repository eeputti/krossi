// mirror.js — Viikon peili: the coach's week as the players saw it, for the AI (edge function koutsi-ai)
// or domain/aiLocal.js to read. No player names leave: comments and wishes go as plain text, so the coach
// sees what the group says, not who said it. Pure.
import { koutsiAddIsoWeeks, koutsiCurrentIsoWeek } from './core.js';
import { sessionRoster, sessionStatus, weekDates } from './week.js';

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
const inWeek = (date, dates) => date >= dates[0] && date <= dates[6];

/** The week the mirror is about: this week once a session is behind, else last week. */
export function mirrorWeek(state, now = new Date()) {
  const current = koutsiCurrentIsoWeek();
  const dates = weekDates(current);
  const groupOf = (t) => state.groups.find((g) => g.id === t.groupId) || null;
  const heldThisWeek = state.trainings.some((t) => t.groupId && t.loggedBy !== 'player' && inWeek(t.date, dates) && sessionStatus(t, groupOf(t), now) === 'past');
  return heldThisWeek ? current : koutsiAddIsoWeeks(current, -1);
}

/** → { week, coachNote, groups: [{ name, level, theme, sessions, attendance, moodAverage, moodBefore, moodCount, comments, wishes }] } */
export function weekMirrorInput(state, week = mirrorWeek(state), now = new Date()) {
  const dates = weekDates(week);
  const before = [1, 2, 3].map((n) => weekDates(koutsiAddIsoWeeks(week, -n)));
  const trainingById = new Map(state.trainings.map((t) => [t.id, t]));
  const moods = state.students.flatMap((s) => (s.moods || []).filter((m) => m.trainingId && !m.hiddenFromCoach));
  const groups = state.groups.map((g) => {
    const sessions = state.trainings.filter((t) => t.groupId === g.id && t.loggedBy !== 'player' && inWeek(t.date, dates)
      && sessionStatus(t, g, now) === 'past');
    let expected = 0;
    let present = 0;
    sessions.forEach((t) => {
      const roster = sessionRoster(state, t);
      expected += roster.length;
      present += roster.filter((s) => !(t.absences || []).some((a) => a.studentId === s.id)).length;
    });
    const moodsIn = (range) => moods.filter((m) => {
      const t = trainingById.get(m.trainingId);
      return t && t.groupId === g.id && range.some((d) => inWeek(t.date, d));
    });
    const these = moodsIn([dates]);
    const earlier = moodsIn(before);
    const theme = (g.themes || []).find((x) => x.year === week.year && x.week === week.week)?.title || '';
    const wishes = state.students.filter((s) => (g.memberIds || []).includes(s.id))
      .flatMap((s) => (s.wishHistory || []).filter((h) => h.value && inWeek(String(h.at).slice(0, 10), dates)).map((h) => h.value));
    return {
      name: g.name, level: g.level || '', theme, sessions: sessions.length,
      attendance: expected ? Math.round((present / expected) * 100) / 100 : null,
      moodAverage: round1(avg(these.map((m) => m.score))), moodBefore: round1(avg(earlier.map((m) => m.score))), moodCount: these.length,
      comments: these.map((m) => String(m.note || '').trim()).filter(Boolean).slice(0, 12),
      wishes: wishes.slice(0, 6),
    };
  }).filter((g) => g.sessions > 0);
  const note = (state.weekNotes || []).find((n) => n.year === week.year && n.week === week.week);
  return { week: { year: week.year, week: week.week }, coachNote: note?.note || '', groups };
}

/** Whether there is anything to mirror: some session held that week. */
export const hasMirror = (input) => (input?.groups || []).length > 0;
