// main.jsx — krossi.app/hallinta: the owner's own admin page for Krossi and Krossi Koutsi.
// Sign-in is shared with the Krossi app (same origin); only admins get any data.

import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import { currentSession, db, isAdmin, krossiData, signIn, signOutHere } from './api.js';
import { KrossiPanel } from './KrossiPanel.jsx';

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

const TABS = [
  { id: 'krossi', label: 'Krossi' },
  { id: 'koutsi', label: 'Koutsi', soon: true },
];

function Shell({ email }) {
  const [tab, setTab] = useState('krossi');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="h-page">
      <header className="h-top">
        <div className="h-brand">Krossi <span>hallinta</span></div>
        <div className="h-top-right">
          <button type="button" className="h-btn h-btn-small" onClick={load} disabled={loading}>{loading ? 'Päivitetään…' : 'Päivitä'}</button>
          <span className="h-me" title={email}>{(email || '?').charAt(0).toUpperCase()}</span>
        </div>
      </header>
      <nav className="h-tabs" aria-label="Osiot">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`h-tab${tab === t.id ? ' is-on' : ''}`}
            aria-current={tab === t.id ? 'page' : undefined}
            disabled={t.soon}
            onClick={() => setTab(t.id)}
          >
            {t.label}{t.soon && <em>Tulossa</em>}
          </button>
        ))}
      </nav>
      <main className="h-main">
        {error && <p className="h-error" role="alert">{error}</p>}
        {tab === 'krossi' && (data ? <KrossiPanel data={data} /> : !error && <p className="h-muted">Ladataan…</p>)}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
