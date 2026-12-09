// emailTypo.js — catches a mistyped e-mail address before it is saved (2026-12-09).
//
// A visitor joined the waitlist as …@gmail.con: no mail could ever reach her. suggestEmail()
// returns the address we think was meant ("…@gmail.com") or null. It only suggests: the
// visitor taps "Kyllä, korjaa" or "Osoite on oikein", so a real but rare domain still works.
// isSurelyWrong() is the strict part (also in krossi_join_waitlist_code): endings that are not
// a top-level domain at all, like .con or .cmo, never deliver.
//
// Used by the krossi.app landing (built as a classic script: window.KrossiEmailTypo) and the
// app's own sign-up (imported as a module).

const DOMAINS = [
  'gmail.com', 'hotmail.com', 'hotmail.fi', 'outlook.com', 'outlook.fi', 'live.com', 'live.fi',
  'icloud.com', 'me.com', 'mac.com', 'yahoo.com', 'msn.com', 'protonmail.com', 'proton.me',
  'aalto.fi', 'helsinki.fi', 'luukku.com', 'elisanet.fi', 'kolumbus.fi', 'suomi24.fi', 'pp.inet.fi',
  'windowslive.com', 'googlemail.com',
];
// Real providers that sit one letter away from the list above: never "fix" these.
const ALSO_REAL = ['mail.com', 'gmx.com', 'aol.com', 'ymail.com', 'mail.ru', 'web.de', 'gmx.de', 'live.se', 'hotmail.se', 'hotmail.co.uk', 'live.co.uk', 'me.fi'];

// Endings people type for .com / .fi that are no top-level domain at all.
const BAD_TLD = {
  con: 'com', cmo: 'com', ocm: 'com', vom: 'com', xom: 'com', cpm: 'com', cim: 'com', comm: 'com',
  coom: 'com', clm: 'com', ckm: 'com', cok: 'com', fii: 'fi', fu: 'fi',
};

// Edit distance where swapping two neighbours (gmial) counts as one mistake.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function split(address) {
  const s = String(address || '').trim();
  const at = s.lastIndexOf('@');
  if (at < 1 || at === s.length - 1) return null;
  return { local: s.slice(0, at), domain: s.slice(at + 1).toLowerCase() };
}

export function isSurelyWrong(address) {
  const p = split(address);
  if (!p) return false;
  const tld = p.domain.slice(p.domain.lastIndexOf('.') + 1);
  return Object.prototype.hasOwnProperty.call(BAD_TLD, tld) || p.domain.endsWith('.');
}

export function suggestEmail(address) {
  const p = split(address);
  if (!p) return null;
  let domain = p.domain.replace(/\.+$/, '').replace(/,/g, '.');
  const dot = domain.lastIndexOf('.');
  if (dot > 0) {
    const tld = domain.slice(dot + 1);
    if (BAD_TLD[tld]) domain = `${domain.slice(0, dot)}.${BAD_TLD[tld]}`;
  } else if (domain) {
    domain = `${domain}.com`; // "gmail" without an ending
  }
  if (!DOMAINS.includes(domain) && !ALSO_REAL.includes(domain)) {
    let best = null;
    let bestD = 3;
    const tldOf = (x) => x.slice(x.lastIndexOf('.') + 1);
    for (const known of DOMAINS) {
      if (tldOf(known) !== tldOf(domain)) continue; // gmail.fi stays, only the name part is fixed
      const d = distance(domain, known);
      const limit = known.length <= 8 ? 1 : 2;
      if (d <= limit && d < bestD) { best = known; bestD = d; }
    }
    // gmail.co / hotmail.co: a real ending, but almost always a missing "m"
    if (!best && /^(gmail|hotmail|outlook|icloud|yahoo)\.co$/.test(domain)) best = `${domain}m`;
    if (best) domain = best;
  }
  const fixed = `${p.local}@${domain}`;
  return fixed.toLowerCase() === String(address).trim().toLowerCase() ? null : fixed;
}
