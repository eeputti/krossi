// launch-demo.test.mjs — demo.krossi.app: the same demo world moved to Helsinki, no booking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../src/api/demo/seed.js';
import { installBackend, bookingShown, isLaunchDemo } from '../src/api/index.js';
import { backend } from '../src/api/demo/index.js';

const NOW = Date.parse('2026-12-04T12:00:00+02:00');
const flat = (seed) => JSON.stringify(seed, (k, v) => (v instanceof Map || v instanceof Set ? [...v] : v));

test('the Helsinki world names no Lahti place, and Lahti world stays as it was', () => {
  const helsinki = createSeed(NOW, { city: 'Helsinki' });
  assert.equal(flat(helsinki).match(/Lahti|Lahde|Lahte|Kispi|Janus|Kisapuisto/), null);
  const home = [...helsinki.games.values()].filter((g) => g.locationName !== 'Tampereen Tenniskeskus');
  assert.ok(home.length > 10);
  for (const g of home) assert.ok(['Helsinki', null].includes(g.city), `${g.id} in ${g.city}`);
  const me = [...helsinki.profiles.values()].find((p) => p.name === 'Alex');
  assert.deepEqual(me.areas, ['Helsinki']);

  const lahti = createSeed(NOW);
  assert.match(flat(lahti), /Kispi Areena/);
  assert.equal(flat(createSeed(NOW, { city: 'Lahti' })), flat(lahti));
});

test('booking shows in the full demo but not in the launch demo', () => {
  installBackend(backend, { demo: true });
  assert.equal(isLaunchDemo, false);
  assert.equal(bookingShown(false), true);
  installBackend(backend, { demo: true, launch: true });
  assert.equal(isLaunchDemo, true);
  assert.equal(bookingShown(false), false);
  assert.equal(bookingShown(true), false); // admins see what players see
  installBackend(backend, { demo: true });
});
