// main.jsx — krossi.app/hallinta: the owner's own admin page for Krossi and Krossi Koutsi.
// Sign-in is shared with the Krossi app (same origin); only admins get any data.

import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { currentSession, db, isAdmin, krossiData, signIn, signOutHere } from './api.js';
import { Mails, Overview, Sources, Waitlist } from './views.jsx';
import { RANGES, fmtWhen, summarize } from './format.js';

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
];
const TITLES = Object.fromEntries(VIEWS.map((v) => [v.id, v.label]));

function viewFromHash() {
  const id = window.location.hash.replace(/^#/, '');
  return TITLES[id] ? id : 'yleiskatsaus';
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
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState('all');
  const [showOwn, setShowOwn] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await krossiData());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id) => { window.location.hash = id; };
  const s = useMemo(() => (data ? summarize(data, { range, showOwn }) : null), [data, range, showOwn]);
  const badge = s ? s.emailOnly.length + s.accountNoProfile.length : 0;

  const nav = (cls) => VIEWS.map((v) => (
    <a key={v.id} href={`#${v.id}`} className={`${cls}${view === v.id ? ' is-on' : ''}`} aria-current={view === v.id ? 'page' : undefined}>
      <Icon d={v.icon} />
      <span>{v.label}</span>
      {v.badge && badge > 0 && <b className="nav-badge">{badge}</b>}
    </a>
  ));

  return (
    <div className="h-app">
      <aside className="h-side">
        <div className="h-brand h-brand-dark">Krossi <span>hallinta</span></div>
        <div className="h-side-group">Krossi</div>
        <nav className="h-side-nav" aria-label="Krossi">{nav('h-side-link')}</nav>
        <div className="h-side-group">Koutsi</div>
        <span className="h-side-link is-soon">
          <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM5.6 6.3c3 2.6 3 8.8 0 11.4M18.4 6.3c-3 2.6-3 8.8 0 11.4" />
          <span>Koutsi</span><em>Tulossa</em>
        </span>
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
          <div className="h-head-row">
            <h1>{TITLES[view]}</h1>
            <button type="button" className="h-btn h-btn-small h-only-phone" onClick={load} disabled={loading}>{loading ? '…' : 'Päivitä'}</button>
          </div>
          <div className="h-filters">
            <div className="h-seg" role="group" aria-label="Aikaväli">
              {RANGES.map((r) => (
                <button key={r.value} type="button" className={range === r.value ? 'is-on' : ''} aria-pressed={range === r.value} onClick={() => setRange(r.value)}>
                  {r.label}
                </button>
              ))}
            </div>
            <label className="h-check">
              <input type="checkbox" checked={showOwn} onChange={(e) => setShowOwn(e.target.checked)} />
              <span>Omat testitilit mukaan</span>
            </label>
          </div>
        </header>
        <main className="h-main">
          {error && <p className="h-error" role="alert">{error}</p>}
          {!s && !error && <p className="h-muted">Ladataan…</p>}
          {s && view === 'yleiskatsaus' && <Overview s={s} range={range} go={go} />}
          {s && view === 'odotuslista' && <Waitlist s={s} />}
          {s && view === 'sahkopostit' && <Mails s={s} />}
          {s && view === 'lahteet' && <Sources s={s} />}
        </main>
      </div>

      <nav className="h-tabbar" aria-label="Näkymät">{nav('h-tab-link')}</nav>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
