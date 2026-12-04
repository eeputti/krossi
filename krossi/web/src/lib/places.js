// Places to play: halls (INDOOR_VENUES) and outdoor courts (HELSINKI_OUTDOOR_COURTS) of a city,
// a search over them and the one-line description shown under a place in the pickers.
import { INDOOR_VENUES } from './constants.js';
import { HELSINKI_OUTDOOR_COURTS } from './outdoorCourts.js';

const OUTDOOR_BY_CITY = { Helsinki: HELSINKI_OUTDOOR_COURTS };

const squash = (s) => String(s || '').toLocaleLowerCase('fi').replace(/[^a-z0-9åäö]/g, '');

/** Halls or outdoor courts of a city, in their list order. */
export function cityPlaces(city, locationType) {
  if (locationType === 'sisätennis') return INDOOR_VENUES.filter((v) => v.city === city);
  if (locationType === 'ulkotennis') return OUTDOOR_BY_CITY[city] || [];
  return [];
}

/** The known place with this name (any type) in the city → { ...place, locationType } | null. */
export function findPlace(city, name) {
  const key = squash(name);
  if (!key) return null;
  const hall = INDOOR_VENUES.find((v) => v.city === city && squash(v.name) === key);
  if (hall) return { ...hall, locationType: 'sisätennis' };
  const court = (OUTDOOR_BY_CITY[city] || []).find((v) => squash(v.name) === key);
  return court ? { ...court, locationType: 'ulkotennis' } : null;
}

/**
 * Places matching what was typed: name or district starting with a word of it first, then
 * anything containing it. An empty query gives the list's own order. At most `max`.
 */
export function searchPlaces(places, query, max = 6) {
  const q = squash(query);
  if (!q) return places.slice(0, max);
  const scored = [];
  places.forEach((p, i) => {
    const words = `${p.name} ${p.district || ''} ${p.area || ''}`.split(/[\s()/,-]+/).map(squash).filter(Boolean);
    const all = squash(`${p.name} ${p.district || ''} ${p.area || ''}`);
    let score = -1;
    if (words.some((w) => w.startsWith(q))) score = 2;
    else if (all.includes(q)) score = 1;
    if (score >= 0) scored.push({ p, score, i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, max).map((s) => s.p);
}

const SURFACE_TEXT = { massa: 'massa', tekonurmi: 'tekonurmi', asfaltti: 'asfaltti', kova: 'kova' };

/** "Otaniemi, Espoo, ilmainen, 3 kenttää, tekonurmi" — Helsinki itself is left out, "ilmainen" early
 * so it survives the truncation on a phone. */
export function placeLine(p) {
  const bits = [p.district || p.area];
  if (p.area && p.area !== 'Helsinki' && p.area !== p.district) bits.push(p.area);
  if (p.free) bits.push('ilmainen');
  if (p.courts) bits.push(p.courts === 1 ? '1 kenttä' : `${p.courts} kenttää`);
  if (p.surface) bits.push(SURFACE_TEXT[p.surface] || p.surface);
  if (p.lit) bits.push('valot');
  return bits.filter(Boolean).join(', ');
}

/** The game form's surface value for a place's surface (tekonurmi counts as nurmi). */
export function formSurface(surface) {
  return { massa: 'massa', tekonurmi: 'nurmi', asfaltti: 'asfaltti', kova: 'kova' }[surface] || '';
}
