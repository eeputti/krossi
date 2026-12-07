// Ylläpito → Viikkoraportti helpers: source names, euros, typed spend, the week's Monday.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { day, euro, isAd, parseEuro, perJoin, sourceLabel, weekStart } from '../src/screens/admin/adminReport.js';

test('source names: the three ads, other sources, an unknown ad', () => {
  assert.equal(sourceLabel('meta-peruu'), 'Mainos: kaveri perui');
  assert.equal(sourceLabel('kaveri'), 'Kaverin kutsulinkki');
  assert.equal(sourceLabel('meta-uusi'), 'Mainos: uusi');
  assert.equal(isAd('meta-taso'), true);
  assert.equal(isAd('insta'), false);
});

test('euros and cost per joiner', () => {
  assert.equal(euro(12.5), '12,50 €');
  assert.equal(euro(10), '10 €');
  assert.equal(perJoin(12.5, 2), 6.25);
  assert.equal(perJoin(12.5, 0), null);
  assert.equal(perJoin(null, 3), null);
  assert.equal(day('2026-12-07'), '7.12.');
});

test('typed spend: comma or dot, empty clears, junk is NaN', () => {
  assert.equal(parseEuro('12,5'), 12.5);
  assert.equal(parseEuro(' 7 € '), 7);
  assert.equal(parseEuro(''), null);
  assert.ok(Number.isNaN(parseEuro('abc')));
  assert.ok(Number.isNaN(parseEuro('1,234')));
});

test('the Monday of this week and of last week', () => {
  const sun = new Date(2026, 11, 13, 22, 0);
  assert.equal(weekStart(0, sun), '2026-12-07');
  assert.equal(weekStart(1, sun), '2026-11-30');
  assert.equal(weekStart(1, new Date(2026, 11, 14, 9, 0)), '2026-12-07');
});
