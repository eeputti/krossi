// koutsi.js — pure helpers for the Koutsi views of the hallinta page (no React, no network),
// tested in hallinta/test/koutsi.test.mjs. Input = koutsi_hallinta_data().

import { dayKey, inRange, rangeStart } from './format.js';

const DAY = 24 * 60 * 60 * 1000;

/** Koutsi has no campaign; "Kampanjasta" falls back to 30 days. Usage is kept for 180 days. */
export const KOUTSI_RANGES = [
  { value: 'all', label: 'Kaikki' },
  { value: '7d', label: '7 pv' },
  { value: '30d', label: '30 pv' },
];
export const koutsiRange = (range) => (range === 'campaign' ? '30d' : range);

export const PLAN_LABELS = {
  free: 'Maksuton',
  trial: 'Kokeilu',
  active: 'Tilaus',
  past_due: 'Maksu epäonnistui',
  ended: 'Kokeilu päättynyt',
};
export const PLAN_ORDER = ['active', 'trial', 'free', 'past_due', 'ended'];

/** Same rule as the database (koutsi_use_code) and Ylläpito → Avaimet. */
export function keyStatus(key, now = Date.now()) {
  if (key.revokedAt) return { id: 'revoked', label: 'Poistettu', works: false };
  if (key.expiresAt && Date.parse(key.expiresAt) < now) return { id: 'expired', label: 'Vanhentunut', works: false };
  if (key.useCount >= key.maxUses) return { id: 'used', label: 'Käytetty', works: false };
  return { id: 'works', label: 'Toimii', works: true };
}

export function keyGives(months) {
  return months == null ? 'Maksuton käyttö' : `${months} kk ilmaiseksi`;
}

/** Latest of the moments a coach was seen: sign-in, Koutsi open. */
export function lastSeen(row) {
  const t = [row.lastSignInAt, row.lastOpenAt].map((x) => Date.parse(x || '')).filter(Number.isFinite);
  return t.length ? Math.max(...t) : null;
}

const MAX_DAYS = 180;

/** First moment of the usage window: "7 pv" = today and the 6 days before it (whole days). */
function dayStart(range, now) {
  const start = rangeStart(range, now);
  return start == null ? null : start + DAY;
}

/** Sessions per Helsinki day: [{ day, profile (coaches), rest (players) }], every day present. */
export function usageSeries(rows, range, now = Date.now()) {
  const start = dayStart(range, now);
  const firstDay = rows.map((r) => r.day).sort()[0];
  let from = start != null ? start : (firstDay ? Date.parse(`${firstDay}T12:00:00Z`) : now);
  from = Math.max(from, now - (MAX_DAYS - 1) * DAY);
  const days = [];
  for (let t = from; dayKey(t) <= dayKey(now); t += DAY / 2) {
    const k = dayKey(t);
    if (days[days.length - 1]?.day !== k) days.push({ day: k, profile: 0, rest: 0 });
  }
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const r of rows) {
    const d = byDay.get(r.day);
    if (!d) continue;
    if (r.role === 'valmentaja') d.profile += r.sessions; else d.rest += r.sessions;
  }
  return days;
}

/** Everything the Koutsi views show, for one range. */
export function summarizeKoutsi(data, { range = 'all', showOwn = false, now = Date.now() } = {}) {
  const r = koutsiRange(range);
  const keep = (row) => showOwn || !row.own;
  const coachesAll = (data?.coaches || []).filter(keep);
  const playersAll = (data?.players || []).filter(keep);
  const seenIn = (row) => { const t = lastSeen(row); return t != null && inRange(new Date(t).toISOString(), r, now); };

  const coaches = coachesAll.map((c) => ({ ...c, seen: lastSeen(c) }));
  const activeCoaches = coaches.filter(seenIn);
  const activePlayers = playersAll.filter(seenIn);

  const ownIds = new Set((data?.coaches || []).filter((c) => c.own).map((c) => c.id));
  const planCounts = Object.fromEntries(PLAN_ORDER.map((p) => [p, 0]));
  for (const c of coaches) planCounts[c.plan] = (planCounts[c.plan] || 0) + 1;

  const usage = data?.usage || { days: [], devices: [], views: [], errors: [] };
  const usageDays = usage.days.filter((d) => showOwn || !d.test);
  const firstDay = dayKey(dayStart(r, now) ?? 0);
  const inDays = (d) => r === 'all' || d.day >= firstDay;
  const sessions = usageDays.filter(inDays).reduce((a, d) => a + d.sessions, 0);
  const errorsN = usageDays.filter(inDays).reduce((a, d) => a + d.errors, 0);

  const devices = new Map();
  for (const d of usage.devices.filter((x) => (showOwn || !x.test) && inDays(x))) {
    devices.set(d.device, (devices.get(d.device) || 0) + d.sessions);
  }
  const pages = new Map();
  for (const v of usage.views.filter((x) => (showOwn || !x.test) && inDays(x))) {
    const k = `${v.role}|${v.path}`;
    const row = pages.get(k) || { role: v.role, path: v.path, views: 0, secs: 0, n: 0 };
    row.views += v.views;
    if (v.seconds != null && v.views) { row.secs += v.seconds * v.views; row.n += v.views; }
    pages.set(k, row);
  }
  const topPages = [...pages.values()]
    .map((p) => ({ ...p, seconds: p.n ? Math.round(p.secs / p.n) : null }))
    .sort((a, b) => b.views - a.views).slice(0, 15);
  const errors = usage.errors.filter((e) => (showOwn || !e.test) && inRange(e.at, r, now));

  const keys = (data?.keys || []).map((k) => ({ ...k, status: keyStatus(k, now) }));
  keys.sort((a, b) => Number(b.status.works) - Number(a.status.works));

  const invoices = (data?.invoices || []).filter((i) => (showOwn || !ownIds.has(i.coachId)) && i.status !== 'draft');
  const invIn = invoices.filter((i) => inRange(i.sentAt || i.createdAt, r, now));
  const sum = (list) => list.reduce((a, i) => a + i.totalCents, 0);
  const sent = invIn.filter((i) => i.status === 'sent');
  const paid = invIn.filter((i) => i.status === 'paid');
  const overdue = sent.filter((i) => i.dueDate && i.dueDate < dayKey(now));
  const billing = {
    coaches: coaches.filter((c) => c.billing),
    sent: sent.length, paid: paid.length, voided: invIn.filter((i) => i.status === 'void').length,
    openCents: sum(sent), paidCents: sum(paid), overdue: overdue.length,
  };

  return {
    coaches, players: playersAll, activeCoaches, activePlayers, planCounts, sessions, errorsN,
    usageDays, devices: [...devices.entries()].map(([device, n]) => ({ device, n })).sort((a, b) => b.n - a.n),
    topPages, errors, keys, billing, range: r,
  };
}

export const DEVICE_LABELS = { puhelin: 'Puhelin', kone: 'Tietokone', tabletti: 'Tabletti' };
export const euros = (cents) => `${(cents / 100).toLocaleString('fi-FI', { maximumFractionDigits: 2 })} €`;
