// format.js — pure helpers for the hallinta page (no React, no network), tested in
// hallinta/test/format.test.mjs.

// The campaign (Meta ads + coach messages) started on Tuesday 8.12.2026.
export const CAMPAIGN_START = '2026-12-08T00:00:00+02:00';

export const RANGES = [
  { value: 'all', label: 'Kaikki' },
  { value: 'campaign', label: 'Kampanjasta 8.12.' },
  { value: '7d', label: '7 pv' },
  { value: '30d', label: '30 pv' },
];

const DAY = 24 * 60 * 60 * 1000;

/** Start of the chosen range as ms, or null for "Kaikki". */
export function rangeStart(range, now = Date.now()) {
  if (range === 'campaign') return Date.parse(CAMPAIGN_START);
  if (range === '7d') return now - 7 * DAY;
  if (range === '30d') return now - 30 * DAY;
  return null;
}

export function inRange(iso, range, now = Date.now()) {
  const start = rangeStart(range, now);
  if (start == null) return true;
  const t = Date.parse(iso || '');
  return Number.isFinite(t) && t >= start;
}

const SOURCE_LABELS = {
  'meta-peruu': 'Mainos: kaveri perui',
  'meta-arvonta': 'Mainos: arvonta',
  'meta-taso': 'Mainos: oma taso',
  'meta-chatti': 'Mainos: chatti',
  'meta-muutit': 'Mainos: muutit',
  'meta-etsitko': 'Mainos: etsitkö',
  'meta-uutta': 'Mainos: uutta',
  insta: 'Instagram',
  tiktok: 'TikTok',
  kaveri: 'Kaverin kutsulinkki',
  suora: 'Suoraan krossi.app',
  muu: 'Muu linkki',
};

export function sourceLabel(source) {
  const s = String(source || 'suora');
  if (SOURCE_LABELS[s]) return SOURCE_LABELS[s];
  if (s.startsWith('meta-')) return `Mainos: ${s.slice(5)}`;
  if (s.startsWith('valm-')) return `Valmentajaviesti: ${s.slice(5)}`;
  return s;
}

/** The waitlist mails in the order a person meets them. */
export const MAILS = [
  { key: 'nudge', label: 'Viimeistele profiilisi', when: 'tunnin päästä, jos profiili puuttuu' },
  { key: 'welcome', label: 'Sait arpasi!', when: 'kun profiili on valmis', onlyProfiles: true },
  { key: 'reminder', label: 'Kutsumuistutus', when: '3 pv Sait arpasi! -viestin jälkeen', onlyProfiles: true },
  { key: 'xmas', label: 'Hyvää joulua!', when: '23.12. klo 10' },
  { key: 'lastcall', label: 'Hyvää uutta vuotta! Viikko aikaa', when: '31.12. klo 10' },
  { key: 'launch', label: 'Krossi on auki!', when: '7.1. klo 9' },
];

/** Database status -> one of: sent, waiting, sending, skipped, failed. */
export function mailState(status) {
  switch (status) {
    case 'sent': return 'sent';
    case 'sending': return 'sending';
    case 'failed': return 'failed';
    case 'skipped': return 'skipped';
    default: return 'waiting'; // waiting, waiting_profile, pending
  }
}

export const MAIL_STATE_LABELS = {
  sent: 'Lähetetty',
  waiting: 'Odottaa',
  sending: 'Lähtemässä',
  skipped: 'Ei lähetetä',
  failed: 'Epäonnistui',
};

const helsinki = new Intl.DateTimeFormat('fi-FI', {
  timeZone: 'Europe/Helsinki', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});

/** '2026-12-09T12:05:00Z' -> '9.12. klo 14.05' (Helsinki time). */
export function fmtWhen(iso) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  const parts = Object.fromEntries(helsinki.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  return `${Number(parts.day)}.${Number(parts.month)}. klo ${parts.hour}.${parts.minute}`;
}

/** Whole-number percent, or '' when there is nothing to compare with. */
export function pct(part, whole) {
  if (!whole) return '';
  return `${Math.round((part / whole) * 100)} %`;
}

/**
 * Everything the Krossi panel shows, for one range.
 * @param {{people: any[], accounts: any[]}} data  krossi_hallinta_data()
 */
export function summarize(data, { range = 'all', showOwn = false, now = Date.now() } = {}) {
  const keep = (row, at) => (showOwn || !row.own) && inRange(at, range, now);
  const people = (data?.people || []).filter((p) => keep(p, p.joinedAt));
  const accounts = (data?.accounts || []).filter((a) => keep(a, a.accountAt));

  const emailOnly = people.filter((p) => p.stage === 'email');
  const accountNoProfile = people.filter((p) => p.stage === 'account');
  const done = people.filter((p) => p.stage === 'profile');
  const extraNoProfile = accounts.filter((a) => !a.profile);
  const extraDone = accounts.filter((a) => a.profile);

  const funnel = {
    emails: people.length,
    accounts: accountNoProfile.length + done.length,
    profiles: done.length,
    extraAccounts: accounts.length,
    extraProfiles: extraDone.length,
  };

  const mails = MAILS.map((m) => {
    const counts = { sent: 0, waiting: 0, sending: 0, skipped: 0, failed: 0 };
    let opened = 0;
    let clicked = 0;
    for (const p of people) {
      if (m.onlyProfiles && p.stage !== 'profile') continue; // these come only after a finished profile
      const mail = p.mails?.[m.key];
      counts[mailState(mail?.status)] += 1;
      if (mail?.openedAt) opened += 1; // people, not events; an upper bound (Apple opens mails itself)
      if (mail?.clickedAt) clicked += 1;
    }
    return { ...m, counts, opened, clicked };
  });

  const bySource = new Map();
  for (const p of people) {
    const s = p.source || 'suora';
    const row = bySource.get(s) || { source: s, emails: 0, profiles: 0 };
    row.emails += 1;
    if (p.stage === 'profile') row.profiles += 1;
    bySource.set(s, row);
  }
  const sources = [...bySource.values()].sort((a, b) => b.emails - a.emails || a.source.localeCompare(b.source));

  // addresses whose mail bounced: all time, own test accounts left out, newest first
  const bounced = (data?.people || []).filter((p) => p.bouncedAt && !p.own).sort((a, b) => Date.parse(b.bouncedAt) - Date.parse(a.bouncedAt));

  return { people, bounced, funnel, emailOnly, accountNoProfile, done, extraNoProfile, extraDone, mails, sources };
}

/** The mails a person has already received, newest last: [{ label, sentAt }]. */
export function sentMails(person) {
  return MAILS
    .map((m) => ({ label: m.label, sentAt: person.mails?.[m.key]?.sentAt, openedAt: person.mails?.[m.key]?.openedAt, clickedAt: person.mails?.[m.key]?.clickedAt, state: mailState(person.mails?.[m.key]?.status) }))
    .filter((m) => m.state === 'sent' && m.sentAt)
    .sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
}

/** The next mail still coming to this person, or null. */
export function nextMail(person) {
  if (person.unsubscribedAt) return null;
  const order = person.stage === 'profile' ? MAILS : MAILS.filter((m) => !m.onlyProfiles);
  const next = order.find((m) => ['waiting', 'sending'].includes(mailState(person.mails?.[m.key]?.status)));
  return next ? { label: next.label, when: next.when } : null;
}

const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Helsinki calendar day of an instant: '2026-12-09'. */
export function dayKey(msOrIso) {
  const t = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso || '');
  return Number.isFinite(t) ? dayKeyFmt.format(new Date(t)) : '';
}

/** '2026-12-09' -> '9.12.' */
export function dayLabel(key) {
  const [, m, d] = String(key).split('-').map(Number);
  return `${d}.${m}.`;
}

const MAX_DAYS = 90;

/**
 * New addresses per Helsinki day in the range, split into finished profiles and the rest:
 * [{ day, profile, rest }], oldest first, every day present (zeros included).
 */
export function dailySeries(people, range, now = Date.now()) {
  const start = rangeStart(range, now);
  const firstJoin = Math.min(...people.map((p) => Date.parse(p.joinedAt)).filter(Number.isFinite));
  let from = start != null ? start : firstJoin;
  if (!Number.isFinite(from)) from = now;
  from = Math.max(from, now - (MAX_DAYS - 1) * DAY);
  const days = [];
  // step in 12 h pieces so DST changes never skip or repeat a Helsinki day
  for (let t = from; dayKey(t) <= dayKey(now); t += DAY / 2) {
    const k = dayKey(t);
    if (days[days.length - 1]?.day !== k) days.push({ day: k, profile: 0, rest: 0 });
  }
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const p of people) {
    const d = byDay.get(dayKey(p.joinedAt));
    if (!d) continue;
    if (p.stage === 'profile') d.profile += 1; else d.rest += 1;
  }
  return days;
}
