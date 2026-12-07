// gameSuggestions.js — "Sinulle sopiva peli": a ready game to propose to one well-fitting player.
//
// Pure functions, like matching.js: no I/O and no clock — `now` comes in. A suggestion is the
// player (suggestPlayers' pick: high score, level close, a time in common) plus a concrete game
// for the two of you: the first shared time in the coming week (tomorrow at the earliest), the
// place I play at most, and the kind of game my play styles ask for. The player edits any of it
// before sending; nothing is created until they tap Lähetä kutsu (CreateGameSheet ?ehdotus=1).
//
// Players already in one of my coming games, the ones I sent a suggestion to or snoozed ("Ei nyt",
// a week) are left out, so the card never proposes the same person twice in a row.

import { AVAILABILITY_SLOTS } from '../lib/constants.js';
import { suggestPlayers } from './matching.js';

const FLEX = 'joustavasti';
const SLOT_ORDER = AVAILABILITY_SLOTS.map((s) => s.value).filter((v) => v !== FLEX);
const DAYS_AHEAD = 7;

/** Where a slot starts on a day that has it: [hour, minute], and whether it is a weekend slot. */
const SLOT_START = {
  aamuvirkku: { at: [7, 0], days: 'all' },
  arkiaamut: { at: [10, 0], days: 'weekday' },
  arkipäivät: { at: [13, 0], days: 'weekday' },
  'arki-iltapäivät': { at: [16, 0], days: 'weekday' },
  'arki-illat': { at: [19, 0], days: 'weekday' },
  viikonloppuaamut: { at: [10, 0], days: 'weekend' },
  viikonloppupäivät: { at: [13, 0], days: 'weekend' },
  viikonloppuiltapäivät: { at: [16, 0], days: 'weekend' },
  viikonloppuillat: { at: [19, 0], days: 'weekend' },
};
// Nobody told us when: a weekday evening, the most common time to play.
const FALLBACK_SLOTS = ['arki-illat'];

/** The slots both can play: shared ones, or the other side's when one of us is flexible. */
export function sharedSlots(mine = [], theirs = []) {
  const a = mine.filter((s) => s !== FLEX);
  const b = theirs.filter((s) => s !== FLEX);
  const flexA = mine.includes(FLEX) || a.length === 0;
  const flexB = theirs.includes(FLEX) || b.length === 0;
  const both = SLOT_ORDER.filter((s) => a.includes(s) && b.includes(s));
  if (both.length) return both;
  if (flexA && b.length) return SLOT_ORDER.filter((s) => b.includes(s));
  if (flexB && a.length) return SLOT_ORDER.filter((s) => a.includes(s));
  if (flexA && flexB) return FALLBACK_SLOTS;
  return [];
}

/** The first start time in `slots` from tomorrow on, within a week → Date | null. */
export function nextSlotTime(slots, now) {
  if (!slots.length) return null;
  const day0 = new Date(now);
  day0.setHours(0, 0, 0, 0);
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const day = new Date(day0);
    day.setDate(day0.getDate() + i);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    for (const slot of SLOT_ORDER) {
      if (!slots.includes(slot)) continue;
      const def = SLOT_START[slot];
      if (def.days === 'weekday' && weekend) continue;
      if (def.days === 'weekend' && !weekend) continue;
      const at = new Date(day);
      at.setHours(def.at[0], def.at[1], 0, 0);
      return at;
    }
  }
  return null;
}

/** The kind of game my play styles ask for: a rally if I only rally, else singles. */
export function suggestedType(me) {
  const styles = me?.playStyles || [];
  if (styles.includes('pallottelu') && !styles.some((s) => ['matsit', 'kaksinpeli', 'kaikki käy'].includes(s))) return 'pallottelu';
  return 'kaksinpeli';
}

/**
 * Where to propose: the place I've played at most (my games, newest list first, ties keep that
 * order), else the first hall of my city, else null (place agreed in the chat).
 * @param {{ locationName: string, locationType: string }[]} myGames
 * @param {{ name: string }[]} cityVenues   INDOOR_VENUES of my city
 */
export function suggestedPlace(myGames = [], cityVenues = []) {
  const counts = new Map();
  for (const g of myGames) {
    const name = (g?.locationName || '').trim();
    if (!name || g.locationType === 'missä vain') continue;
    const prev = counts.get(name) || { n: 0, type: g.locationType };
    counts.set(name, { n: prev.n + 1, type: prev.type });
  }
  let best = null;
  for (const [name, { n, type }] of counts) if (!best || n > best.n) best = { name, n, type };
  if (best) return { name: best.name, locationType: best.type };
  if (cityVenues[0]) return { name: cityVenues[0].name, locationType: 'sisätennis' };
  return null;
}

/**
 * Up to `max` ready games to propose, best fit first.
 * @param {Object} me              my Profile
 * @param {Object[]} players       api.players.list({ city })
 * @param {Object} opts
 * @param {number} opts.now
 * @param {Object[]} [opts.partners]   api.players.listPartners()
 * @param {Object[]} [opts.myGames]    my upcoming + past games (for the place, and who is busy with me)
 * @param {Object[]} [opts.cityVenues]
 * @param {Iterable<string>} [opts.skip]  player ids to leave out (sent / snoozed)
 * @param {Object[]} [opts.invites]      pending invites to me (GameInvite[]): their creators wait on my answer
 * @param {{gameId: string, userId: string}[]} [opts.sentInvites]  pending invites I sent: they wait on theirs
 * @returns {{ player: Object, score: number, reasons: Object[], at: Date, type: string, place: {name: string, locationType: string}|null }[]}
 */
export function suggestGames(me, players, { now, partners, myGames = [], upcoming = [], cityVenues = [], skip = [], invites = [], sentInvites = [], max = 3 } = {}) {
  if (!me) return [];
  const skipIds = new Set(skip);
  // Somebody already in one of my coming games (either side) needs no proposal now.
  for (const g of upcoming) {
    if (g?.status === 'cancelled') continue;
    if (g?.creator?.id) skipIds.add(g.creator.id);
    for (const p of g?.participants || []) skipIds.add(p.id);
  }
  // An invite still waiting for an answer, either way, is already a proposal: don't make another.
  for (const inv of invites) if (inv?.game?.creator?.id) skipIds.add(inv.game.creator.id);
  const comingIds = new Set(upcoming.filter((g) => g?.status !== 'cancelled').map((g) => g?.id));
  for (const s of sentInvites) if (s && comingIds.has(s.gameId)) skipIds.add(s.userId);
  const pool = (players || []).filter((p) => p && p.id !== me.id && !skipIds.has(p.id));
  const place = suggestedPlace(myGames, cityVenues);
  const type = suggestedType(me);
  const out = [];
  for (const pick of suggestPlayers(me, pool, { now, partners, max: pool.length })) {
    const at = nextSlotTime(sharedSlots(me.availability, pick.player.availability), now);
    if (!at) continue;
    out.push({ ...pick, at, type, place });
    if (out.length >= max) break;
  }
  return out;
}

// ── Remembering what was sent or snoozed (this browser only) ─────────────────

const STORE_KEY = 'krossi_game_suggestions_v1';
const SNOOZE_MS = 7 * 86_400_000;

function readStore(storage) {
  try {
    const raw = JSON.parse(storage?.getItem(STORE_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

/** Player ids still hidden at `now` (sent or "Ei nyt" within the last week). */
export function hiddenIds(storage, now) {
  const store = readStore(storage);
  return Object.entries(store).filter(([, until]) => Number(until) > now).map(([id]) => id);
}

/** Hides a player for a week (sent a suggestion, or "Ei nyt"). Old entries are dropped. */
export function hidePlayer(storage, id, now) {
  if (!storage || !id) return;
  const store = Object.fromEntries(Object.entries(readStore(storage)).filter(([, until]) => Number(until) > now));
  store[id] = now + SNOOZE_MS;
  try { storage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* private mode: forget */ }
}
