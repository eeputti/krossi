// aiLocal.js — what the demo shows while the real AI (edge function koutsi-ai) isn't there: the same
// answer shapes, made with plain rules, and always marked `example: true` on screen. Pure.

const STOP = new Set(('ja on oli ei se että kun niin myös mutta vaan vain jo nyt hyvin hyvä tosi aika vähän paljon '
  + 'treeni treenin treenissä tänään oli on ole olla olen olin ollut kanssa sitten sit ku mä mun sun se sen tää tämä '
  + 'tuli meni menee kulki jalat').split(' '));

const lower = (s) => String(s || '').toLocaleLowerCase('fi');

/** The beginning of a name that its Finnish forms share (Matti → "mat", Liisa → "lii", Aleksi → "alek"). */
export function nameStem(name) {
  const first = lower(String(name || '').trim().split(/\s+/)[0]).replace(/[^a-zåäöé-]/g, '');
  if (first.length <= 3) return first;
  return first.slice(0, Math.max(3, first.length - 2));
}

const HOMEWORK = /kotil[äa]ksy|kotiteht[äa]v|kotona|kotiin|ennen seuraavaa|ensi kertaan|joka p[äa]iv[äa]|harjoittele|treenaa/i;
const EVERYONE = /\b(kaikki|kaikille|koko ryhm|ryhm[äa]n|ryhm[äa]lle|porukka|jokainen)/i;

/** Sentences of a dictation (speech recognition often leaves out the full stops: a long run is cut at "ja sitten" too). */
export function sentencesOf(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+|\s+(?:ja sitten|sitten|seuraavaksi)\s+/i)
    .map((s) => s.trim().replace(/^[,;]\s*/, ''))
    .filter((s) => s.length > 2);
}

const capitalise = (s) => (s ? s.charAt(0).toLocaleUpperCase('fi') + s.slice(1) : s);
const withStop = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

/**
 * Sanele palaute without AI: each sentence goes to the players it names (a name in any form), a
 * sentence naming nobody to the players of the sentence before it, or to everyone when it says so
 * (kaikki, ryhmä) or opens the dictation; homework words make it a Kotiläksy.
 * → { drafts: [{ studentId | null, kind, text }], leftover }
 */
export function localFeedbackDrafts({ transcript, players = [] }) {
  const stems = players.map((p) => ({ id: p.id, stem: nameStem(p.name) })).filter((p) => p.stem.length >= 3);
  const byKey = new Map();
  let lastTargets = [null];
  sentencesOf(transcript).forEach((sentence) => {
    const words = lower(sentence).split(/[^a-zåäöé-]+/).filter(Boolean);
    const named = stems.filter((p) => words.some((w) => w.startsWith(p.stem))).map((p) => p.id);
    const targets = named.length ? [...new Set(named)] : EVERYONE.test(sentence) ? [null] : lastTargets;
    lastTargets = targets;
    const kind = HOMEWORK.test(sentence) ? 'laksy' : 'huomio';
    targets.forEach((studentId) => {
      const key = `${studentId || '*'}|${kind}`;
      const prev = byKey.get(key);
      const text = withStop(capitalise(sentence));
      byKey.set(key, { studentId, kind, text: prev ? `${prev.text} ${text}` : text });
    });
  });
  return { drafts: [...byKey.values()], leftover: null };
}

// What to try when the players keep saying something (the words are checked in their comments).
const TRY = [
  [/jono|odot|seiso/i, 'Vähemmän jonottamista', 'Jaa ryhmä kolmeen pisteeseen, jotka pyörivät yhtä aikaa (syöttö, pohjalyönnit, verkko). Kukaan ei odota yli minuuttia.'],
  [/tyls|helppo|samaa|toisto/i, 'Lisää kilpailua', 'Tee pääharjoitteesta kilpailu: pisteet laskuun, voittaja nousee kentällä ylöspäin.'],
  [/vaike|hankal|ei onnist|ei osu/i, 'Pilko vaikein kohta', 'Ota viikon vaikein lyönti erikseen: ensin ilman vastustajaa, sitten syötöstä, vasta lopuksi pelissä.'],
  [/väsyn|raskas|rankka/i, 'Kevyempi alku', 'Aloita lyhyellä pelillisellä lämmittelyllä ja pidä raskas osuus treenin keskellä, ei lopussa.'],
];
const DEFAULT_TRY = ['Kysy yksi asia lopuksi', 'Pyydä jokaista kertomaan treenin lopussa yhdellä sanalla, mikä oli parasta. Vastaukset kertovat, mitä kannattaa toistaa.'];

const fmt = (x) => x.toFixed(1).replace('.', ',');
const pct = (x) => `${Math.round(x * 100)} %`;

/**
 * Viikon peili without AI, from domain/mirror.js weekMirrorInput: the group whose feeling went down the
 * most, the one with the lowest attendance, the best one, and what the comments keep saying.
 * → { observations: [{ title, text }], tryNext: { title, text } }
 */
export function localWeekMirror(input) {
  const groups = (input?.groups || []).filter((g) => g.sessions > 0);
  const observations = [];
  const withMood = groups.filter((g) => g.moodAverage != null);
  const falling = withMood.filter((g) => g.moodBefore != null && g.moodAverage < g.moodBefore - 0.3)
    .sort((a, b) => (a.moodAverage - a.moodBefore) - (b.moodAverage - b.moodBefore))[0];
  if (falling) {
    observations.push({ title: `${falling.name}: fiilis laski`, text: `Keskiarvo ${fmt(falling.moodAverage)}, aiemmin ${fmt(falling.moodBefore)}. ${falling.comments.length ? `Pelaajat kirjoittivat esimerkiksi: "${falling.comments[0]}"` : 'Kommentteja ei tullut, joten kysy ryhmältä suoraan.'}` });
  }
  const best = withMood.filter((g) => g !== falling).sort((a, b) => b.moodAverage - a.moodAverage)[0];
  if (best && best.moodAverage >= 4) {
    observations.push({ title: `${best.name}: toimi hyvin`, text: `Fiilis ${fmt(best.moodAverage)}${best.theme ? ` teemalla "${best.theme}"` : ''}. ${best.comments.length ? `"${best.comments[0]}"` : 'Kannattaa toistaa sama rakenne.'}` });
  }
  const low = groups.filter((g) => g.attendance != null && g.attendance < 0.8).sort((a, b) => a.attendance - b.attendance)[0];
  if (low) observations.push({ title: `${low.name}: paljon poissaoloja`, text: `Paikalla ${pct(low.attendance)}. Jos sama jatkuu, kysy pelaajilta, sopiiko aika vielä.` });
  const words = new Map();
  groups.flatMap((g) => g.comments).forEach((c) => lower(c).split(/[^a-zåäöé-]+/).filter((w) => w.length > 4 && !STOP.has(w))
    .forEach((w) => words.set(w, (words.get(w) || 0) + 1)));
  const repeated = [...words.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
  if (repeated.length) observations.push({ title: 'Toistuvat sanat', text: `Pelaajien kommenteissa toistui: ${repeated.join(', ')}.` });
  if (observations.length < 2 && groups.length) {
    const sessions = groups.reduce((n, g) => n + g.sessions, 0);
    const att = groups.filter((g) => g.attendance != null);
    const moods = groups.reduce((n, g) => n + g.moodCount, 0);
    const attAvg = att.length ? att.reduce((n, g) => n + g.attendance, 0) / att.length : null;
    const quiet = groups.filter((g) => g.moodCount === 0).map((g) => g.name);
    observations.push({ title: 'Koko viikko', text: `${sessions} treeniä${attAvg != null ? `, läsnä ${pct(attAvg)}` : ''}, ${moods} fiilistä.${quiet.length ? ` Ryhmistä ${quiet.slice(0, 3).join(', ')} ei tullut yhtään vastausta: kysy treenin lopussa yksi asia.` : ''}` });
  }
  if (!observations.length) observations.push({ title: 'Hiljainen viikko', text: 'Pelaajat eivät vielä kertoneet fiiliksiään. Muistuta treenin lopussa Miten meni? -napista.' });
  const comments = groups.flatMap((g) => g.comments).join(' ');
  const hit = TRY.find(([re]) => re.test(comments));
  const [title, text] = hit ? hit.slice(1) : DEFAULT_TRY;
  return { observations: observations.slice(0, 3), tryNext: { title, text } };
}
