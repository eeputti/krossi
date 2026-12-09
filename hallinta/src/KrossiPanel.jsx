// KrossiPanel — the Krossi tab: the odotuslista funnel, who gave an e-mail but has no account or
// profile yet, the waitlist mails, sources, and accounts made without the landing form.

import { useMemo, useState } from 'react';
import {
  MAIL_STATE_LABELS, RANGES, fmtWhen, nextMail, pct, sentMails, sourceLabel, summarize,
} from './format.js';

export function KrossiPanel({ data }) {
  const [range, setRange] = useState('all');
  const [showOwn, setShowOwn] = useState(false);
  const s = useMemo(() => summarize(data, { range, showOwn }), [data, range, showOwn]);
  const f = s.funnel;

  return (
    <div className="h-stack">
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
          <span>Näytä omat testitilit</span>
        </label>
      </div>

      <section className="h-funnel" aria-label="Odotuslistan suppilo">
        <Stat label="Antoi sähköpostin" value={f.emails} />
        <Stat label="Teki tilin" value={f.accounts} note={pct(f.accounts, f.emails)} />
        <Stat label="Valmis profiili" value={f.profiles} note={pct(f.profiles, f.emails)} />
        <Stat label="Tili ilman lomaketta" value={f.extraAccounts} note={f.extraAccounts ? `${f.extraProfiles} profiilia` : ''} quiet />
      </section>

      <Section
        title="Sähköposti annettu, ei tiliä"
        count={s.emailOnly.length}
        hint="Antoivat osoitteensa etusivulla, mutta eivät ole vielä luoneet tiliä."
        empty="Ei ketään tällä aikavälillä."
      >
        {s.emailOnly.map((p) => <PersonRow key={p.id} p={p} />)}
      </Section>

      <Section
        title="Tili tehty, profiili kesken"
        count={s.accountNoProfile.length}
        hint="Tili on olemassa, mutta pelaajaprofiili (ja arpa) puuttuu."
        empty="Ei ketään tällä aikavälillä."
      >
        {s.accountNoProfile.map((p) => <PersonRow key={p.id} p={p} account />)}
      </Section>

      <Section
        title="Tili ilman etusivun lomaketta"
        count={s.extraNoProfile.length + s.extraDone.length}
        hint="Tehty suoraan sovelluksessa tai Googlella/Applella ilman, että osoite kirjattiin etusivulle."
        empty="Ei ketään tällä aikavälillä."
      >
        {[...s.extraNoProfile, ...s.extraDone].map((a) => <AccountRow key={a.id} a={a} />)}
      </Section>

      <section className="h-section">
        <h2>Sähköpostiketjut</h2>
        <p className="h-small h-muted">Odotuslistan viestit tämän aikavälin osoitteille. Sait arpasi! ja kutsumuistutus lähtevät vain profiilin tehneille.</p>
        <div className="h-table-wrap">
          <table className="h-table">
            <thead>
              <tr>
                <th>Viesti</th>
                <th>{MAIL_STATE_LABELS.sent}</th>
                <th>{MAIL_STATE_LABELS.waiting}</th>
                <th>{MAIL_STATE_LABELS.skipped}</th>
                <th>{MAIL_STATE_LABELS.failed}</th>
              </tr>
            </thead>
            <tbody>
              {s.mails.map((m) => (
                <tr key={m.key}>
                  <td><strong>{m.label}</strong><span className="h-small h-muted">{m.when}</span></td>
                  <td className="h-num">{m.counts.sent}</td>
                  <td className="h-num">{m.counts.waiting + m.counts.sending}</td>
                  <td className="h-num h-muted">{m.counts.skipped}</td>
                  <td className={`h-num${m.counts.failed ? ' h-bad' : ' h-muted'}`}>{m.counts.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="h-small h-muted">Avauksia ei seurata: iPhonen Mail avaa viestit itse, joten luku olisi harhaanjohtava. Valmis profiili kertoo, toimiiko ketju.</p>
      </section>

      <section className="h-section">
        <h2>Mistä tulivat</h2>
        {s.sources.length === 0 ? <p className="h-muted">Ei ketään tällä aikavälillä.</p> : (
          <div className="h-table-wrap">
            <table className="h-table">
              <thead><tr><th>Lähde</th><th>Sähköposteja</th><th>Profiileja</th></tr></thead>
              <tbody>
                {s.sources.map((r) => (
                  <tr key={r.source}>
                    <td>{sourceLabel(r.source)}</td>
                    <td className="h-num">{r.emails}</td>
                    <td className="h-num">{r.profiles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <details className="h-section h-details">
        <summary><h2>Valmiit profiilit <span className="h-count">{s.done.length}</span></h2></summary>
        <ul className="h-list">
          {s.done.map((p) => <PersonRow key={p.id} p={p} account />)}
        </ul>
      </details>

      <p className="h-small h-muted">Päivitetty {fmtWhen(data.generatedAt)}</p>
    </div>
  );
}

function Stat({ label, value, note, quiet }) {
  return (
    <div className={`h-stat${quiet ? ' is-quiet' : ''}`}>
      <span className="h-stat-label">{label}</span>
      <strong className="h-stat-value">{value}</strong>
      {note && <span className="h-stat-note">{note}</span>}
    </div>
  );
}

function Section({ title, count, hint, empty, children }) {
  return (
    <section className="h-section">
      <h2>{title} <span className="h-count">{count}</span></h2>
      {hint && <p className="h-small h-muted">{hint}</p>}
      {count === 0 ? <p className="h-muted">{empty}</p> : <ul className="h-list">{children}</ul>}
    </section>
  );
}

function Email({ email }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: the address is selectable anyway */ }
  };
  return (
    <span className="h-email">
      <a href={`mailto:${email}`}>{email}</a>
      <button type="button" className="h-copy" onClick={copy} aria-label={`Kopioi ${email}`}>{copied ? 'Kopioitu' : 'Kopioi'}</button>
    </span>
  );
}

function PersonRow({ p, account }) {
  const sent = sentMails(p);
  const next = nextMail(p);
  return (
    <li className="h-row">
      <div className="h-row-main">
        <Email email={p.email} />
        {p.name && <span className="h-name">{p.name}</span>}
        {p.own && <span className="h-tag">Oma testitili</span>}
        {p.unsubscribedAt && <span className="h-tag h-tag-warn">Ei halua viestejä</span>}
      </div>
      <div className="h-row-meta">
        <span>Liittyi {fmtWhen(p.joinedAt)}</span>
        <span>{sourceLabel(p.source)}</span>
        {account && p.accountAt && <span>Tili {fmtWhen(p.accountAt)}</span>}
        {account && p.lastSignInAt && <span>Kirjautui viimeksi {fmtWhen(p.lastSignInAt)}</span>}
        {p.profileAt && <span>Profiili {fmtWhen(p.profileAt)}</span>}
        {p.invited > 0 && <span>Kutsui {p.invited}</span>}
      </div>
      <div className="h-row-mails">
        {sent.length === 0 && <span className="h-muted">Ei vielä viestejä</span>}
        {sent.map((m) => <span key={m.label} className="h-mail is-sent">{m.label}, {fmtWhen(m.sentAt)}</span>)}
        {next && <span className="h-mail">Seuraavaksi: {next.label} ({next.when})</span>}
      </div>
    </li>
  );
}

function AccountRow({ a }) {
  return (
    <li className="h-row">
      <div className="h-row-main">
        <Email email={a.email || ''} />
        {a.name && <span className="h-name">{a.name}</span>}
        {a.own && <span className="h-tag">Oma testitili</span>}
        <span className={`h-tag${a.profile ? ' h-tag-ok' : ' h-tag-warn'}`}>{a.profile ? 'Profiili valmis' : 'Ei profiilia'}</span>
      </div>
      <div className="h-row-meta">
        <span>Tili {fmtWhen(a.accountAt)}</span>
        {a.lastSignInAt && <span>Kirjautui viimeksi {fmtWhen(a.lastSignInAt)}</span>}
        {a.opens > 0 && <span>Avannut Krossin {a.opens} kertaa</span>}
      </div>
    </li>
  );
}
