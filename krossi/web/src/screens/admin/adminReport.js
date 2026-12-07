// adminReport.js — pure helpers for Ylläpito → Viikkoraportti (the Monday mail's numbers, live).
// Same source names as the mail (supabase/functions/krossi-waitlist-welcome/report.ts).

const LABELS = {
  'meta-peruu': 'Mainos: kaveri perui',
  'meta-arvonta': 'Mainos: arvonta',
  'meta-taso': 'Mainos: oma taso',
  insta: 'Instagram',
  tiktok: 'TikTok',
  kaveri: 'Kaverin kutsulinkki',
  suora: 'Suoraan krossi.app',
  muu: 'Muu linkki',
};

export const sourceLabel = (s) => LABELS[s] ?? (String(s).startsWith('meta-') ? `Mainos: ${s.slice(5)}` : s);
export const isAd = (s) => String(s).startsWith('meta-');

/** '2026-12-07' → '7.12.' */
export function day(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return `${d}.${m}.`;
}

/** 12.5 → '12,50 €', 10 → '10 €' */
export function euro(n) {
  const r = Math.round(Number(n) * 100) / 100;
  return `${Number.isInteger(r) ? r : r.toFixed(2).replace('.', ',')} €`;
}

/** Spend per joiner, or null when either is missing. */
export const perJoin = (eur, joined) => (eur && joined > 0 ? eur / joined : null);

/** '12,5' / '12.50' / ' 7 ' → number; '' → null; anything else → NaN. */
export function parseEuro(text) {
  const t = String(text ?? '').trim().replace(/\s|€/g, '').replace(',', '.');
  if (t === '') return null;
  return /^\d{1,5}(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** The Monday (yyyy-mm-dd) of the week `weeksBack` weeks before the one `now` is in. */
export function weekStart(weeksBack = 0, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * weeksBack);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
