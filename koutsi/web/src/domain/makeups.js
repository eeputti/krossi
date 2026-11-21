// makeups.js — korvaustunnit: a player who tells in time that they can't come gets a korvauskerta, and
// spends it on a free place in another group's session (by default one of the same level). Pure: runs
// on the state snapshots (CoachState / PlayerState carry `makeups`, see api/contract.js).
//
//   settings { on, noticeHours, validWeeks, scope: 'level' | 'all', perSeason: number | null }
//   Credit   { id, studentId, coachId, reason: 'poissa' | 'annettu', sourceTrainingId, sourceDate, note,
//              createdAt, expiresOn: 'YYYY-MM-DD', usedTrainingId, usedDate, usedAt }
//   Group    gains `maxPlayers` (null = as many places as members: then only absences free a place)
//
// Why the player reports at all: an "En pääse" sent `noticeHours` before the session gives a credit,
// so the coach's attendance list is right before the session starts and the empty place can be used.
// Only group sessions count; private lessons have Vapaat ajat (domain/openSlots.js).
import { koutsiAddDays, koutsiTodayStr } from './core.js';

export const MAKEUP_DEFAULTS = Object.freeze({ on: true, noticeHours: 12, validWeeks: 4, scope: 'level', perSeason: null });
export const NOTICE_CHOICES = [2, 6, 12, 24];
export const VALID_CHOICES = [2, 4, 8];
export const PER_SEASON_CHOICES = [null, 2, 4, 6];

const toInt = (v, fallback) => (Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : fallback);

/** Settings with every field there and sane. */
export function normalizeSettings(raw) {
  const s = raw || {};
  return {
    on: s.on !== false,
    noticeHours: Math.min(72, toInt(s.noticeHours, MAKEUP_DEFAULTS.noticeHours)),
    validWeeks: Math.max(1, Math.min(26, toInt(s.validWeeks, MAKEUP_DEFAULTS.validWeeks))),
    scope: s.scope === 'all' ? 'all' : 'level',
    perSeason: s.perSeason == null || s.perSeason === '' ? null : Math.max(1, toInt(s.perSeason, 1)),
  };
}

/** A session's start as a Date (local time). */
export function sessionStart(training) {
  const [y, m, d] = String(training.date).split('-').map(Number);
  const [h, min] = String(training.time || '00:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, h || 0, min || 0, 0, 0);
}

/** Hours from `at` (Date | ISO) to the session's start; negative once it has started. */
export function hoursBefore(training, at = new Date()) {
  return (sessionStart(training).getTime() - new Date(at).getTime()) / 3_600_000;
}

/** The last moment an "En pääse" still gives a credit. */
export function noticeDeadline(settings, training) {
  return new Date(sessionStart(training).getTime() - normalizeSettings(settings).noticeHours * 3_600_000);
}

/** Credits a player has earned from absences this season (or ever, with no season). */
export function earnedThisSeason(credits, studentId, season = null) {
  return (credits || []).filter((c) => c.studentId === studentId && c.reason === 'poissa'
    && (!season || (c.sourceDate >= season.startsOn && c.sourceDate <= season.endsOn))).length;
}

/**
 * Whether an absence reported at `reportedAt` gives a credit → { ok, why }:
 * why = 'off' | 'private' | 'late' | 'limit' | null.
 */
export function creditDecision(settings, training, reportedAt, { credits = [], studentId = null, season = null } = {}) {
  const s = normalizeSettings(settings);
  if (!s.on) return { ok: false, why: 'off' };
  if (!training?.groupId) return { ok: false, why: 'private' };
  if (hoursBefore(training, reportedAt) < s.noticeHours) return { ok: false, why: 'late' };
  if (s.perSeason != null && studentId && earnedThisSeason(credits, studentId, season) >= s.perSeason) return { ok: false, why: 'limit' };
  return { ok: true, why: null };
}

/** The day a credit from a session on `fromDate` runs out. */
export function creditExpiry(settings, fromDate) {
  return koutsiAddDays(fromDate, normalizeSettings(settings).validWeeks * 7);
}

/** 'kaytetty' (made up already) | 'varattu' (booked, to come) | 'vanhentunut' | 'voimassa'. */
export function creditState(credit, today = koutsiTodayStr()) {
  if (credit.usedTrainingId) return credit.usedDate && credit.usedDate < today ? 'kaytetty' : 'varattu';
  return credit.expiresOn < today ? 'vanhentunut' : 'voimassa';
}

const makeupsOf = (state) => state?.makeups || null;
const creditsOf = (state) => makeupsOf(state)?.credits || [];

/** The players coming to a session to make up (their ids), in booking order. */
export function guestIds(state, training) {
  if (!training) return [];
  return creditsOf(state).filter((c) => c.usedTrainingId === training.id).map((c) => c.studentId);
}

/** Whether a player is in a session as a guest (makes up), not as a member. */
export function isGuest(state, training, studentId) {
  return guestIds(state, training).includes(studentId);
}

/** How many places a group has: its own number, else one per member. */
export function placesOf(group) {
  const n = Number(group?.maxPlayers);
  return Number.isInteger(n) && n > 0 ? n : (group?.memberIds || []).length;
}

/** Free places in a group session: places − members coming − guests. */
export function freePlaces(state, training) {
  const group = (state.allGroups || state.groups || []).find((g) => g.id === training.groupId);
  if (!group) return 0;
  const absent = new Set((training.absences || []).map((a) => a.studentId));
  const membersComing = (group.memberIds || []).filter((id) => !absent.has(id)).length;
  const guests = guestIds(state, training).filter((id) => !absent.has(id)).length;
  return Math.max(0, placesOf(group) - membersComing - guests);
}

/**
 * The sessions a player can make up in → [{ training, group, free }], soonest first: group sessions of
 * the coach from `now` + 1 h on and until `until` (a credit's last day), not the player's own groups, with
 * a free place, of the same level as one of the player's groups unless the coach allows all groups,
 * and not one the player has booked already. Run on the coach's state (the backend lists them for the
 * player, who can't read other groups).
 */
export function bookableSessions(state, studentId, { until, now = new Date(), settings = makeupsOf(state)?.settings, limit = 12 } = {}) {
  const s = normalizeSettings(settings);
  if (!s.on) return [];
  const groups = state.allGroups || state.groups || [];
  const own = groups.filter((g) => (g.memberIds || []).includes(studentId));
  const ownIds = new Set(own.map((g) => g.id));
  const student = (state.students || []).find((x) => x.id === studentId);
  const levels = new Set([...own.map((g) => g.level), student?.level].filter(Boolean));
  const booked = new Set(creditsOf(state).filter((c) => c.studentId === studentId && c.usedTrainingId).map((c) => c.usedTrainingId));
  const from = now.getTime() + 3_600_000;
  return (state.trainings || [])
    .filter((t) => t.groupId && t.loggedBy !== 'player' && !ownIds.has(t.groupId) && !booked.has(t.id)
      && (!until || t.date <= until) && sessionStart(t).getTime() >= from)
    .map((t) => ({ training: t, group: groups.find((g) => g.id === t.groupId) || null }))
    .filter((x) => x.group && (s.scope === 'all' || levels.size === 0 || levels.has(x.group.level)))
    .map((x) => ({ ...x, free: freePlaces(state, x.training) }))
    .filter((x) => x.free > 0)
    .sort((a, b) => sessionStart(a.training) - sessionStart(b.training))
    .slice(0, limit);
}

/** The credit a booking on `date` uses: the usable one that runs out first and still covers the day. */
export function creditForBooking(credits, studentId, date, today = koutsiTodayStr()) {
  return (credits || [])
    .filter((c) => c.studentId === studentId && creditState(c, today) === 'voimassa' && c.expiresOn >= date)
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn))[0] || null;
}

/** A booked make-up can be cancelled (and the credit comes back) until the notice limit. */
export function canCancel(settings, training, now = new Date()) {
  return hoursBefore(training, now) >= normalizeSettings(settings).noticeHours;
}

/** How many make-up guests are coming from today on (the coach's Lisää row). */
export function comingGuestCount(state, today = koutsiTodayStr()) {
  return creditsOf(state).filter((c) => c.usedTrainingId && (c.usedDate || '') >= today).length;
}

/** A player's credits sorted for showing: usable first (soonest to run out), then booked, then the rest. */
export function playerCredits(state, studentId, today = koutsiTodayStr()) {
  const order = { voimassa: 0, varattu: 1, kaytetty: 2, vanhentunut: 3 };
  return creditsOf(state).filter((c) => c.studentId === studentId)
    .map((c) => ({ ...c, state: creditState(c, today) }))
    .sort((a, b) => order[a.state] - order[b.state] || String(a.expiresOn).localeCompare(String(b.expiresOn)));
}

/** "Voimassa ke 17.12. asti" style end of a credit, short. */
export const hoursLabel = (h) => (h === 1 ? '1 tunti' : `${h} tuntia`);
export const weeksLabel = (w) => (w === 1 ? '1 viikko' : `${w} viikkoa`);

/** One line on the rules for players and the coach: "Ilmoita 12 tuntia ennen, kerta on voimassa 4 viikkoa." */
export function rulesLine(settings) {
  const s = normalizeSettings(settings);
  if (!s.on) return 'Korvaustunnit eivät ole käytössä.';
  const scope = s.scope === 'all' ? 'mihin tahansa ryhmään, jossa on tilaa' : 'saman tason ryhmään, jossa on tilaa';
  const limit = s.perSeason ? ` Enintään ${s.perSeason} kertaa kaudessa.` : '';
  return `Kun ilmoitat poissaolosta viimeistään ${hoursLabel(s.noticeHours)} ennen, saat korvauskerran ${scope}. Kerta on voimassa ${weeksLabel(s.validWeeks)}.${limit}`;
}

/** Why an absence gave no credit, in the player's words. */
export function noCreditText(why, settings) {
  const s = normalizeSettings(settings);
  if (why === 'late') return `Korvauskertaa ei tule, koska ilmoitus tuli alle ${hoursLabel(s.noticeHours)} ennen treeniä.`;
  if (why === 'limit') return `Tämän kauden ${s.perSeason} korvauskertaa on jo käytetty.`;
  return '';
}
