// main.jsx — krossi.app/hallinta: the owner's own admin page for Krossi and Krossi Koutsi.
// Sign-in is shared with the Krossi app (same origin); only admins get any data.

import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { currentSession, db, isAdmin, koutsiData, krossiData, signIn, signOutHere } from './api.js';
import { Mails, Overview, Sources, Waitlist } from './views.jsx';
import { KoutsiBilling, KoutsiCoaches, KoutsiOverview, KoutsiPlans, KoutsiUsage } from './koutsi-views.jsx';
import { KOUTSI_RANGES, summarizeKoutsi } from './koutsi.js';
import { RANGES, fmtWhen, summarize } from './format.js';
import { Draw, Feedback, Keys, KoutsiUsers, KrossiUsers } from './tools.jsx';

function App() {
  const [state, setState] = useState({ phase: 'loading' });

  const check = useCallback(async () => {
    const session = await currentSession();
    if (!session) return setState({ phase: 'signedOut' });
    if (!(await isAdmin())) return setState({ phase: 'denied', email: session.user?.email || '' });
    setState({ phase: 'in', email: session.user?.email || '' });
  }, []);

  useEffect(() => {
    check();
    const { data } = db.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') check();
    });
    return () => data.subscription.unsubscribe();
  }, [check]);

  if (state.phase === 'loading') return <div className="h-center"><p className="h-muted">Ladataan…</p></div>;
  if (state.phase === 'signedOut') return <SignIn />;
  if (state.phase === 'denied') {
    return (
      <div className="h-center">
        <div className="h-card h-narrow">
          <h1>Ei pääsyä</h1>
          <p className="h-muted">Tällä tilillä ei ole pääsyä hallintaan.</p>
          <button type="button" className="h-btn" onClick={signOutHere}>Kirjaudu toisella tilillä</button>
        </div>
      </div>
    );
  }
  return <Shell email={state.email} />;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-center">
      <form className="h-card h-narrow" onSubmit={submit}>
        <div className="h-brand">Krossi <span>hallinta</span></div>
        <p className="h-muted">Jos olet kirjautunut Krossiin tällä selaimella, olet sisällä automaattisesti.</p>
        <a className="h-btn h-btn-lime" href="/pelaa/liity?tila=kirjaudu">Kirjaudu Krossiin</a>
        <p className="h-small h-muted">Kirjauduttuasi avaa uudelleen hallinta.krossi.app.</p>
        <div className="h-or"><span>tai salasanalla</span></div>
        <label className="h-field">
          <span>Sähköposti</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="h-field">
          <span>Salasana</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="h-error" role="alert">{error}</p>}
        <button type="submit" className="h-btn" disabled={busy || !email || !password}>{busy ? 'Kirjaudutaan…' : 'Kirjaudu'}</button>
      </form>
    </div>
  );
}

const VIEWS = [
  { id: 'yleiskatsaus', label: 'Yleiskatsaus', icon: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 4v3h6V4z' },
  { id: 'odotuslista', label: 'Odotuslista', icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.7 2.6 3 5.2', badge: true },
  { id: 'sahkopostit', label: 'Sähköpostit', icon: 'M3.5 6h17v12h-17zM3.5 6.5l8.5 6.5 8.5-6.5' },
  { id: 'lahteet', label: 'Lähteet', icon: 'M5 19V11M10 19V5M15 19v-6M20 19V8' },
  { id: 'arvonta', label: 'Arvonta', icon: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3' },
  { id: 'kayttajat', label: 'Käyttäjät', icon: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5' },
];
const KOUTSI_VIEWS = [
  { id: 'koutsi-yleiskatsaus', label: 'Yleiskatsaus', icon: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 4v3h6V4z' },
  { id: 'koutsi-valmentajat', label: 'Valmentajat', icon: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5' },
  { id: 'koutsi-kaytto', label: 'Käyttö', icon: 'M4 18l5-6 4 3 7-9M4 20h16' },
  { id: 'koutsi-tilaukset', label: 'Tilaukset ja avaimet', short: 'Tilaukset', icon: 'M14.5 9.5a4 4 0 1 0-3.4 3.9L14 17h2v2h2v2h3v-3l-6.6-6.6a4 4 0 0 0-.4-1.9zM8.5 8.5h.01' },
  { id: 'koutsi-laskutus', label: 'Laskutus', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6' },
  { id: 'koutsi-kayttajat', label: 'Käyttäjät', icon: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5' },
  { id: 'koutsi-palaute', label: 'Palaute', icon: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5' },
  { id: 'koutsi-avaimet', label: 'Avaimet', icon: 'M14.5 9.5a4 4 0 1 0-3.4 3.9L14 17h2v2h2v2h3v-3l-6.6-6.6a4 4 0 0 0-.4-1.9zM8.5 8.5h.01' },
];
// Työkalut load their own data and have no time range.
const TOOL_IDS = new Set(['arvonta', 'kayttajat', 'koutsi-kayttajat', 'koutsi-palaute', 'koutsi-avaimet']);
const TITLES = Object.fromEntries([...VIEWS, ...KOUTSI_VIEWS].map((v) => [v.id, v.label]));
const KOUTSI_IDS = new Set(KOUTSI_VIEWS.map((v) => v.id));

const PRODUCT_KEY = 'hallinta.product';
const PRODUCTS = [
  { id: 'krossi', label: 'Krossi', home: 'yleiskatsaus' },
  { id: 'koutsi', label: 'Krossi Koutsi', home: 'koutsi-yleiskatsaus' },
];

function savedProduct() {
  try { return window.localStorage.getItem(PRODUCT_KEY) === 'koutsi' ? 'koutsi' : 'krossi'; } catch { return 'krossi'; }
}

/** A link to a view decides the product; with no view in the address the last choice is used. */
function viewFromHash() {
  const id = window.location.hash.replace(/^#/, '');
  if (TITLES[id]) return id;
  return savedProduct() === 'koutsi' ? 'koutsi-yleiskatsaus' : 'yleiskatsaus';
}

function ProductSwitch({ product, onPick, dark }) {
  return (
    <div className={`h-product${dark ? ' is-dark' : ''}`} role="group" aria-label="Tuote">
      {PRODUCTS.map((p) => (
        <button key={p.id} type="button" className={product === p.id ? 'is-on' : ''} aria-pressed={product === p.id} onClick={() => onPick(p)}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

function Icon({ d }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function Shell({ email }) {
  const [view, setView] = useState(viewFromHash);
  const [data, setData] = useState(null);
  const [kdata, setKdata] = useState(null);
  const [kerror, setKerror] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState('all');
  const [showOwn, setShowOwn] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setKerror('');
    const [k, c] = await Promise.allSettled([krossiData(), koutsiData()]);
    if (k.status === 'fulfilled') setData(k.value); else setError(k.reason.message);
    if (c.status === 'fulfilled') setKdata(c.value); else setKerror(c.reason.message);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id) => { window.location.hash = id; };
  const s = useMemo(() => (data ? summarize(data, { range, showOwn }) : null), [data, range, showOwn]);
  const ks = useMemo(() => (kdata ? summarizeKoutsi(kdata, { range, showOwn }) : null), [kdata, range, showOwn]);
  const isKoutsi = KOUTSI_IDS.has(view);
  const product = isKoutsi ? 'koutsi' : 'krossi';
  useEffect(() => {
    try { window.localStorage.setItem(PRODUCT_KEY, product); } catch { /* private mode: the choice just isn't remembered */ }
  }, [product]);
  const pick = (p) => { if (p.id !== product) go(p.home); };
  const ranges = isKoutsi ? KOUTSI_RANGES : RANGES;
  const shownRange = isKoutsi && range === 'campaign' ? '30d' : range;
  const badge = s ? s.emailOnly.length + s.accountNoProfile.length : 0;

  const nav = (cls, list = VIEWS) => list.map((v) => (
    <a key={v.id} href={`#${v.id}`} className={`${cls}${view === v.id ? ' is-on' : ''}`} aria-current={view === v.id ? 'page' : undefined}>
      <Icon d={v.icon} />
      <span>{cls.includes('tab') ? (v.short || v.label) : v.label}</span>
      {v.badge && badge > 0 && <b className="nav-badge">{badge}</b>}
    </a>
  ));

  return (
    <div className="h-app">
      <aside className="h-side">
        <div className="h-brand h-brand-dark">Krossi <span>hallinta</span></div>
        <ProductSwitch product={product} onPick={pick} dark />
        <nav className="h-side-nav" aria-label={isKoutsi ? 'Krossi Koutsi' : 'Krossi'}>{nav('h-side-link', isKoutsi ? KOUTSI_VIEWS : VIEWS)}</nav>
        <div className="h-side-foot">
          <button type="button" className="h-side-refresh" onClick={load} disabled={loading}>{loading ? 'Päivitetään…' : 'Päivitä tiedot'}</button>
          {data && <span className="h-small">Päivitetty {fmtWhen(data.generatedAt)}</span>}
          <div className="h-side-me">
            <span className="h-me">{(email || '?').charAt(0).toUpperCase()}</span>
            <span className="h-side-email" title={email}>{email}</span>
          </div>
          <button type="button" className="h-side-out" onClick={signOutHere}>Kirjaudu ulos tältä sivulta</button>
        </div>
      </aside>

      <div className="h-content">
        <header className="h-head">
          <div className="h-only-phone-block"><ProductSwitch product={product} onPick={pick} /></div>
          <div className="h-head-row">
            <h1>{TITLES[view]}</h1>
            <button type="button" className="h-btn h-btn-small h-only-phone" onClick={load} disabled={loading}>{loading ? '…' : 'Päivitä'}</button>
          </div>
          {!TOOL_IDS.has(view) && <div className="h-filters">
            <div className="h-seg" role="group" aria-label="Aikaväli">
              {ranges.map((r) => (
                <button key={r.value} type="button" className={shownRange === r.value ? 'is-on' : ''} aria-pressed={shownRange === r.value} onClick={() => setRange(r.value)}>
                  {r.label}
                </button>
              ))}
            </div>
            <label className="h-check">
              <input type="checkbox" checked={showOwn} onChange={(e) => setShowOwn(e.target.checked)} />
              <span>Omat testitilit mukaan</span>
            </label>
          </div>}
        </header>
        <main className="h-main">
          {view === 'arvonta' && <Draw />}
          {view === 'kayttajat' && <KrossiUsers />}
          {view === 'koutsi-kayttajat' && <KoutsiUsers />}
          {view === 'koutsi-palaute' && <Feedback />}
          {view === 'koutsi-avaimet' && <Keys />}
          {!TOOL_IDS.has(view) && !isKoutsi && error && <p className="h-error" role="alert">{error}</p>}
          {!TOOL_IDS.has(view) && isKoutsi && kerror && <p className="h-error" role="alert">{kerror}</p>}
          {!TOOL_IDS.has(view) && !isKoutsi && !s && !error && <p className="h-muted">Ladataan…</p>}
          {!TOOL_IDS.has(view) && isKoutsi && !ks && !kerror && <p className="h-muted">Ladataan…</p>}
          {ks && view === 'koutsi-yleiskatsaus' && <KoutsiOverview k={ks} go={go} />}
          {ks && view === 'koutsi-valmentajat' && <KoutsiCoaches k={ks} />}
          {ks && view === 'koutsi-kaytto' && <KoutsiUsage k={ks} />}
          {ks && view === 'koutsi-tilaukset' && <KoutsiPlans k={ks} />}
          {ks && view === 'koutsi-laskutus' && <KoutsiBilling k={ks} />}
          {s && view === 'yleiskatsaus' && <Overview s={s} range={range} go={go} />}
          {s && view === 'odotuslista' && <Waitlist s={s} />}
          {s && view === 'sahkopostit' && <Mails s={s} />}
          {s && view === 'lahteet' && <Sources s={s} />}
        </main>
      </div>

      <nav className="h-tabbar" aria-label="Näkymät">
        {nav('h-tab-link', isKoutsi ? KOUTSI_VIEWS : VIEWS)}
      </nav>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
