// Behaviour the renewed app adds on top of the old one: when a session counts as over, what a
// player is offered before and after it, the calendar-running-out alert, and timeline wording.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { koutsiTodayStr, koutsiAddDays, koutsiCurrentIsoWeek, koutsiAddIsoWeeks } from '../src/domain/core.js';
import {
  sessionStatus, calendarEndings, themeWeekRelative, themeWeekLabel, merkitseContext, attendanceSession, presentPlayerIds,
  todayTimeline, dayTimeline, minutesLabel, groupWeekBoard, weekDates, playerSections, sessionWhen, presentPlayerIdsOf, weekGroups, groupMemberIds,
  carryAbsences,
} from '../src/domain/week.js';
import { upcomingSessions, checkInCandidate } from '../src/domain/player.js';
import { koutsiBuildTimeline } from '../src/domain/timeline.js';

const today = koutsiTodayStr();
const at = (hhmm) => new Date(`${today}T${hhmm}:00`);
const group = { id: 'g1', name: 'tiistai aikuiset', day: 'Ti', time: '17:00', durationMinutes: 90, memberIds: ['s1'], themes: [] };
const session = (id, date, time = '17:00', extra = {}) => ({ id, date, time, type: 'Ryhmätreeni', groupId: 'g1', loggedBy: 'coach', absences: [], ...extra });
const student = (extra = {}) => ({ id: 's1', name: 'Maria K.', moods: [], homework: [], matchNotes: [], diary: [], videos: [], ...extra });

test('a session is upcoming until it starts, running until its end, then over', () => {
  const t = session('t1', today);
  assert.equal(sessionStatus(t, group, at('16:59')), 'upcoming');
  assert.equal(sessionStatus(t, group, at('17:00')), 'now');
  assert.equal(sessionStatus(t, group, at('18:29')), 'now');
  assert.equal(sessionStatus(t, group, at('18:30')), 'past');
  assert.equal(sessionStatus(session('t2', koutsiAddDays(today, -1)), group, at('09:00')), 'past');
  assert.equal(sessionStatus(session('t3', koutsiAddDays(today, 1)), group, at('23:00')), 'upcoming');
});

test("a session that ended earlier today is no longer the player's next one", () => {
  const state = { groups: [group], trainings: [session('t1', today), session('t2', koutsiAddDays(today, 7))], students: [student()] };
  assert.deepEqual(upcomingSessions(state, 's1', at('16:00')).map((t) => t.id), ['t1', 't2']);
  assert.deepEqual(upcomingSessions(state, 's1', at('19:00')).map((t) => t.id), ['t2']);
});

test('"Miten treeni meni?" is asked once a session is over, and not again after a mood', () => {
  const t = session('t1', today);
  const state = { groups: [group], trainings: [t], students: [] };
  assert.equal(checkInCandidate(state, student(), new Set(), at('18:00')), null, 'not while it is still running');
  assert.equal(checkInCandidate(state, student(), new Set(), at('18:31'))?.id, 't1');
  const after = student({ moods: [{ id: 'm1', score: 4, at: at('18:45').toISOString() }] });
  assert.equal(checkInCandidate(state, after, new Set(), at('19:00')), null);
  const absent = { ...state, trainings: [{ ...t, absences: [{ studentId: 's1', reason: 'poissa' }] }] };
  assert.equal(checkInCandidate(absent, student(), new Set(), at('19:00')), null, 'not for a session the player missed');
  assert.equal(checkInCandidate(state, student(), new Set(['t1']), at('19:00')), null, 'not after dismissing it');
});

test('"Miten meni?" opens by itself at most once a week', () => {
  const morning = session('tA', today, '10:00');
  const evening = session('t1', today, '17:00');
  const state = { groups: [group], trainings: [morning, evening], students: [student()] };
  // rated the morning session: told how it goes this week, so the evening one isn't asked
  const ratedMorning = student({ moods: [{ id: 'm1', score: 4, at: at('18:45').toISOString(), trainingId: 'tA' }] });
  assert.equal(checkInCandidate(state, ratedMorning, new Set(), at('19:00')), null);
  const ratedEvening = student({ moods: [{ id: 'm2', score: 5, at: at('18:45').toISOString(), trainingId: 't1' }] });
  assert.equal(checkInCandidate(state, ratedEvening, new Set(), at('19:00')), null);
  // a mood 5 days before still counts as this week; one from a week ago doesn't
  const fiveDays = new Date(`${koutsiAddDays(today, -5)}T12:00:00`).toISOString();
  const weekAgo = new Date(`${koutsiAddDays(today, -7)}T12:00:00`).toISOString();
  assert.equal(checkInCandidate(state, student({ moods: [{ id: 'm3', score: 3, at: fiveDays }] }), new Set(), at('19:00')), null);
  assert.equal(checkInCandidate(state, student({ moods: [{ id: 'm4', score: 3, at: weekAgo }] }), new Set(), at('19:00'))?.id, 't1');
});

test('the calendar alert lists groups whose sessions run out within six weeks', () => {
  const g2 = { ...group, id: 'g2', name: 'torstai aikuiset', day: 'To' };
  const state = {
    groups: [group, g2],
    trainings: [
      session('a', koutsiAddDays(today, 7)), session('b', koutsiAddDays(today, 20)),
      session('c', koutsiAddDays(today, 7), '18:00', { groupId: 'g2' }), session('d', koutsiAddDays(today, 120), '18:00', { groupId: 'g2' }),
      // a player's own log on the group's day doesn't keep its calendar alive
      session('e', koutsiAddDays(today, 200), '12:00', { loggedBy: 'player' }),
    ],
  };
  const endings = calendarEndings(state, 42);
  assert.deepEqual(endings.map((e) => [e.group.id, e.last]), [['g1', koutsiAddDays(today, 20)]]);
});

test('week labels say which week it is relative to today', () => {
  const now = koutsiCurrentIsoWeek();
  assert.equal(themeWeekRelative(now), 'Tämä viikko');
  assert.equal(themeWeekRelative(koutsiAddIsoWeeks(now, 1)), 'Ensi viikko');
  assert.equal(themeWeekRelative(koutsiAddIsoWeeks(now, -1)), 'Viime viikko');
  assert.equal(themeWeekRelative(koutsiAddIsoWeeks(now, 3)), '');
  assert.match(themeWeekLabel(now), /^vko \d+, .+ \(tämä viikko\)$/);
});

test("the timeline speaks to its reader and shows what a player's own session was", () => {
  const s = student({ joinedAt: `${koutsiAddDays(today, -30)}T10:00:00Z` });
  const own = { id: 'o1', date: koutsiAddDays(today, -1), time: '12:00', type: 'Omatoiminen harjoitus', loggedBy: 'player', durationMinutes: 30, notes: 'Rystyn varjolyöntejä', studentId: 's1', absences: [] };
  const mine = koutsiBuildTimeline(s, [own], []);
  assert.equal(mine.find((e) => e.kind === 'start').title, 'Aloitit Krossi Koutsissa');
  assert.equal(mine.find((e) => e.id === 'training-o1').body, '30 min, Rystyn varjolyöntejä');
  const coachView = koutsiBuildTimeline(s, [own], [], { viewer: 'coach' });
  assert.equal(coachView.find((e) => e.kind === 'start').title, 'Aloitti Krossi Koutsissa');
  // a coach-run session never shows the coach's free-text notes as if the player wrote them
  const coachSession = { ...session('c1', koutsiAddDays(today, -2)), notes: 'sisäinen muistiinpano', studentId: null };
  assert.equal(koutsiBuildTimeline(s, [coachSession], []).find((e) => e.id === 'training-c1').body.includes('sisäinen'), false);
});

test("a player's own entry sits on its day with how it went, and a changed goal keeps the old one", () => {
  const s = student({
    entries: [{ id: 'e1', at: `${today}T18:00:00Z`, date: koutsiAddDays(today, -3), text: 'Syötin 50 kakkossyöttöä', how: 'Kick nousi' }],
    goalHistory: [{ id: 'g1', at: `${koutsiAddDays(today, -1)}T10:00:00Z`, field: 'goal', value: 'Rohkeampi verkkopeli', previousValue: 'Varmempi syöttö' }],
  });
  const mine = koutsiBuildTimeline(s, [], []);
  const entry = mine.find((e) => e.id === 'entry-e1');
  assert.equal(entry.title, 'Oma merkintä');
  assert.equal(entry.at, koutsiAddDays(today, -3), 'dated by the day it happened, not when it was written');
  assert.equal(entry.how, 'Kick nousi');
  assert.equal(koutsiBuildTimeline(s, [], [], { viewer: 'coach' }).find((e) => e.id === 'entry-e1').title, 'Pelaajan merkintä');
  const goal = mine.find((e) => e.id === 'goal-g1');
  assert.equal(goal.title, 'Tavoite päivitetty');
  assert.equal(goal.previous, 'Varmempi syöttö');
  assert.deepEqual(mine.filter((e) => ['goal', 'entry'].includes(e.kind)).map((e) => e.kind), ['goal', 'entry'], 'newest first');
});

test('the demo keeps own entries: add, edit, delete, and an empty one is refused', async () => {
  const { backend, configureDemo } = await import('../src/api/demo/index.js');
  const { PLAYER } = await import('../src/api/demo/seed.js');
  configureDemo({ role: 'player', latency: 0 });
  const entries = async () => (await backend.player.load(PLAYER)).students[0].entries;
  const before = (await entries()).length;
  assert.equal((await backend.player.load(PLAYER)).entriesReady, true);
  await backend.player.addEntry(PLAYER, { date: today, text: '  Lenkki ja syöttöjä  ', how: '' });
  const added = (await entries())[0];
  assert.equal(added.text, 'Lenkki ja syöttöjä');
  assert.equal((await entries()).length, before + 1);
  await backend.player.updateEntry(added.id, { date: koutsiAddDays(today, -1), text: 'Lenkki', how: 'Hyvin' });
  assert.equal((await entries()).find((e) => e.id === added.id).how, 'Hyvin');
  await assert.rejects(() => backend.player.addEntry(PLAYER, { date: today, text: '   ' }), /Kirjoita, mitä teit/);
  await backend.player.deleteEntry(added.id);
  assert.equal((await entries()).length, before);
});

test('a check-in counts only feelings given after the session began, or tied to it', async () => {
  const { moodFor } = await import('../src/domain/playerNow.js');
  const t = session('t1', today, '17:00');
  const before = { id: 'm0', score: 2, at: at('16:00').toISOString() };
  const after = { id: 'm1', score: 4, at: at('18:40').toISOString() };
  const other = { id: 'm2', score: 5, at: at('18:50').toISOString(), trainingId: 't9' };
  assert.equal(moodFor(student({ moods: [before] }), t), null);
  assert.equal(moodFor(student({ moods: [after, before] }), t)?.id, 'm1');
  assert.equal(moodFor(student({ moods: [other, before] }), t), null, 'a feeling about another session does not count');
});

test('"Viikko paketissa" counts held sessions, attendance, feelings and wishes of that week', async () => {
  const { weekRecap, weekDates } = await import('../src/domain/week.js');
  const week = koutsiCurrentIsoWeek();
  const [monday] = weekDates(week);
  const g = { ...group, memberIds: ['s1', 's2'] };
  const s2 = { ...student(), id: 's2', name: 'Leo K.' };
  const s1 = student({
    moods: [{ id: 'm1', score: 5, at: `${monday}T18:00:00` }, { id: 'm0', score: 1, at: `${koutsiAddDays(monday, -3)}T18:00:00` }],
    wishHistory: [{ at: `${monday}T19:00:00`, value: 'Lisää verkkopeliä' }],
  });
  const state = {
    groups: [g], students: [s1, s2],
    trainings: [
      session('a', monday, '10:00', { absences: [{ studentId: 's2', reason: 'poissa' }] }),
      session('b', koutsiAddDays(monday, 7), '10:00'), // next week
    ],
  };
  const recap = weekRecap(state, week, new Date(`${koutsiAddDays(monday, 6)}T23:00:00`));
  assert.equal(recap.sessions, 1);
  assert.equal(recap.held, 1);
  assert.equal(recap.done, true);
  assert.equal(recap.attendance, 0.5);
  assert.equal(recap.moodCount, 1);
  assert.equal(recap.moodAverage, 5);
  assert.deepEqual(recap.wishes.map((w) => w.text), ['Lisää verkkopeliä']);
});

test('the recap opens once the week is over, not after a diary entry or once closed', async () => {
  const { recapWeekDue, weekDates } = await import('../src/domain/week.js');
  const week = koutsiCurrentIsoWeek();
  const [monday] = weekDates(week);
  const state = { groups: [group], students: [student()], trainings: [session('a', monday, '00:00')], weekNotes: [] };
  const after = new Date(`${koutsiAddDays(monday, 6)}T23:59:00`);
  const never = () => false;
  // the week's only session (Monday 00:00–01:30) is over by Sunday evening
  assert.deepEqual(recapWeekDue(state, never, after), week);
  assert.equal(recapWeekDue({ ...state, weekNotes: [{ ...week, score: 4 }] }, never, after), null, 'already in the diary');
  assert.equal(recapWeekDue(state, () => true, after), null, 'already closed');
  // a session still to come on Sunday night keeps this week's recap closed (and last week had none)
  const later = { ...state, trainings: [...state.trainings, session('b', koutsiAddDays(monday, 6), '23:30')] };
  if (koutsiTodayStr() < koutsiAddDays(monday, 6)) {
    assert.equal(recapWeekDue(later, never, new Date(`${monday}T12:00:00`)), null, 'not while sessions are still to come');
  }
});

test('the Merkitse menu leads with the session on now, then one just over, then the day', () => {
  const state = { groups: [group], students: [student()], trainings: [session('t1', today, '09:00'), session('t2', today, '17:00')] };
  const ctx = (hhmm) => merkitseContext(state, at(hhmm));
  const kind = (hhmm) => ctx(hhmm)?.kind;
  const sunday = new Date(at('12:00')).getDay() === 0;
  assert.equal(kind('08:00'), 'next');
  assert.equal(ctx('08:00').items[0].training.id, 't1');
  assert.equal(kind('09:30'), 'now');
  assert.equal(kind('11:00'), 'ended', 'within two hours of the end (10:30)');
  assert.equal(kind('12:31'), 'next', 'more than two hours after: the next session today');
  assert.equal(ctx('12:31').items[0].training.id, 't2');
  assert.equal(kind('18:00'), 'now');
  assert.equal(kind('19:00'), 'ended');
  assert.equal(ctx('19:00').items[0].training.id, 't2', 'the latest one first');
  assert.equal(kind('21:00'), sunday ? 'week' : 'day', "after the day's last session: the day's summary (on Sundays the week's)");
  assert.equal(merkitseContext({ ...state, trainings: [] }, at('12:00'))?.kind ?? null, sunday ? 'week' : null);
});

test('a note after a session goes to the players who were there; Läsnäolo opens today\'s session', () => {
  const g = { ...group, memberIds: ['s1', 's2'] };
  const s2 = { ...student(), id: 's2', name: 'Onni V.' };
  const t = session('t1', today, '09:00', { absences: [{ studentId: 's2', reason: 'poissa' }] });
  const state = { groups: [g], students: [student(), s2], trainings: [t, session('t2', today, '17:00')] };
  assert.deepEqual(presentPlayerIds(state, t), ['s1']);
  assert.equal(attendanceSession(state, at('09:30')).training.id, 't1');
  assert.equal(attendanceSession(state, at('14:00')).training.id, 't1', "today's latest held session");
  assert.equal(attendanceSession(state, at('08:00')).training.id, 't1', "before anything: today's next one");
  assert.equal(attendanceSession({ ...state, trainings: [] }, at('12:00')), null);
});

test('a note for several sessions reaches each player there once; the week button finds the week\'s groups', () => {
  const g1 = { ...group, memberIds: ['s1', 's2'] };
  const g2 = { ...group, id: 'g2', name: 'keskiviikon keijot', memberIds: ['s2', 's3', 'gone'] };
  const g3 = { ...group, id: 'g3', name: 'ensi viikon ryhmä', memberIds: ['s3'] };
  const students = [student(), student({ id: 's2', name: 'Leo K.' }), student({ id: 's3', name: 'Ella M.' })];
  const a = session('a', today, '09:00', { absences: [{ studentId: 's1', reason: 'poissa' }] });
  const b = session('b', today, '17:00', { groupId: 'g2' });
  const week = koutsiCurrentIsoWeek();
  const nextMonday = weekDates(koutsiAddIsoWeeks(week, 1))[0];
  const state = {
    groups: [g1, g2, g3], students,
    trainings: [a, b, session('c', nextMonday, '10:00', { groupId: 'g3' }), session('own', today, '12:00', { loggedBy: 'player', groupId: 'g3' })],
  };
  assert.deepEqual(presentPlayerIdsOf(state, [a, b]), ['s2', 's3'], 's1 was away, s2 is in both groups but gets one copy');
  assert.deepEqual(weekGroups(state, week).map((g) => g.id).sort(), ['g1', 'g2'], "next week's session and a player's own log don't count");
  assert.deepEqual(groupMemberIds(state, weekGroups(state, week)).sort(), ['s1', 's2', 's3'], 'every member once; an unknown id is left out');
});

test("today's timeline says which sessions are over, running and still to come", () => {
  const g2 = { ...group, id: 'g2', name: 'keskiviikon keijot', time: '15:00', durationMinutes: 60, memberIds: ['s1', 's2'] };
  const state = {
    groups: [group, g2],
    students: [student(), student({ id: 's2', name: 'Leo K.' })],
    trainings: [
      session('late', today, '19:00'),
      session('early', today, '15:00', { groupId: 'g2', absences: [{ studentId: 's2', reason: 'poissa' }] }),
      session('mid', today, '17:00'),
      session('own', today, '12:00', { loggedBy: 'player', groupId: null, studentId: 's1' }),
    ],
  };
  const line = todayTimeline(state, at('17:30'));
  assert.deepEqual(line.map((x) => [x.training.id, x.status]), [['early', 'past'], ['mid', 'now'], ['late', 'upcoming']], "a player's own log is not on the coach's timeline");
  assert.equal(line[0].end, '16:00');
  assert.deepEqual([line[0].roster, line[0].present, line[0].progress], [2, 1, 1]);
  assert.equal(line[1].minutesLeft, 60);
  assert.equal(Math.round(line[1].progress * 100), 33);
  assert.equal(line[2].minutesUntil, 90);
  assert.equal(minutesLabel(25), '25 min');
  assert.equal(minutesLabel(60), '1 h');
  assert.equal(minutesLabel(115), '1 h 55 min');
});

test("tomorrow's timeline: every session still to come, with no 'alkaa … päästä' countdown", () => {
  const tomorrow = koutsiAddDays(today, 1);
  const state = {
    groups: [group],
    students: [student(), student({ id: 's2', name: 'Leo K.' })],
    trainings: [
      session('t-late', tomorrow, '19:15', { absences: [{ studentId: 's2', reason: 'poissa' }] }),
      session('t-early', tomorrow, '12:00'),
      session('t-today', today, '18:00'),
    ],
  };
  const line = dayTimeline(state, tomorrow, at('21:54'));
  assert.deepEqual(line.map((x) => [x.training.id, x.status]), [['t-early', 'upcoming'], ['t-late', 'upcoming']], "today's session stays on today's line");
  assert.deepEqual(line.map((x) => x.minutesUntil), [null, null]);
  assert.equal(line[1].absent, 1, "a player's own 'En pääse' shows on tomorrow's card");
});

test('the Ryhmät week board puts every group under the days it trains, and shows a missing session', () => {
  const week = koutsiCurrentIsoWeek();
  const [mon, tue, wed, thu] = weekDates(week);
  const nextWeek = weekDates(koutsiAddIsoWeeks(week, 1));
  const tueGroup = { ...group, slots: [{ id: 'x', day: 'To', time: '18:00', durationMinutes: 60 }] };
  const wedGroup = { ...group, id: 'g2', name: 'keskiviikon keijot', day: 'Ke', time: '15:00', durationMinutes: 60, slots: [] };
  const newGroup = { ...group, id: 'g3', name: 'uusi ryhmä', day: 'Ma', time: '10:00', slots: [] };
  const noDay = { ...group, id: 'g4', name: 'leiri', day: '', time: '', slots: [] };
  const empty = { ...group, id: 'g5', name: 'ilman treenejä', day: 'Pe', time: '09:00', slots: [] };
  const state = {
    groups: [tueGroup, wedGroup, newGroup, noDay, empty],
    students: [],
    trainings: [
      session('t-tue', tue), // Tuesday's session is there, Thursday's extra slot is not
      session('t-moved', thu, '12:00', { groupId: 'g2' }), // Wednesday's session moved to Thursday
      session('t-new', nextWeek[0], '10:00', { groupId: 'g3' }), // starts next week
      session('t-own', mon, '09:00', { groupId: null, loggedBy: 'player', studentId: 's1' }),
    ],
  };
  const { days, loose } = groupWeekBoard(state, week);
  const cell = (date) => days.find((d) => d.date === date).items.map((it) => `${it.group.id}${it.missing ? `:${it.why}` : ''}`);
  assert.deepEqual(cell(mon), [], 'a group that starts next week is not on this week, nor a player\'s own log');
  assert.deepEqual(cell(tue), ['g1']);
  assert.deepEqual(cell(wed), ['g2:day'], "the moved session's usual day says there is no session that day");
  assert.deepEqual(cell(thu), ['g2', 'g1:day'], 'the moved session sits on its new day, by time');
  assert.deepEqual(cell(days[4].date), ['g5:none'], 'a group with nothing on the calendar still shows on its day');
  assert.deepEqual(loose.map((g) => g.id), ['g4']);
  const later = groupWeekBoard(state, koutsiAddIsoWeeks(week, 2));
  assert.deepEqual(later.days[1].items.map((it) => `${it.group.id}:${it.why}`), ['g1:week'], 'a calendar that ran out shows on the day');
  assert.equal(later.days[0].items[0].group.id, 'g3');
  assert.equal(later.days[0].items[0].why, 'week');
});

test('a homework from the drill bank: drills for the theme first, then ones done alone, as one line', async () => {
  const { homeworkSuggestions, exerciseHomeworkText } = await import('../src/domain/exercises.js');
  const week = koutsiCurrentIsoWeek();
  const g = { ...group, memberIds: ['s1'], themes: [{ year: week.year, week: week.week, title: 'Kakkossyöttö', lead: 'Kierre ennen vauhtia' }] };
  const exercises = [
    { id: 'e1', name: 'Minitennis ristiin', goal: 'Pehmeä aloitus.', playerCount: 2, tags: ['lammittely'] },
    { id: 'e2', name: 'Split step -ajoitus', goal: 'Ajoitus ennen nopeutta.', playerCount: 1, tags: ['liikkuminen'] },
    { id: 'e3', name: 'Ensimmäinen syöttö', goal: '20 ykkössyöttöä.', playerCount: 1, tags: ['syotto'] },
    { id: 'e4', name: 'Kakkossyöttö + suunta', goal: 'Kymmenen ulos, kymmenen keskelle.', playerCount: 1, tags: ['syotto'] },
  ];
  const state = { groups: [g], exercises };
  const picked = homeworkSuggestions(state, ['s1'], { date: koutsiTodayStr() });
  // the theme in the drill's name beats a matching topic
  assert.deepEqual(picked.items.map((i) => [i.exercise.id, i.reason]), [['e4', 'teema'], ['e3', 'teema'], ['e2', 'yksin'], ['e1', null]]);
  assert.equal(picked.theme, 'Kakkossyöttö');
  // nobody picked yet: no theme to go by, drills done alone come first (by name)
  const none = homeworkSuggestions(state, [], { limit: 3 });
  assert.deepEqual(none.items.map((i) => i.exercise.id), ['e3', 'e4', 'e2']);
  assert.equal(none.theme, null);
  assert.equal(exerciseHomeworkText({ name: 'Seinä', goal: ' 30 lyöntiä\n seinään. ' }), 'Seinä: 30 lyöntiä seinään.');
  assert.equal(exerciseHomeworkText({ name: 'Seinä', goal: '' }), 'Seinä');
});

test('Pelaajat lists each player once, under the session nearest to now, with their next one', () => {
  const g = (id, memberIds, time = '17:00') => ({ id, name: id, day: 'Ti', time, durationMinutes: 90, memberIds, slots: [], themes: [] });
  const t = (id, groupId, offset, time, extra = {}) => session(id, koutsiAddDays(today, offset), time, { groupId, ...extra });
  const person = (id, name) => ({ id, name });
  const state = {
    groups: [g('early', ['s1', 's2']), g('late', ['s3', 's1'], '18:30'), g('weekly', ['s4'])],
    students: [person('s5', 'Eero'), person('s4', 'Daniel'), person('s3', 'Cecilia'), person('s2', 'Bea'), person('s1', 'Aino')],
    trainings: [
      t('ended', 'early', 0, '17:00', { absences: [{ studentId: 's2' }] }),
      t('running', 'late', 0, '18:30'),
      t('soon', 'late', 2, '18:30'),
      t('nextWeek', 'early', 7, '17:00'),
      t('yesterdayMorning', 'weekly', -1, '10:00'),
      t('farAway', 'weekly', 8, '17:00'),
      { ...t('own', null, 0, '18:00'), loggedBy: 'player', studentId: 's5' },
    ],
  };
  const { sections, rest } = playerSections(state, at('18:45'));
  assert.deepEqual(sections.map((s) => [s.training.id, s.status, s.players.map((p) => p.student.name)]), [
    ['running', 'now', ['Aino', 'Cecilia']],
    ['ended', 'past', ['Bea']],
  ], 'the session going on first; a later one whose players are all listed already is left out');
  assert.equal(sections[1].minutesAgo, 15);
  assert.equal(sections[1].players[0].absent, true);
  assert.equal(sections[0].players[0].next.id, 'soon', "Aino's next session after the running one");
  assert.equal(sections[1].players[0].next.id, 'nextWeek');
  assert.deepEqual(rest.map((r) => [r.student.name, r.next?.id || null]), [['Daniel', 'farAway'], ['Eero', null]],
    'a session that ended over a day ago and a player\'s own log do not count');
  const earlier = playerSections(state, at('16:00')).sections;
  assert.deepEqual(earlier.map((s) => [s.training.id, s.status, s.minutesUntil]), [['ended', 'upcoming', 60], ['running', 'upcoming', 150]]);
});

test('when a session is, said the way a coach says it', () => {
  const on = (offset, time = '17:00') => ({ date: koutsiAddDays(today, offset), time });
  assert.equal(sessionWhen(on(0, '18:30'), today), 'tänään 18:30');
  assert.equal(sessionWhen(on(1), today), 'huomenna 17:00');
  assert.match(sessionWhen(on(3), today), /^(ma|ti|ke|to|pe|la|su) 17:00$/);
  assert.match(sessionWhen(on(9), today), /^(ma|ti|ke|to|pe|la|su) \d{1,2}\.\d{1,2}\. 17:00$/);
});

test('carryAbsences: a group\'s new weekly time keeps the "En pääse" reports in the same week, as they were', () => {
  const old = [
    session('o1', '2026-11-03', '17:00', { absences: [
      { studentId: 's1', reportedBy: 's1', reportedAt: '2026-11-01T08:00:00.000Z' },
      { studentId: 's2', reportedBy: 'coach', reportedAt: '2026-11-02T08:00:00.000Z' },
    ] }),
    session('o2', '2026-11-05', '17:00', { absences: [{ studentId: 's1', reportedBy: 's1', reportedAt: '2026-11-04T08:00:00.000Z' }] }),
    session('o3', '2026-11-10', '17:00', { absences: [{ studentId: 's3', reportedBy: 's3', reportedAt: '2026-11-02T09:00:00.000Z' }] }),
    session('o4', '2026-11-17', '17:00', { absences: [{ studentId: 's1', reportedBy: 's1', reportedAt: '2026-11-03T09:00:00.000Z' }] }),
  ];
  const fresh = [session('n1', '2026-11-06', '18:00'), session('n2', '2026-11-13', '18:00')];
  const out = carryAbsences(old, fresh);
  assert.deepEqual(out.map((t) => t.absences.map((a) => [a.studentId, a.reportedBy, a.reportedAt])), [
    [['s1', 's1', '2026-11-01T08:00:00.000Z'], ['s2', 'coach', '2026-11-02T08:00:00.000Z']],
    [['s3', 's3', '2026-11-02T09:00:00.000Z']],
  ], 'the first report per player wins; a week with no new session keeps none');
  assert.deepEqual(fresh[0].absences, [], 'the input is not changed');
});
