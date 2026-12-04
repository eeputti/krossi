import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityPlaces, findPlace, formSurface, placeLine, searchPlaces } from '../src/lib/places.js';

test('Helsinki has the capital area halls and outdoor courts, Otaniemi first', () => {
  const halls = cityPlaces('Helsinki', 'sisätennis');
  const courts = cityPlaces('Helsinki', 'ulkotennis');
  assert.ok(halls.length >= 15);
  assert.ok(courts.length >= 50);
  assert.equal(courts[0].name, 'Otaniemen tenniskentät');
  assert.ok(courts.every((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && c.lat > 60 && c.lat < 60.5 && c.lng > 24.4 && c.lng < 25.3));
  assert.equal(new Set(courts.map((c) => c.name)).size, courts.length, 'names are unique');
  assert.deepEqual(cityPlaces('Helsinki', 'missä vain'), []);
  assert.deepEqual(cityPlaces('Lahti', 'ulkotennis'), []);
});

test('search: word starts first, then contains; empty = list order', () => {
  const courts = cityPlaces('Helsinki', 'ulkotennis');
  assert.equal(searchPlaces(courts, 'otan')[0].name, 'Otaniemen tenniskentät');
  assert.ok(searchPlaces(courts, 'vuosaari').length >= 2, 'district matches');
  assert.ok(searchPlaces(courts, 'espoo', 99).every((c) => c.area === 'Espoo'));
  assert.equal(searchPlaces(courts, '', 3).length, 3);
  assert.deepEqual(searchPlaces(courts, 'zzzz'), []);
  assert.equal(searchPlaces(cityPlaces('Helsinki', 'sisätennis'), 'tali')[0].name, 'Talin Tenniskeskus');
});

test('findPlace knows the type, ignores case and punctuation', () => {
  assert.equal(findPlace('Helsinki', 'smash center').locationType, 'sisätennis');
  assert.equal(findPlace('Helsinki', 'Otaniemen tenniskentät').locationType, 'ulkotennis');
  assert.equal(findPlace('Helsinki', 'Kisapuisto'), null);
  assert.equal(findPlace('Lahti', 'Smash Center'), null);
});

test('placeLine and formSurface', () => {
  assert.equal(placeLine({ area: 'Espoo', district: 'Otaniemi', courts: 3, surface: 'tekonurmi', free: true }), 'Otaniemi, Espoo, ilmainen, 3 kenttää, tekonurmi');
  assert.equal(placeLine({ area: 'Helsinki', district: 'Suomenlinna', courts: 1, surface: 'massa' }), 'Suomenlinna, 1 kenttä, massa');
  assert.ok(!placeLine({ area: 'Helsinki', district: 'Kontula', courts: 3, lit: true }).includes('·'));
  assert.equal(formSurface('tekonurmi'), 'nurmi');
  assert.equal(formSurface(undefined), '');
});
