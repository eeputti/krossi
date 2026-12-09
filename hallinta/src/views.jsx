// views.jsx — the Krossi views of the hallinta page, one screen each:
// Yleiskatsaus, Odotuslista, Sähköpostit, Lähteet. `s` = summarize(data, filters).

import { useState } from 'react';
import { DailyChart, SourceChart } from './charts.jsx';
import {
  MAIL_STATE_LABELS, dailySeries, fmtWhen, nextMail, pct, sentMails, sourceLabel,
} from './format.js';

export function Overview({ s, range, go }) {
  const f = s.funnel;
  const waiting = [...s.emailOnly, ...s.accountNoProfile];
  return (
    <div className="v-grid">
      <section className="h-funnel" aria-label="Odotuslistan suppilo">
        <Stat label="Antoi sähköpostin" value={f.emails} />
        <Stat label="Teki tilin" value={f.accounts} note={pct(f.accounts, f.emails)} />
        <Stat label="Valmis profiili" value={f.profiles} note={pct(f.profiles, f.emails)} />
        <Stat label="Tili ilman lomaketta" value={f.extraAccounts} note={f.extraAccounts ? `${f.extraProfiles} profiilia` : ''} quiet />
      </section>

      {s.bounced.length > 0 && (
        <section className="v-card v-wide">
          <header className="v-card-head">
            <h2>Posti ei mene perille <span className="h-count">{s.bounced.length}</span></h2>
          </header>
          <ul className="v-mini">
            {s.bounced.map((p) => (
              <li key={p.id}>
                <Email email={p.email} />
                <span className="h-small h-muted">Posti palautui {fmtWhen(p.bouncedAt)}, liittyi {fmtWhen(p.joinedAt)}</span>
              </li>
            ))}
          </ul>
          <p className="h-small h-muted">Yleensä kirjoitusvirhe osoitteessa, esimerkiksi gmail.con. Korjaa osoite krossi_waitlist-riviin tai kysy ihmiseltä uusi.</p>
        </section>
      )}

      <section className="v-card v-wide">
        <header className="v-card-head">
          <h2>Uudet sähköpostit päivittäin</h2>
        </header>
        <DailyChart days={dailySeries(s.people, range)} />
      </section>

      <section className="v-card">
        <header className="v-card-head">
          <h2>Profiili puuttuu <span className="h-count">{waiting.length}</span></h2>
          {waiting.length > 0 && <button type="button" className="v-link" onClick={() => go('odotuslista')}>Näytä kaikki</button>}
        </header>
        {waiting.length === 0 ? <p className="h-muted">Kaikki ovat tehneet profiilin.</p> : (
          <ul className="v-mini">
            {waiting.slice(0, 5).map((p) => (
              <li key={p.id}>
                <Email email={p.email} />
                <span className="h-small h-muted">{p.stage === 'account' ? 'Tili tehty, profiili kesken' : 'Ei tiliä'}, {fmtWhen(p.joinedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="v-card">
        <header className="v-card-head">
          <h2>Sähköpostiketjut</h2>
          <button type="button" className="v-link" onClick={() => go('sahkopostit')}>Avaa</button>
        </header>
        <ul className="v-mini">
          {s.mails.map((m) => (
            <li key={m.key} className="v-mini-row">
              <span>{m.label}</span>
              <span className="h-small h-muted">{m.counts.sent} lähetetty, {m.counts.waiting + m.counts.sending} odottaa{m.counts.failed ? `, ${m.counts.failed} epäonnistui` : ''}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const LISTS = [
  { id: 'email', label: 'Ei tiliä', pick: (s) => s.emailOnly, hint: 'Antoivat osoitteensa etusivulla, mutta eivät ole vielä luoneet tiliä.' },
  { id: 'account', label: 'Profiili kesken', pick: (s) => s.accountNoProfile, hint: 'Tili on olemassa, mutta pelaajaprofiili ja arpa puuttuvat.' },
  { id: 'extra', label: 'Ilman lomaketta', pick: (s) => [...s.extraNoProfile, ...s.extraDone], hint: 'Tili tehty suoraan sovelluksessa tai Googlella/Applella ilman etusivun lomaketta.' },
  { id: 'done', label: 'Valmiit', pick: (s) => s.done, hint: 'Profiili valmis, mukana arvonnassa.' },
];

export function Waitlist({ s }) {
  const [list, setList] = useState('email');
  const cur = LISTS.find((l) => l.id === list);
  const rows = cur.pick(s);
  return (
    <div className="v-stack">
      <div className="h-seg h-seg-tabs" role="tablist" aria-label="Lista">
        {LISTS.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={list === l.id} className={list === l.id ? 'is-on' : ''} onClick={() => setList(l.id)}>
            {l.label} <b>{l.pick(s).length}</b>
          </button>
        ))}
      </div>
      <p className="h-small h-muted">{cur.hint}</p>
      {rows.length === 0 ? <p className="v-empty">Ei ketään tällä aikavälillä.</p> : (
        <div className="v-card v-flush">
          <ul className="h-list">
            {list === 'extra'
              ? rows.map((a) => <AccountRow key={a.id} a={a} />)
              : rows.map((p) => <PersonRow key={p.id} p={p} account={list !== 'email'} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Mails({ s }) {
  return (
    <div className="v-stack">
      <div className="v-card v-flush">
        <div className="h-table-wrap">
          <table className="h-table">
            <thead>
              <tr>
                <th>Viesti</th>
                <th>{MAIL_STATE_LABELS.sent}</th>
                <th>{MAIL_STATE_LABELS.waiting}</th>
                <th>{MAIL_STATE_LABELS.skipped}</th>
                <th>{MAIL_STATE_LABELS.failed}</th>
                <th>Avattu</th>
                <th>Klikattu</th>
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
                  <td className="h-num">{m.opened}</td>
                  <td className="h-num">{m.clicked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="h-small h-muted">Luvut koskevat valitun aikavälin osoitteita. Sait arpasi! ja kutsumuistutus lähtevät vain profiilin tehneille. Kenelle mikin viesti on lähtenyt, näkyy Odotuslistassa jokaisen kohdalla.</p>
      <p className="h-small h-muted">Avattu ja Klikattu = montako ihmistä on avannut viestin tai klikannut sen linkkiä. Avausluku on yläraja, koska esimerkiksi iPhone avaa viestit itse taustalla. Klikkaus on luotettavampi. Luvut alkavat kertyä vasta seurannan käyttöönoton jälkeen lähteneistä viesteistä.</p>
    </div>
  );
}

export function Sources({ s }) {
  return s.sources.length === 0 ? <p className="v-empty">Ei ketään tällä aikavälillä.</p> : (
    <div className="v-stack">
      <section className="v-card">
        <SourceChart sources={s.sources} />
      </section>
      <p className="h-small h-muted">Lähde tulee linkin ?ref-merkinnästä: jokaisella Meta-mainoksella, valmentajaviestillä ja kaverin kutsulinkillä on omansa.</p>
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
        {p.bouncedAt && <span className="h-tag h-tag-bad">Posti palautui</span>}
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
        {sent.map((m) => (
          <span key={m.label} className="h-mail is-sent">
            {m.label}, {fmtWhen(m.sentAt)}
            {m.openedAt && <>, avattu {fmtWhen(m.openedAt)}</>}
            {m.clickedAt && <>, klikattu {fmtWhen(m.clickedAt)}</>}
          </span>
        ))}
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
