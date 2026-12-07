// Peliehdotukset: a ready game (who, when, where, what) to propose to a well-fitting player.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  hidePlayer, hiddenIds, nextSlotTime, sharedSlots, suggestedPlace, suggestedType, suggestGames,
} from '../src/features/gameSuggestions.js';

const DAY = 86_400_000;
// Friday 4.12.2026 12:00 local time.
const NOW = new Date(2026, 11, 4, 12, 0).getTime();

const player = (id, extra = {}) => ({
  id, name: id, skillLevel: 'keskitaso', competitionClasses: [], playStyles: ['matsit'], availability: ['arki-illat'],
  playingThisWeek: false, playingNowUntil: null, createdAt: new Date(NOW - 400 * DAY).toISOString(), ...extra,
});
const ME = player('me', { playStyles: ['matsit', 'kaksinpeli'], availability: ['arki-illat', 'viikonloppuaamut'] });
const local = (d) => [d.getDate(), d.getMonth() + 1, d.getHours(), d.getMinutes()];

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

describe('when', () => {
  test('shared slots, or the other side when one is flexible, or a weekday evening when nobody said', () => {
    assert.deepEqual(sharedSlots(['arki-illat', 'viikonloppuaamut'], ['viikonloppuaamut', 'arkiaamut']), ['viikonloppuaamut']);
    assert.deepEqual(sharedSlots(['joustavasti'], ['arkiaamut']), ['arkiaamut']);
    assert.deepEqual(sharedSlots([], ['viikonloppuillat']), ['viikonloppuillat']);
    assert.deepEqual(sharedSlots([], []), ['arki-illat']);
    assert.deepEqual(sharedSlots(['arkiaamut'], ['arki-illat']), []);
  });

  test('the first matching start from tomorrow on: weekday slots skip the weekend', () => {
    // Fri noon → tomorrow is Saturday: a weekend morning is Sat 10:00, a weekday evening Mon 19:00.
    assert.deepEqual(local(nextSlotTime(['viikonloppuaamut'], NOW)), [5, 12, 10, 0]);
    assert.deepEqual(local(nextSlotTime(['arki-illat'], NOW)), [7, 12, 19, 0]);
    assert.deepEqual(local(nextSlotTime(['arki-illat', 'viikonloppuaamut'], NOW)), [5, 12, 10, 0]);
    assert.equal(nextSlotTime([], NOW), null);
  });
});

describe('what and where', () => {
  test('singles unless I only rally', () => {
    assert.equal(suggestedType(player('x', { playStyles: ['pallottelu'] })), 'pallottelu');
    assert.equal(suggestedType(player('x', { playStyles: ['pallottelu', 'matsit'] })), 'kaksinpeli');
    assert.equal(suggestedType(player('x', { playStyles: [] })), 'kaksinpeli');
  });

  test('the place I play at most, else my city\'s first hall, else none', () => {
    const games = [
      { locationName: 'Smash Center', locationType: 'sisätennis' },
      { locationName: 'Talin Tenniskeskus', locationType: 'sisätennis' },
      { locationName: 'Talin Tenniskeskus', locationType: 'sisätennis' },
      { locationName: 'Avoin', locationType: 'missä vain' },
    ];
    assert.deepEqual(suggestedPlace(games, []), { name: 'Talin Tenniskeskus', locationType: 'sisätennis' });
    assert.deepEqual(suggestedPlace([], [{ name: 'Smash Center' }]), { name: 'Smash Center', locationType: 'sisätennis' });
    assert.equal(suggestedPlace([], []), null);
  });
});

describe('suggestGames', () => {
  const players = [
    player('far', { skillLevel: 'kilpapelaaja' }),
    player('mikko', { availability: ['arki-illat'] }),
    player('laura', { availability: ['viikonloppuaamut'], playStyles: ['kaksinpeli'] }),
    player('nope', { availability: ['arkiaamut'] }),
  ];

  test('fitting players with a concrete time, a place and a type; never a level two steps away or no common time', () => {
    const out = suggestGames(ME, players, { now: NOW, cityVenues: [{ name: 'Talin Tenniskeskus' }] });
    assert.deepEqual(out.map((s) => s.player.id).sort(), ['laura', 'mikko']);
    for (const s of out) {
      assert.ok(s.at.getTime() > NOW + 6 * 3_600_000);
      assert.equal(s.type, 'kaksinpeli');
      assert.equal(s.place.name, 'Talin Tenniskeskus');
      assert.ok(s.reasons.length > 0);
    }
  });

  test('leaves out me, skipped ids and anybody already in a coming game with me', () => {
    const upcoming = [{ status: 'open', creator: { id: 'me' }, participants: [{ id: 'mikko' }] }];
    const out = suggestGames(ME, [...players, ME], { now: NOW, upcoming, skip: ['laura'] });
    assert.deepEqual(out, []);
    const cancelled = [{ status: 'cancelled', creator: { id: 'me' }, participants: [{ id: 'mikko' }] }];
    assert.deepEqual(suggestGames(ME, players, { now: NOW, upcoming: cancelled }).map((s) => s.player.id).includes('mikko'), true);
  });

  test('leaves out a player with an invite still waiting, either way', () => {
    const ids = (out) => out.map((s) => s.player.id).sort();
    // I invited Mikko to my coming game: no second proposal to him.
    const upcoming = [{ id: 'g1', status: 'open', creator: { id: 'me' }, participants: [] }];
    assert.deepEqual(ids(suggestGames(ME, players, { now: NOW, upcoming, sentInvites: [{ gameId: 'g1', userId: 'mikko' }] })), ['laura']);
    // An invite to a game that is no longer coming (or cancelled) doesn't hide him.
    assert.deepEqual(ids(suggestGames(ME, players, { now: NOW, upcoming, sentInvites: [{ gameId: 'old', userId: 'mikko' }] })), ['laura', 'mikko']);
    const cancelled = [{ id: 'g1', status: 'cancelled', creator: { id: 'me' }, participants: [] }];
    assert.deepEqual(ids(suggestGames(ME, players, { now: NOW, upcoming: cancelled, sentInvites: [{ gameId: 'g1', userId: 'mikko' }] })), ['laura', 'mikko']);
    // Laura invited me and waits for my answer: her invite is on Koti already.
    const invites = [{ id: 'i1', game: { id: 'g2', creator: { id: 'laura' } } }];
    assert.deepEqual(ids(suggestGames(ME, players, { now: NOW, invites })), ['mikko']);
  });

  test('at most `max`', () => {
    const many = Array.from({ length: 6 }, (_, i) => player(`p${i}`));
    assert.equal(suggestGames(ME, many, { now: NOW }).length, 3);
    assert.equal(suggestGames(ME, many, { now: NOW, max: 1 }).length, 1);
    assert.deepEqual(suggestGames(null, many, { now: NOW }), []);
  });
});

describe('sent and snoozed', () => {
  test('a hidden player stays hidden for a week, then comes back', () => {
    const s = memoryStorage();
    hidePlayer(s, 'mikko', NOW);
    assert.deepEqual(hiddenIds(s, NOW + DAY), ['mikko']);
    assert.deepEqual(hiddenIds(s, NOW + 8 * DAY), []);
    s.setItem('krossi_game_suggestions_v1', 'not json');
    assert.deepEqual(hiddenIds(s, NOW), []);
  });
});
