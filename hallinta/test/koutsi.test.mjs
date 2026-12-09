// node --test hallinta/test — Koutsi helpers. Fake data only; no real key names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyStatus, summarizeKoutsi, usageSeries } from '../src/koutsi.js';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const coach = (over) => ({ id: 'c', name: 'A', plan: 'trial', own: false, billing: false, invoices: 0,
  lastSignInAt: '2026-12-08T10:00:00Z', lastOpenAt: null, ...over });

test('keyStatus follows the database order: removed, expired, used, works', () => {
  const base = { maxUses: 2, useCount: 0, expiresAt: null, revokedAt: null };
  assert.equal(keyStatus(base, NOW).id, 'works');
  assert.equal(keyStatus({ ...base, useCount: 2 }, NOW).id, 'used');
  assert.equal(keyStatus({ ...base, expiresAt: '2026-12-01T00:00:00Z', useCount: 2 }, NOW).id, 'expired');
  assert.equal(keyStatus({ ...base, revokedAt: '2026-12-01T00:00:00Z', useCount: 2 }, NOW).id, 'revoked');
});

test('own accounts are left out unless asked for; active uses the last-seen moment and the range', () => {
  const data = {
    coaches: [coach({ id: '1' }), coach({ id: '2', own: true }), coach({ id: '3', lastSignInAt: '2026-10-01T10:00:00Z', plan: 'active' })],
    players: [{ id: 'p', own: false, lastSignInAt: '2026-12-09T08:00:00Z' }],
  };
  const all = summarizeKoutsi(data, { range: 'all', now: NOW });
  assert.equal(all.coaches.length, 2);
  assert.equal(all.activeCoaches.length, 2);
  assert.equal(summarizeKoutsi(data, { range: '7d', now: NOW }).activeCoaches.length, 1);
  assert.equal(summarizeKoutsi(data, { range: 'all', showOwn: true, now: NOW }).coaches.length, 3);
  assert.equal(all.planCounts.active, 1);
  assert.equal(all.activePlayers.length, 1);
});

test('usage: test sessions are dropped by default, the range cuts days, campaign falls back to 30 d', () => {
  const data = {
    coaches: [], players: [],
    usage: {
      days: [
        { day: '2026-12-09', role: 'valmentaja', test: false, sessions: 3, errors: 1 },
        { day: '2026-12-09', role: 'pelaaja', test: true, sessions: 5, errors: 0 },
        { day: '2026-10-01', role: 'valmentaja', test: false, sessions: 4, errors: 0 },
      ],
      devices: [], views: [], errors: [],
    },
  };
  assert.equal(summarizeKoutsi(data, { range: 'all', now: NOW }).sessions, 7);
  assert.equal(summarizeKoutsi(data, { range: '7d', now: NOW }).sessions, 3);
  assert.equal(summarizeKoutsi(data, { range: '7d', showOwn: true, now: NOW }).sessions, 8);
  assert.equal(summarizeKoutsi(data, { range: 'campaign', now: NOW }).range, '30d');
  const series = usageSeries([{ day: '2026-12-09', role: 'valmentaja', sessions: 3 }, { day: '2026-12-08', role: 'pelaaja', sessions: 2 }], '7d', NOW);
  assert.equal(series.length, 7);
  assert.deepEqual(series.at(-1), { day: '2026-12-09', profile: 3, rest: 0 });
  assert.equal(series.at(-2).rest, 2);
});

test('billing counts only sent invoices in range and ignores drafts and own coaches', () => {
  const data = {
    coaches: [coach({ id: 'own', own: true })], players: [],
    invoices: [
      { coachId: 'x', status: 'sent', totalCents: 5000, createdAt: '2026-12-01T00:00:00Z', sentAt: '2026-12-01T00:00:00Z', dueDate: '2026-12-05' },
      { coachId: 'x', status: 'paid', totalCents: 2000, createdAt: '2026-12-02T00:00:00Z', sentAt: '2026-12-02T00:00:00Z' },
      { coachId: 'x', status: 'draft', totalCents: 9999, createdAt: '2026-12-02T00:00:00Z' },
      { coachId: 'own', status: 'sent', totalCents: 700, createdAt: '2026-12-02T00:00:00Z', sentAt: '2026-12-02T00:00:00Z' },
    ],
  };
  const b = summarizeKoutsi(data, { now: NOW }).billing;
  assert.deepEqual([b.sent, b.paid, b.openCents, b.paidCents, b.overdue], [1, 1, 5000, 2000, 1]);
});
