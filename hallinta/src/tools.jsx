// tools.jsx — the actions of the hallinta page: Arvonta, Käyttäjät (Krossi and Koutsi), Palaute and
// Avaimet. They used to live inside the apps' own Ylläpito pages; the apps now look the same to the
// owner as to everyone else. Every call goes through api.js `tools` and is re-checked in the database.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { tools } from './api.js';
import { fmtWhen } from './format.js';
import { keyGives, keyStatus } from './koutsi.js';

const nf = new Intl.NumberFormat('fi-FI');
const Empty = ({ children }) => <p className="v-empty">{children}</p>;

/** Loads once, keeps the rows, lets a view reload or drop a row. */
function useLoad(fn) {
  const [s, setS] = useState({ data: null, error: '', loading: true });
  const load = useCallback(async () => {
    setS((x) => ({ ...x, loading: true, error: '' }));
    try { setS({ data: await fn(), error: '', loading: false }); } catch (e) { setS({ data: null, error: e.message, loading: false }); }
  }, [fn]);
  useEffect(() => { load(); }, [load]);
  return [s, load, (next) => setS((x) => ({ ...x, data: typeof next === 'function' ? next(x.data) : next }))];
}

function Gate({ s, children }) {
  if (s.error) return <p className="h-error" role="alert">{s.error}</p>;
  if (!s.data) return <p className="h-muted">Ladataan…</p>;
  return children;
}

function useAct() {
  const [msg, setMsg] = useState('');
  const run = async (fn, ok) => {
    setMsg('');
    try { await fn(); if (ok) setMsg(ok); return true; } catch (e) { setMsg(e.message); return false; }
  };
  return [msg, run, setMsg];
}

const Notice = ({ msg }) => (msg ? <p className="h-small" role="status"><b>{msg}</b></p> : null);

// ── Arvonta ────────────────────────────────────────────────────────────────────────────────────
const prizeLabel = (w) => (w.prize === 'kymppikortti' ? 'Kymppikortti' : `Pallotuubi ${w.place}`);
const lotsText = (n) => (n === 1 ? '1 arpa' : `${nf.format(n)} arpaa`);
const mailText = (w) => {
  if (!w.mailStatus || w.replacedAt || w.mailStatus === 'skipped') return '';
  if (w.mailStatus === 'sent') return 'Voittoviesti lähetetty';
  if (w.mailStatus === 'failed') return 'Voittoviesti ei mennyt perille, laita viesti itse';
  return 'Voittoviesti lähtee hetken päästä';
};

function Winners({ winners, onReplace, busy }) {
  if (!winners.length) return <Empty>Arvonnassa ei ole ketään.</Empty>;
  return (
    <ul className="h-list">
      {winners.map((w, i) => (
        <li key={w.id ?? i} className="h-row" style={w.replacedAt ? { opacity: 0.55 } : undefined}>
          <div className="h-row-main"><span className="h-tag h-tag-ok">{prizeLabel(w)}</span><b>{w.name || 'Nimetön'}</b><span className="h-email">{w.email}</span></div>
          <div className="h-row-meta">
            <span>{lotsText(w.lots)} / {nf.format(w.totalLots)}</span>
            {w.replacedAt && <span>ei vastannut, arvottu uusi tilalle</span>}
            {mailText(w) && <span>{mailText(w)}</span>}
          </div>
          {onReplace && !w.replacedAt && <div><button type="button" className="h-btn h-btn-small" disabled={busy} onClick={() => onReplace(w)}>Arvo uusi tilalle</button></div>}
        </li>
      ))}
    </ul>
  );
}

export function Draw() {
  const [s, load, set] = useLoad(tools.drawOverview);
  const [msg, act] = useAct();
  const [busy, setBusy] = useState(false);
  const [trial, setTrial] = useState(null);
  const [all, setAll] = useState(false);
  const d = s.data || {};
  const people = d.participants || [];
  const lots = people.reduce((n, p) => n + (p.lots || 0), 0);
  const results = d.results || [];

  const guard = async (fn, ok) => { setBusy(true); await act(fn, ok); setBusy(false); };
  const tryIt = () => guard(async () => setTrial(await tools.drawRun(false)));
  const real = () => {
    const what = `${d.mainPrize ? 'Kymppikortti ja 10 pallotuubia' : '10 pallotuubia'}, ${nf.format(people.length)} pelaajaa ja ${lotsText(lots)}. Arvonta tehdään vain kerran, eikä tulosta voi perua.`;
    if (!window.confirm(`Arvotaanko voittajat?\n\n${what}`)) return;
    guard(async () => { const out = await tools.drawRun(true); set((p) => ({ ...(p || {}), results: out.winners || [] })); setTrial(null); }, 'Voittajat arvottu.');
  };
  const replace = (w) => {
    if (!window.confirm(`Arvotaanko uusi voittaja?\n\n${w.name || w.email} ei saa palkintoa (${prizeLabel(w)}).`)) return;
    guard(async () => { const next = await tools.drawReplace(w.id); set((p) => ({ ...(p || {}), results: next })); }, 'Uusi voittaja arvottu.');
  };
  const copy = async () => {
    const text = results.filter((r) => !r.replacedAt).map((r) => r.email).join(', ');
    try { await navigator.clipboard.writeText(text); act(async () => {}, 'Sähköpostit kopioitu.'); } catch { act(async () => { throw new Error('Kopiointi ei onnistunut.'); }); }
  };

  return (
    <Gate s={s}>
      <div className="v-stack">
        <section className="v-card">
          <header className="v-card-head"><h2>Arvonta 7.1.</h2><button type="button" className="v-link" onClick={load}>Päivitä</button></header>
          <p><b>{nf.format(people.length)}</b> pelaajaa, <b>{lotsText(lots)}</b></p>
          <p className="h-small h-muted">Helsinki {nf.format(d.helsinki ?? 0)}/100: {d.mainPrize ? 'kymppikortti arvotaan' : 'kymppikorttia ei arvota'}. 10 pallotuubia.</p>
          <Notice msg={msg} />
          {results.length > 0 ? (
            <>
              <header className="v-card-head"><h2>Voittajat</h2><button type="button" className="h-btn h-btn-small" onClick={copy}>Kopioi sähköpostit</button></header>
              <Winners winners={results} onReplace={replace} busy={busy} />
              <p className="h-small h-muted">Jos voittaja ei vastaa 14 päivässä, arvo hänen tilalleen uusi.</p>
            </>
          ) : (
            <>
              <div className="h-row-main">
                <button type="button" className="h-btn h-btn-small" disabled={busy || !people.length} onClick={tryIt}>Kokeile arvontaa</button>
                <button type="button" className="h-btn h-btn-lime h-btn-small" disabled={busy || !d.open || !people.length} onClick={real}>Arvo voittajat</button>
              </div>
              {!d.open && <p className="h-small h-muted">Arvo voittajat toimii 7.1.2027 alkaen. Arvat lasketaan 6.1. klo 23.59 asti.</p>}
              {trial && (<><h3>Kokeilu, ei tallennettu</h3><Winners winners={trial.winners || []} /></>)}
            </>
          )}
        </section>
        <section className="v-card">
          <header className="v-card-head"><h2>Mukana <span className="h-count">{people.length}</span></h2></header>
          {!people.length ? <Empty>Kukaan ei ole vielä tehnyt profiilia arvontaa varten.</Empty> : (
            <ol className="v-mini">
              {(all ? people : people.slice(0, 10)).map((p) => (
                <li key={p.email} className="v-mini-row"><span>{p.name || p.email}</span><span className="h-small h-muted">{lotsText(p.lots)}</span></li>
              ))}
            </ol>
          )}
          {people.length > 10 && <button type="button" className="v-link" onClick={() => setAll(!all)}>{all ? 'Näytä vähemmän' : `Näytä kaikki (${nf.format(people.length)})`}</button>}
        </section>
      </div>
    </Gate>
  );
}

// ── Käyttäjät ──────────────────────────────────────────────────────────────────────────────────
function norm(x) { return String(x || '').toLowerCase(); }

function Users({ s, set, mapRow, remove, noun }) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(40);
  const [msg, act] = useAct();
  const rows = useMemo(() => (s.data || []).map(mapRow), [s.data, mapRow]);
  const shown = rows.filter((r) => !q || norm(`${r.name} ${r.email} ${r.extra}`).includes(norm(q)));
  const del = (r) => {
    if (!window.confirm(`Poistetaanko ${noun} ${r.name || r.email} pysyvästi?\n\nSen tiedot poistuvat, eikä tätä voi perua.`)) return;
    act(async () => { await remove(r.id); set((p) => p.filter((x) => (x.user_id ?? x.id) !== r.id)); }, 'Tili poistettu.');
  };
  return (
    <section className="v-card">
      <header className="v-card-head"><h2>{noun === 'pelaajan' ? 'Pelaajat' : 'Käyttäjät'} <span className="h-count">{rows.length}</span></h2></header>
      <label className="h-field"><span>Hae nimellä tai sähköpostilla</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(40); }} /></label>
      <Notice msg={msg} />
      {!shown.length ? <Empty>Ei osumia.</Empty> : (
        <ul className="h-list">
          {shown.slice(0, limit).map((r) => (
            <li key={r.id} className="h-row">
              <div className="h-row-main"><b>{r.name || 'Nimetön'}</b>{r.tags.map((t) => <span key={t} className="h-tag">{t}</span>)}<span className="h-email">{r.email}</span></div>
              <div className="h-row-meta">{r.meta.map((m) => <span key={m}>{m}</span>)}</div>
              {!r.isAdmin && <div><button type="button" className="h-btn h-btn-small" onClick={() => del(r)}>Poista tili</button></div>}
            </li>
          ))}
        </ul>
      )}
      {shown.length > limit && <button type="button" className="v-link" onClick={() => setLimit(limit + 40)}>Näytä lisää</button>}
    </section>
  );
}

const seen = (iso) => (iso ? `nähty ${fmtWhen(iso)}` : 'ei kirjautunut');

export function KrossiUsers() {
  const [s, , set] = useLoad(tools.krossiUsers);
  const mapRow = useCallback((r) => ({
    id: r.user_id, name: r.display_name, email: r.email, isAdmin: r.is_admin, extra: `${r.area || ''} ${(r.admin_cities || []).join(' ')}`,
    tags: [r.is_admin && 'Ylläpitäjä', r.paid_at && 'Maksanut', (r.admin_cities || []).length > 0 && 'Tapahtuma-admin'].filter(Boolean),
    meta: [r.area, seen(r.last_sign_in_at), `${r.app_open_count || 0} avausta`, `${r.matches_recorded || 0} ottelua`].filter(Boolean),
  }), []);
  return <Gate s={s}><Users s={s} set={set} mapRow={mapRow} remove={tools.deleteKrossiUser} noun="pelaajan" /></Gate>;
}

export function KoutsiUsers() {
  const [s, , set] = useLoad(tools.koutsiUsers);
  const mapRow = useCallback((r) => ({
    id: r.user_id, name: r.display_name, email: r.email, isAdmin: r.is_admin, extra: '',
    tags: [r.is_admin && 'Ylläpitäjä', r.is_coach && 'Valmentaja', r.is_player && 'Pelaaja'].filter(Boolean),
    meta: [seen(r.last_sign_in_at), `${r.student_count || 0} pelaajaa`, `${r.group_count || 0} ryhmää`, `${r.training_count || 0} treeniä`],
  }), []);
  return <Gate s={s}><Users s={s} set={set} mapRow={mapRow} remove={tools.deleteKoutsiUser} noun="käyttäjän" /></Gate>;
}

// ── Palaute ────────────────────────────────────────────────────────────────────────────────────
export function Feedback() {
  const [s, , set] = useLoad(tools.feedback);
  const [msg, act] = useAct();
  const del = (f) => {
    if (!window.confirm('Poistetaanko palaute?')) return;
    act(async () => { await tools.deleteFeedback(f.id); set((p) => p.filter((x) => x.id !== f.id)); });
  };
  return (
    <Gate s={s}>
      <section className="v-card">
        <header className="v-card-head"><h2>Palaute <span className="h-count">{(s.data || []).length}</span></h2></header>
        <Notice msg={msg} />
        {!(s.data || []).length ? <Empty>Ei palautetta.</Empty> : (
          <ul className="h-list">
            {s.data.map((f) => (
              <li key={f.id} className="h-row">
                <div className="h-row-main"><b>{f.sender_name || 'Nimetön'}</b><span className="h-tag">{f.is_coach ? 'Valmentaja' : f.is_player ? 'Pelaaja' : 'Käyttäjä'}</span>{f.category && <span className="h-tag">{f.category}</span>}<span className="h-email">{f.email}</span></div>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{f.message}</p>
                <div className="h-row-meta"><span>{fmtWhen(f.created_at)}</span></div>
                <div><button type="button" className="h-btn h-btn-small" onClick={() => del(f)}>Poista</button></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Gate>
  );
}

// ── Avaimet (valmentaja-avaimet: teko ja poisto) ───────────────────────────────────────────────
const LENGTHS = [['6', '6 kk'], ['12', '12 kk'], ['muu', 'Muu'], ['free', 'Maksuton']];

function NewKey({ onMade }) {
  const [length, setLength] = useState('12');
  const [months, setMonths] = useState('3');
  const [uses, setUses] = useState('1');
  const [lastDay, setLastDay] = useState('');
  const [note, setNote] = useState('');
  const [own, setOwn] = useState('');
  const [msg, act] = useAct();
  const [busy, setBusy] = useState(false);
  const chosen = length === 'free' ? null : length === 'muu' ? Number(months) : Number(length);
  const okMonths = chosen === null || (Number.isInteger(chosen) && chosen >= 1 && chosen <= 36);
  const okUses = Number.isInteger(Number(uses)) && Number(uses) >= 1 && Number(uses) <= 1000;
  const make = async () => {
    setBusy(true);
    const done = await act(async () => {
      const code = await tools.createKey({ months: chosen, maxUses: Number(uses), note: note.trim(), code: own.trim() || null, expiresAt: lastDay ? new Date(`${lastDay}T23:59:59`).toISOString() : null });
      setNote(''); setOwn('');
      return code;
    }, 'Avain tehty.');
    setBusy(false);
    if (done) onMade();
  };
  return (
    <section className="v-card">
      <header className="v-card-head"><h2>Uusi avain</h2></header>
      <div className="h-seg" role="group" aria-label="Mitä avain antaa">
        {LENGTHS.map(([v, l]) => <button key={v} type="button" className={length === v ? 'is-on' : ''} aria-pressed={length === v} onClick={() => setLength(v)}>{l}</button>)}
      </div>
      {length === 'muu' && <label className="h-field"><span>Kuukautta ilmaiseksi (1–36)</span><input inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} /></label>}
      <label className="h-field"><span>Käyttökertoja (jos avain on jo olemassa, nämä lisätään siihen)</span><input inputMode="numeric" value={uses} onChange={(e) => setUses(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} /></label>
      <label className="h-field"><span>Viimeinen käyttöpäivä (ei pakollinen)</span><input type="date" value={lastDay} onChange={(e) => setLastDay(e.target.value)} /></label>
      <label className="h-field"><span>Muistiinpano (näkyy vain sinulle)</span><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
      <label className="h-field"><span>Avain (tyhjä = Koutsi arpoo, plussa kuuluu avaimeen)</span><input value={own} maxLength={40} autoCapitalize="off" onChange={(e) => setOwn(e.target.value)} /></label>
      <Notice msg={msg} />
      <button type="button" className="h-btn h-btn-lime" disabled={busy || !okMonths || !okUses} onClick={make}>{busy ? 'Tehdään…' : 'Luo avain'}</button>
    </section>
  );
}

export function Keys() {
  const [s, load] = useLoad(tools.keys);
  const [msg, act] = useAct();
  const rows = (s.data || []).map((r) => ({
    code: r.code, shown: r.shown || r.code, months: r.months ?? null, maxUses: r.max_uses, useCount: r.use_count, expiresAt: r.expires_at, note: r.note || '', revokedAt: r.revoked_at,
  }));
  const revoke = (k) => {
    if (!window.confirm(`Poistetaanko avain ${k.shown} käytöstä?\n\nJo alkaneet kokeilut jatkuvat, uusia ei voi enää aloittaa sillä.`)) return;
    act(async () => { await tools.revokeKey(k.code); await load(); });
  };
  return (
    <div className="v-stack">
      <NewKey onMade={load} />
      <Gate s={s}>
        <section className="v-card">
          <header className="v-card-head"><h2>Avaimet <span className="h-count">{rows.length}</span></h2></header>
          <Notice msg={msg} />
          {!rows.length ? <Empty>Ei vielä avaimia.</Empty> : (
            <ul className="h-list">
              {rows.map((k) => {
                const st = keyStatus(k);
                return (
                  <li key={k.code} className="h-row">
                    <div className="h-row-main"><b>{k.shown}</b><span className={`h-tag${st.works ? ' h-tag-ok' : ''}`}>{st.label}</span></div>
                    <div className="h-row-meta"><span>{keyGives(k.months)}</span><span>käytetty {k.useCount}/{k.maxUses}</span>{k.expiresAt && <span>voimassa {fmtWhen(k.expiresAt).split(' klo')[0]} asti</span>}</div>
                    {k.note && <p className="h-small" style={{ margin: 0 }}>{k.note}</p>}
                    {st.works && <div><button type="button" className="h-btn h-btn-small" onClick={() => revoke(k)}>Poista käytöstä</button></div>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </Gate>
    </div>
  );
}
