// Korvaustunnit and the AI helpers of the simpler Koutsi (demo only for now, src/app/preview.js): the rules
// (domain/makeups.js), the demo backend's whole loop (an "En pääse" in time gives a credit, a free place is
// booked, the coach sees the guest, cancelling gives the credit back), the plain-rule AI examples
// (domain/aiLocal.js) and the mirror input (domain/mirror.js, no player names).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { koutsiAddDays, koutsiIsoWeekOfDateStr, koutsiTodayStr } from '../src/domain/core.js';
import {
  bookableSessions, canCancel, creditDecision, creditExpiry, creditForBooking, creditState, freePlaces, guestIds, normalizeSettings, placesOf, rulesLine,
} from '../src/domain/makeups.js';
import { sessionRoster } from '../src/domain/week.js';
import { localFeedbackDrafts, localWeekMirror, nameStem, sentencesOf } from '../src/domain/aiLocal.js';
import { weekMirrorInput } from '../src/domain/mirror.js';

const at = (date, time) => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number); return new Date(y, m - 1, d, h, mi); };
const T = (id, groupId, date, time, extra = {}) => ({ id, groupId, date, time, durationMinutes: 60, type: 'Ryhmätreeni', loggedBy: 'coach', studentId: null, coachId: 'c', absences: [], ...extra });
const G = (id, level, memberIds, extra = {}) => ({ id, name: id, level, day: 'Ti', time: '17:00', durationMinutes: 60, memberIds, ...extra });

test('settings fall back to the defaults and stay in range', () => {
  assert.deepEqual(normalizeSettings(null), { on: true, noticeHours: 12, validWeeks: 4, scope: 'level', perSeason: null });
  assert.deepEqual(normalizeSettings({ on: false, noticeHours: 500, validWeeks: 0, scope: 'x', perSeason: '3' }), { on: false, noticeHours: 72, validWeeks: 1, scope: 'level', perSeason: 3 });
  assert.match(rulesLine({}), /12 tuntia ennen.*4 viikkoa/);
  assert.equal(rulesLine({ on: false }), 'Korvaustunnit eivät ole käytössä.');
});

test('an absence gives a credit only for a group session, in time, under the limit', () => {
  const t = T('t1', 'g1', '2026-11-24', '17:00');
  assert.deepEqual(creditDecision({}, t, at('2026-11-23', '20:00')), { ok: true, why: null });
  assert.deepEqual(creditDecision({}, t, at('2026-11-24', '09:00')), { ok: false, why: 'late' }, '8 h before is too late with 12 h');
  assert.deepEqual(creditDecision({ noticeHours: 6 }, t, at('2026-11-24', '09:00')), { ok: true, why: null });
  assert.deepEqual(creditDecision({}, { ...t, groupId: null, studentId: 's' }, at('2026-11-20', '09:00')), { ok: false, why: 'private' });
  assert.deepEqual(creditDecision({ on: false }, t, at('2026-11-20', '09:00')), { ok: false, why: 'off' });
  const credits = [{ studentId: 's', reason: 'poissa', sourceDate: '2026-11-03' }, { studentId: 's', reason: 'poissa', sourceDate: '2026-11-10' }];
  assert.deepEqual(creditDecision({ perSeason: 2 }, t, at('2026-11-20', '09:00'), { credits, studentId: 's' }), { ok: false, why: 'limit' });
  assert.equal(creditExpiry({ validWeeks: 4 }, '2026-11-24'), '2026-12-22');
});

test('free places, guests and who can make up where', () => {
  const groups = [G('ti', 'Edistynyt', ['maria', 'a', 'b']), G('pe', 'Edistynyt', ['c', 'd'], { maxPlayers: 4 }), G('alk', 'Aloittelija', ['e'], { maxPlayers: 6 })];
  const trainings = [
    T('ti1', 'ti', '2026-11-24', '17:00'),
    T('pe1', 'pe', '2026-11-27', '17:00'),
    T('pe2', 'pe', '2026-12-04', '17:00', { absences: [{ studentId: 'c' }] }),
    T('alk1', 'alk', '2026-11-26', '19:30'),
    T('pe0', 'pe', '2026-11-20', '17:00'),
  ];
  const credits = [{ id: 'k1', studentId: 'x', usedTrainingId: 'pe1', usedDate: '2026-11-27' }];
  const state = { groups, trainings, students: [{ id: 'maria', level: 'Edistynyt' }, { id: 'x', name: 'X' }], makeups: { settings: {}, credits } };
  assert.equal(placesOf(groups[0]), 3, 'no number: one place per member');
  assert.equal(freePlaces(state, trainings[0]), 0);
  assert.equal(freePlaces(state, trainings[1]), 1, '4 places − 2 members − 1 guest');
  assert.equal(freePlaces(state, trainings[2]), 3, 'an absence frees a place');
  assert.deepEqual(guestIds(state, trainings[1]), ['x']);
  const now = at('2026-11-22', '12:00');
  const options = bookableSessions(state, 'maria', { until: '2026-12-31', now });
  assert.deepEqual(options.map((o) => o.training.id), ['pe1', 'pe2'], 'same level only, not her own group, not the past');
  assert.deepEqual(bookableSessions(state, 'maria', { until: '2026-11-30', now }).map((o) => o.training.id), ['pe1'], 'until the credit runs out');
  assert.deepEqual(bookableSessions({ ...state, makeups: { settings: { scope: 'all' }, credits } }, 'maria', { until: '2026-12-31', now }).map((o) => o.training.id), ['alk1', 'pe1', 'pe2']);
});

test('the roster shows guests after the members', () => {
  const state = {
    groups: [G('pe', 'Edistynyt', ['c', 'd'])],
    students: [{ id: 'c', name: 'Cecilia' }, { id: 'd', name: 'Daniel' }, { id: 'x', name: 'Aatu' }],
    trainings: [], makeups: { credits: [{ studentId: 'x', usedTrainingId: 'pe1' }] },
  };
  assert.deepEqual(sessionRoster(state, T('pe1', 'pe', '2026-11-27', '17:00')).map((s) => s.name), ['Cecilia', 'Daniel', 'Aatu']);
  assert.deepEqual(sessionRoster({ ...state, makeups: null }, T('pe1', 'pe', '2026-11-27', '17:00')).map((s) => s.name), ['Cecilia', 'Daniel'], 'nothing changes without korvaustunnit');
});

test('credit states and which one a booking uses', () => {
  const today = '2026-11-22';
  assert.equal(creditState({ expiresOn: '2026-11-30' }, today), 'voimassa');
  assert.equal(creditState({ expiresOn: '2026-11-20' }, today), 'vanhentunut');
  assert.equal(creditState({ usedTrainingId: 't', usedDate: '2026-11-25' }, today), 'varattu');
  assert.equal(creditState({ usedTrainingId: 't', usedDate: '2026-11-21' }, today), 'kaytetty');
  const credits = [{ id: 'late', studentId: 's', expiresOn: '2026-12-20' }, { id: 'soon', studentId: 's', expiresOn: '2026-11-28' }];
  assert.equal(creditForBooking(credits, 's', '2026-11-27', today).id, 'soon');
  assert.equal(creditForBooking(credits, 's', '2026-12-05', today).id, 'late');
  assert.equal(creditForBooking(credits, 's', '2026-12-25', today), null);
  assert.equal(canCancel({}, T('t', 'g', '2026-11-24', '17:00'), at('2026-11-24', '04:00')), true);
  assert.equal(canCancel({}, T('t', 'g', '2026-11-24', '17:00'), at('2026-11-24', '06:00')), false);
});

test('demo: the seed tells the story, and a player can book, cancel and earn a credit', async () => {
  const { backend, configureDemo } = await import('../src/api/demo/index.js');
  const { COACH, PLAYER } = await import('../src/api/demo/seed.js');
  configureDemo({ role: 'coach', latency: 0 });
  const coach = await backend.coach.load(COACH);
  assert.equal(coach.makeups.ready, true);
  const leo = coach.makeups.credits.find((c) => c.studentId === 'demo-s-leo' && c.usedTrainingId);
  assert.ok(leo, 'Leo comes to make up');
  const leoSession = coach.trainings.find((t) => t.id === leo.usedTrainingId);
  assert.ok(sessionRoster(coach, leoSession).some((s) => s.id === 'demo-s-leo'), 'and is on that session\'s list');
  assert.ok(!coach.makeups.credits.some((c) => c.studentId === 'demo-s-lumi'), 'an absence the coach marked afterwards gives nothing');
  await assert.rejects(() => backend.makeups.book(leoSession.id), /demossa/);
  assert.equal(await backend.makeups.grant(COACH, ['demo-s-aino', 'demo-s-eetu'], { note: 'Halli suljettu' }), 2);

  configureDemo({ role: 'player', latency: 0 });
  let me = await backend.player.load(PLAYER);
  const credit = me.makeups.credits.find((c) => !c.usedTrainingId);
  assert.ok(credit && credit.expiresOn === koutsiAddDays(koutsiTodayStr(), 10), 'Maria has one that runs out soon');
  assert.ok(me.makeups.options.length > 0, 'and free places to pick from');
  assert.ok(me.makeups.options.every((o) => o.groupName !== 'Aikuiset edistyneet'), 'not in her own groups');
  const pick = me.makeups.options[0];
  const { creditId } = await backend.makeups.book(pick.trainingId);
  me = await backend.player.load(PLAYER);
  const booked = me.trainings.find((t) => t.makeup?.creditId === creditId);
  assert.ok(booked && booked.date === pick.date, 'the make-up is one of her own sessions now');
  assert.equal(booked.groupId, null);
  await assert.rejects(() => backend.makeups.book(me.makeups.options[0]?.trainingId || pick.trainingId), /korvauskertaa|mahdu/);
  if (canCancel(me.makeups.settings, booked)) {
    await backend.makeups.cancel(creditId);
    me = await backend.player.load(PLAYER);
    assert.ok(me.makeups.credits.some((c) => c.id === creditId && !c.usedTrainingId), 'cancelling gives the credit back');
  }
  const next = me.trainings.filter((t) => t.groupId && t.loggedBy !== 'player' && !t.makeup && at(t.date, t.time) > new Date(Date.now() + 13 * 3_600_000))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
  const before = me.makeups.credits.length;
  await backend.attendance.set([next.id], PLAYER, 'poissa');
  me = await backend.player.load(PLAYER);
  assert.equal(me.makeups.credits.length, before + 1, 'an "En pääse" in time gives a credit');
  await backend.attendance.set([next.id], PLAYER, 'paikalla');
  me = await backend.player.load(PLAYER);
  assert.equal(me.makeups.credits.length, before, '"Pääsen sittenkin" takes it back');
});

test('Sanele palaute without AI: names in any form, everyone, homework', () => {
  assert.equal(nameStem('Matti Virtanen'), 'mat');
  assert.equal(nameStem('Liisa'), 'lii');
  assert.equal(nameStem('Aleksi'), 'alek');
  assert.deepEqual(sentencesOf('Hyvä treeni. Matilla kämmen myöhässä ja sitten Liisan syöttö nousi'), ['Hyvä treeni.', 'Matilla kämmen myöhässä', 'Liisan syöttö nousi']);
  const players = [{ id: 'm', name: 'Matti Virtanen' }, { id: 'l', name: 'Liisa Koski' }];
  const { drafts } = localFeedbackDrafts({ transcript: 'Kaikille: split step ennen lyöntiä. Matilla kämmen jää myöhäiseksi. Kotiläksyksi 30 varjolyöntiä. Liisan syöttö nousi hienosti.', players });
  assert.deepEqual(drafts.map((d) => [d.studentId, d.kind]), [[null, 'huomio'], ['m', 'huomio'], ['m', 'laksy'], ['l', 'huomio']]);
  assert.equal(drafts[2].text, 'Kotiläksyksi 30 varjolyöntiä.');
});

test('Viikon peili: the input has no names, the example reads the numbers', () => {
  const today = koutsiTodayStr();
  const d = (n) => koutsiAddDays(today, n);
  const state = {
    groups: [{ id: 'g', name: 'Juniorit', level: 'Aloittelija', memberIds: ['s1', 's2'], themes: [] }],
    trainings: [T('t1', 'g', d(-1), '08:00'), T('t0', 'g', d(-8), '08:00')],
    students: [
      { id: 's1', name: 'Salainen Nimi', moods: [{ score: 2, note: 'Liikaa jonottamista', trainingId: 't1' }, { score: 5, note: '', trainingId: 't0' }], wishHistory: [] },
      { id: 's2', name: 'Toinen Nimi', moods: [{ score: 3, note: 'Jonossa seisottiin', trainingId: 't1' }, { score: 5, note: '', trainingId: 't0' }], wishHistory: [] },
    ],
    weekNotes: [],
  };
  const input = weekMirrorInput(state, koutsiIsoWeekOfDateStr(d(-1)), new Date());
  assert.ok(!JSON.stringify(input).includes('Nimi'), 'no player names leave');
  assert.equal(input.groups.length, 1);
  assert.equal(input.groups[0].moodAverage, 2.5);
  const out = localWeekMirror(input);
  assert.ok(out.observations.length >= 1);
  assert.equal(out.tryNext.title, 'Vähemmän jonottamista');
});
