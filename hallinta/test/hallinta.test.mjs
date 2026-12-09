// node --test hallinta/test — the pure helpers and the worker's routing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtWhen, inRange, nextMail, pct, sentMails, sourceLabel, summarize } from '../src/format.js';
import { route } from '../worker.js';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const mails = (over = {}) => ({
  welcome: { status: 'waiting_profile', sentAt: null },
  reminder: { status: 'waiting', sentAt: null },
  nudge: { status: 'waiting', sentAt: null },
  xmas: { status: 'waiting', sentAt: null },
  lastcall: { status: 'waiting', sentAt: null },
  launch: { status: 'waiting', sentAt: null },
  ...over,
});

const data = {
  people: [
    { id: 1, email: 'a@example.test', joinedAt: '2026-12-09T08:00:00Z', source: 'meta-arvonta', stage: 'email', own: false,
      mails: mails({ nudge: { status: 'sent', sentAt: '2026-12-09T09:00:00Z' } }) },
    { id: 2, email: 'b@example.test', joinedAt: '2026-12-05T08:00:00Z', source: 'suora', stage: 'account', own: false, mails: mails() },
    { id: 3, email: 'c@example.test', joinedAt: '2026-12-08T10:00:00Z', source: 'meta-arvonta', stage: 'profile', own: false,
      mails: mails({ welcome: { status: 'sent', sentAt: '2026-12-08T10:05:00Z' }, nudge: { status: 'skipped', sentAt: null } }) },
    { id: 4, email: 'me@example.test', joinedAt: '2026-12-08T10:00:00Z', source: 'suora', stage: 'profile', own: true, mails: mails() },
  ],
  accounts: [
    { id: 'x', email: 'g@example.test', accountAt: '2026-12-09T07:00:00Z', profile: false, own: false },
  ],
};

test('summarize: funnel, lists and own test accounts', () => {
  const s = summarize(data, { now: NOW });
  assert.deepEqual(s.funnel, { emails: 3, accounts: 2, profiles: 1, extraAccounts: 1, extraProfiles: 0 });
  assert.deepEqual(s.emailOnly.map((p) => p.id), [1]);
  assert.deepEqual(s.accountNoProfile.map((p) => p.id), [2]);
  assert.equal(summarize(data, { now: NOW, showOwn: true }).funnel.emails, 4);
});

test('summarize: campaign range starts 8.12. Helsinki time', () => {
  const s = summarize(data, { range: 'campaign', now: NOW });
  assert.equal(s.funnel.emails, 2); // b joined 5.12.
  assert.equal(inRange('2026-12-07T21:59:00Z', 'campaign'), false);
  assert.equal(inRange('2026-12-07T22:00:00Z', 'campaign'), true);
});

test('summarize: mail counts and sources', () => {
  const s = summarize(data, { now: NOW });
  const nudge = s.mails.find((m) => m.key === 'nudge');
  assert.deepEqual(nudge.counts, { sent: 1, waiting: 1, sending: 0, skipped: 1, failed: 0 });
  const welcome = s.mails.find((m) => m.key === 'welcome');
  assert.deepEqual(welcome.counts, { sent: 1, waiting: 0, sending: 0, skipped: 0, failed: 0 }); // only c has a profile
  assert.deepEqual(s.sources[0], { source: 'meta-arvonta', emails: 2, profiles: 1 });
});

test('person mails: sent so far and the next one', () => {
  assert.deepEqual(sentMails(data.people[0]).map((m) => m.label), ['Viimeistele profiilisi']);
  assert.equal(nextMail(data.people[0]).label, 'Hyvää joulua!');
  assert.equal(nextMail(data.people[1]).label, 'Viimeistele profiilisi');
  assert.equal(nextMail({ ...data.people[1], unsubscribedAt: '2026-12-09T00:00:00Z' }), null);
});

test('mail opens and clicks: counted per person, shown per mail', () => {
  const withEvents = { people: [
    { ...data.people[2], mails: mails({ welcome: { status: 'sent', sentAt: '2026-12-08T10:05:00Z', openedAt: '2026-12-08T11:00:00Z', clickedAt: '2026-12-08T11:01:00Z' } }) },
    { ...data.people[0], mails: mails({ nudge: { status: 'sent', sentAt: '2026-12-09T09:00:00Z', openedAt: '2026-12-09T09:30:00Z' } }) },
  ], accounts: [] };
  const s = summarize(withEvents, { now: NOW });
  const welcome = s.mails.find((m) => m.key === 'welcome');
  assert.equal(welcome.opened, 1);
  assert.equal(welcome.clicked, 1);
  const nudge = s.mails.find((m) => m.key === 'nudge');
  assert.deepEqual([nudge.opened, nudge.clicked], [1, 0]);
  const [m] = sentMails(withEvents.people[0]);
  assert.equal(m.openedAt, '2026-12-08T11:00:00Z');
});

test('bounced addresses: newest first, own accounts left out, range does not hide them', () => {
  const b = { people: [
    { ...data.people[1], bouncedAt: '2026-12-06T10:00:00Z' },
    { ...data.people[0], bouncedAt: '2026-12-09T10:00:00Z' },
    { ...data.people[3], bouncedAt: '2026-12-09T11:00:00Z' }, // own
    data.people[2],
  ], accounts: [] };
  const s = summarize(b, { range: '7d', now: NOW });
  assert.deepEqual(s.bounced.map((p) => p.id), [1, 2]);
});

test('formatting', () => {
  assert.equal(fmtWhen('2026-12-09T12:05:00Z'), '9.12. klo 14.05');
  assert.equal(pct(1, 3), '33 %');
  assert.equal(pct(1, 0), '');
  assert.equal(sourceLabel('meta-uutta'), 'Mainos: uutta');
  assert.equal(sourceLabel('valm-hvs'), 'Valmentajaviesti: hvs');
  for (const t of [fmtWhen('2026-12-09T12:05:00Z'), sourceLabel('meta-x')]) assert.ok(!t.includes('·'));
});

test('worker routing', () => {
  assert.deepEqual(route(new URL('https://hallinta.krossi.app/')), { redirect: 'https://krossi.app/hallinta' });
  assert.deepEqual(route(new URL('https://hallinta.krossi.app/anything')), { redirect: 'https://krossi.app/hallinta' });
  assert.deepEqual(route(new URL('https://krossi.app/hallinta')), { asset: '/hallinta/index.html' });
  assert.deepEqual(route(new URL('https://krossi.app/hallinta/')), { asset: '/hallinta/index.html' });
  assert.deepEqual(route(new URL('https://krossi.app/hallinta/app.js')), { asset: '/hallinta/app.js' });
  assert.deepEqual(route(new URL('https://krossi.app/hallintaxyz')), { redirect: 'https://krossi.app/hallinta' });
  assert.deepEqual(route(new URL('https://www.krossi.app/hallinta')), { redirect: 'https://krossi.app/hallinta' });
});

test('dailySeries: every Helsinki day in the range, profiles apart from the rest', async () => {
  const { dailySeries, dayKey, dayLabel } = await import('../src/format.js');
  const s = summarize(data, { range: 'campaign', now: NOW });
  const days = dailySeries(s.people, 'campaign', NOW);
  assert.deepEqual(days.map((d) => d.day), ['2026-12-08', '2026-12-09']);
  assert.deepEqual(days.map((d) => [d.profile, d.rest]), [[1, 0], [0, 1]]);
  assert.equal(dayKey('2026-12-08T22:30:00Z'), '2026-12-09'); // 00.30 Helsinki
  assert.equal(dayLabel('2026-12-09'), '9.12.');
  assert.equal(dailySeries([], 'all', NOW).length, 1);
});
