// makeups.js — korvaustunnit in the demo (domain/makeups.js has the rules). The seed's own absences
// tell the story: every absence a player reported in time gave a korvauskerta. Leo spends his on the
// next Thursday's Aikuiset edistyneet (Tommi is away), Venla already made one up last week, and Maria
// has one that runs out in ten days, so the player demo opens with "Valitse korvaava treeni".
import { koutsiAddDays, koutsiTodayStr } from '../../domain/core.js';
import {
  bookableSessions, canCancel, creditDecision, creditExpiry, creditForBooking, MAKEUP_DEFAULTS, normalizeSettings, sessionStart,
} from '../../domain/makeups.js';
import { ApiError } from '../errors.js';
import { COACH, PLAYER } from './seed.js';

let seq = 0;
const newId = () => `mk-${Date.now().toString(36)}-${(seq += 1)}`;

// Places per group in the demo (the members' count when a group isn't listed): the adult groups have
// one or two places more than members, the juniors a few, the Friday match night is full.
const PLACES = { 'Aikuiset edistyneet': 5, 'Aikuiset jatko': 6, 'Aikuiset aamupäivä': 6, 'Aikuiset alkeet': 6, Pelipäivä: 8, 'Juniorit oranssi': 8, 'Juniorit vihreä': 8, 'Juniorit punainen': 6 };

const credit = (s, absence, t, extra = {}) => ({
  id: newId(), studentId: absence.studentId, coachId: COACH, reason: 'poissa', sourceTrainingId: t.id, sourceDate: t.date, note: '',
  createdAt: absence.reportedAt || absence.updatedAt, expiresOn: creditExpiry(s.makeups.settings, t.date),
  usedTrainingId: null, usedDate: null, usedAt: null, ...extra,
});

/** Places for the groups and a credit for every absence the seed's players reported in time. */
export function seedMakeups(s) {
  s.makeups = { settings: { ...MAKEUP_DEFAULTS }, credits: [] };
  s.groups.forEach((g) => { g.maxPlayers = PLACES[g.name] ?? null; });
  const today = koutsiTodayStr();
  s.trainings.filter((t) => t.groupId && t.loggedBy !== 'player').forEach((t) => {
    (t.absences || []).forEach((a) => {
      if (a.reportedBy !== a.studentId) return; // the coach marked it afterwards: no notice, no credit
      if (creditDecision(s.makeups.settings, t, a.reportedAt || a.updatedAt).ok) s.makeups.credits.push(credit(s, a, t));
    });
  });
  const groupNamed = (name) => s.groups.filter((g) => g.name === name).map((g) => g.id);
  const sessions = (ids) => s.trainings.filter((t) => ids.includes(t.groupId)).sort((a, b) => sessionStart(a) - sessionStart(b));
  const book = (studentId, training) => {
    const c = s.makeups.credits.find((x) => x.studentId === studentId && !x.usedTrainingId);
    if (c && training) Object.assign(c, { usedTrainingId: training.id, usedDate: training.date, usedAt: new Date(sessionStart(training).getTime() - 2 * 86_400_000).toISOString() });
  };
  // Leo → the next Thursday's edistyneet; Venla made one up in last week's aamupäivä
  const edisTo = s.groups.find((g) => g.name === 'Aikuiset edistyneet' && g.day === 'To');
  book('demo-s-leo', edisTo && sessions([edisTo.id]).find((t) => t.date >= today));
  const venla = s.trainings.find((t) => t.absences?.some((a) => a.studentId === 'demo-s-venla'));
  if (venla) book('demo-s-venla', sessions(groupNamed('Aikuiset aamupäivä')).filter((t) => t.date < today && t.date > venla.date).pop() || null);
  // Maria's credit runs out in ten days (so the next Friday's Pelipäivä still fits), and the player demo shows it first
  const maria = s.makeups.credits.find((c) => c.studentId === PLAYER && !c.usedTrainingId);
  if (maria) maria.expiresOn = koutsiAddDays(today, 10);
  return s;
}

/** The coach's view: every credit and the rules. */
export function coachMakeups(s) {
  return { ready: true, settings: normalizeSettings(s.makeups.settings), credits: s.makeups.credits };
}

/**
 * The player's view: their own credits, the sessions they can book (listed from the coach's side: a
 * player can't read other groups) and their booked make-ups as their own sessions, so Koti and Viikko
 * show them like any other.
 */
export function playerMakeups(s, studentId) {
  const settings = normalizeSettings(s.makeups.settings);
  const credits = s.makeups.credits.filter((c) => c.studentId === studentId);
  const today = koutsiTodayStr();
  const usable = credits.filter((c) => !c.usedTrainingId && c.expiresOn >= today);
  const until = usable.map((c) => c.expiresOn).sort().pop() || null;
  const options = until ? bookableSessions(s, studentId, { until, settings }).map(({ training, group, free }) => ({
    trainingId: training.id, date: training.date, time: training.time, durationMinutes: training.durationMinutes || group.durationMinutes || 60,
    groupName: group.name, level: group.level, free,
  })) : [];
  const booked = credits.filter((c) => c.usedTrainingId).map((c) => {
    const t = s.trainings.find((x) => x.id === c.usedTrainingId);
    const g = t && s.groups.find((x) => x.id === t.groupId);
    return t ? { ...t, groupId: null, studentId, type: `Korvaustunti, ${g?.name || 'ryhmä'}`, makeup: { creditId: c.id, groupName: g?.name || '', level: g?.level || '' }, absences: [] } : null;
  }).filter(Boolean);
  return { makeups: { ready: true, settings, credits, options }, makeupTrainings: booked };
}

/** An absence was saved: a credit when it came in time, and none left over when the player comes after all. */
export function afterAbsence(s, trainingIds, studentId, status, reportedBy) {
  const ids = new Set(trainingIds);
  if (status === 'paikalla') {
    s.makeups.credits = s.makeups.credits.filter((c) => !(c.studentId === studentId && ids.has(c.sourceTrainingId) && !c.usedTrainingId && c.reason === 'poissa'));
    return;
  }
  if (reportedBy !== studentId) return;
  s.trainings.filter((t) => ids.has(t.id)).forEach((t) => {
    if (s.makeups.credits.some((c) => c.studentId === studentId && c.sourceTrainingId === t.id)) return;
    const decision = creditDecision(s.makeups.settings, t, new Date(), { credits: s.makeups.credits, studentId });
    if (decision.ok) s.makeups.credits.push(credit(s, { studentId, reportedAt: new Date().toISOString() }, t));
  });
}

export const makeupOps = {
  saveSettings(s, settings) { s.makeups.settings = normalizeSettings(settings); },
  setPlaces(s, groupId, maxPlayers) {
    const g = s.groups.find((x) => x.id === groupId);
    if (!g) throw new ApiError('Ryhmää ei löytynyt.', { code: 'not_found' });
    const n = maxPlayers == null || maxPlayers === '' ? null : Number(maxPlayers);
    if (n != null && (!Number.isInteger(n) || n < 1 || n > 40)) throw new ApiError('Paikkoja voi olla 1–40.');
    g.maxPlayers = n;
  },
  grant(s, studentIds, { note = '' } = {}) {
    const today = koutsiTodayStr();
    const ids = [...new Set(studentIds || [])].filter((id) => s.students.some((x) => x.id === id));
    if (!ids.length) throw new ApiError('Valitse ensin pelaajat.');
    ids.forEach((studentId) => s.makeups.credits.push({
      id: newId(), studentId, coachId: COACH, reason: 'annettu', sourceTrainingId: null, sourceDate: today, note: String(note || '').slice(0, 200),
      createdAt: new Date().toISOString(), expiresOn: creditExpiry(s.makeups.settings, today), usedTrainingId: null, usedDate: null, usedAt: null,
    }));
    return ids.length;
  },
  remove(s, creditId) { s.makeups.credits = s.makeups.credits.filter((c) => c.id !== creditId); },
  book(s, studentId, trainingId) {
    const settings = normalizeSettings(s.makeups.settings);
    const t = s.trainings.find((x) => x.id === trainingId);
    if (!t) throw new ApiError('Treeniä ei löytynyt. Se on ehkä peruttu.', { code: 'not_found' });
    const c = creditForBooking(s.makeups.credits, studentId, t.date);
    if (!c) throw new ApiError('Sinulla ei ole voimassa olevaa korvauskertaa tälle päivälle.');
    const ok = bookableSessions(s, studentId, { until: c.expiresOn, settings, limit: 999 }).some((x) => x.training.id === trainingId);
    if (!ok) throw new ApiError('Tähän treeniin ei enää mahdu. Valitse toinen.', { code: 'full' });
    Object.assign(c, { usedTrainingId: t.id, usedDate: t.date, usedAt: new Date().toISOString() });
    return { creditId: c.id };
  },
  cancel(s, studentId, creditId) {
    const c = s.makeups.credits.find((x) => x.id === creditId && x.studentId === studentId);
    const t = c && s.trainings.find((x) => x.id === c.usedTrainingId);
    if (!c || !t) return;
    if (!canCancel(s.makeups.settings, t)) throw new ApiError(`Korvaustunnin voi perua viimeistään ${normalizeSettings(s.makeups.settings).noticeHours} tuntia ennen. Kerro valmentajalle, jos et pääse.`);
    Object.assign(c, { usedTrainingId: null, usedDate: null, usedAt: null });
  },
};

export { PLAYER };
