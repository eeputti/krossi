// koutsi-views.jsx — the Koutsi views of the hallinta page, one screen each: Yleiskatsaus,
// Valmentajat, Käyttö, Tilaukset ja avaimet, Laskutus. `k` = summarizeKoutsi(data, filters).

import { useState } from 'react';
import { CountBars, DailyChart } from './charts.jsx';
import { fmtWhen } from './format.js';
import { DEVICE_LABELS, PLAN_LABELS, PLAN_ORDER, euros, keyGives, usageSeries } from './koutsi.js';

const SESSION_LABELS = { profile: 'Valmentajat', rest: 'Pelaajat' };

function Stat({ label, value, note, quiet }) {
  return (
    <div className={`h-stat${quiet ? ' is-quiet' : ''}`}>
      <span className="h-stat-label">{label}</span>
      <strong className="h-stat-value">{value}</strong>
      {note && <span className="h-stat-note">{note}</span>}
    </div>
  );
}

const Empty = ({ children = 'Ei vielä mitään tällä aikavälillä.' }) => <p className="v-empty">{children}</p>;

function planTag(plan) {
  const cls = plan === 'active' ? ' h-tag-ok' : plan === 'past_due' || plan === 'ended' ? ' h-tag-warn' : '';
  return <span className={`h-tag${cls}`}>{PLAN_LABELS[plan] || plan}</span>;
}

export function KoutsiOverview({ k, go }) {
  const trial = k.planCounts.trial;
  return (
    <div className="v-grid">
      <section className="h-funnel" aria-label="Koutsin luvut">
        <Stat label="Valmentajat" value={k.coaches.length} note={`${k.activeCoaches.length} aktiivista`} />
        <Stat label="Pelaajat" value={k.players.length} note={`${k.activePlayers.length} aktiivista`} />
        <Stat label="Käyttökertoja" value={k.sessions} note={k.errorsN ? `${k.errorsN} virhettä` : 'ei virheitä'} />
        <Stat label="Tilauksia" value={k.planCounts.active} note={`${trial} kokeilussa`} quiet />
      </section>

      <section className="v-card v-wide">
        <header className="v-card-head">
          <h2>Käyttökerrat päivittäin</h2>
          <button type="button" className="v-link" onClick={() => go('koutsi-kaytto')}>Avaa käyttö</button>
        </header>
        {k.sessions === 0 ? <Empty /> : <DailyChart days={usageSeries(k.usageDays, k.range)} labels={SESSION_LABELS} title="Käyttökerrat päivittäin" noun="käyttökertaa" />}
      </section>

      <section className="v-card">
        <header className="v-card-head">
          <h2>Valmentajat <span className="h-count">{k.coaches.length}</span></h2>
          <button type="button" className="v-link" onClick={() => go('koutsi-valmentajat')}>Näytä kaikki</button>
        </header>
        {k.coaches.length === 0 ? <Empty>Ei valmentajia.</Empty> : (
          <ul className="v-mini">
            {k.coaches.slice(0, 5).map((c) => (
              <li key={c.id} className="v-mini-row">
                <span>{c.name}</span>
                <span className="h-small h-muted">{PLAN_LABELS[c.plan]}, {c.seen ? `nähty ${fmtWhen(new Date(c.seen).toISOString())}` : 'ei kirjautunut'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="v-card">
        <header className="v-card-head">
          <h2>Tilaukset</h2>
          <button type="button" className="v-link" onClick={() => go('koutsi-tilaukset')}>Avaa</button>
        </header>
        <ul className="v-mini">
          {PLAN_ORDER.filter((p) => k.planCounts[p] > 0).map((p) => (
            <li key={p} className="v-mini-row"><span>{PLAN_LABELS[p]}</span><span className="h-small h-muted">{k.planCounts[p]}</span></li>
          ))}
          {k.coaches.length === 0 && <li className="h-muted">Ei valmentajia.</li>}
        </ul>
      </section>
    </div>
  );
}

export function KoutsiCoaches({ k }) {
  const [filter, setFilter] = useState('all');
  const rows = k.coaches.filter((c) => filter === 'all' || c.plan === filter);
  const filters = [{ id: 'all', label: 'Kaikki', n: k.coaches.length }, ...PLAN_ORDER.filter((p) => k.planCounts[p] > 0).map((p) => ({ id: p, label: PLAN_LABELS[p], n: k.planCounts[p] }))];
  return (
    <div className="v-stack">
      <div className="h-seg h-seg-tabs" role="tablist" aria-label="Tilaus">
        {filters.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'is-on' : ''} onClick={() => setFilter(f.id)}>
            {f.label} <b>{f.n}</b>
          </button>
        ))}
      </div>
      {rows.length === 0 ? <Empty>Ei valmentajia.</Empty> : (
        <div className="v-card v-flush">
          <ul className="h-list">
            {rows.map((c) => (
              <li key={c.id} className="h-row">
                <div className="h-row-main">
                  <span className="h-name">{c.name}</span>
                  {planTag(c.plan)}
                  {c.cancelAtPeriodEnd && <span className="h-tag h-tag-warn">Peruttu, päättyy jakson lopussa</span>}
                  {c.own && <span className="h-tag">Oma testitili</span>}
                  {c.archived && <span className="h-tag">Arkistoitu</span>}
                </div>
                <div className="h-row-meta">
                  <a href={`mailto:${c.email}`}>{c.email}</a>
                  <span>Liittyi {fmtWhen(c.joinedAt)}</span>
                  <span>{c.seen ? `Nähty ${fmtWhen(new Date(c.seen).toISOString())}` : 'Ei kirjautunut'}</span>
                  {c.plan === 'trial' && c.trialEndsAt && <span>Kokeilu päättyy {fmtWhen(c.trialEndsAt)}</span>}
                  {c.keyShown && <span>Avain: {c.keyShown}</span>}
                </div>
                <div className="h-row-meta">
                  <span>{c.players} pelaajaa</span>
                  <span>{c.groups} ryhmää</span>
                  <span>{c.trainings} treeniä</span>
                  {c.lastTrainingAt && <span>Viimeisin treeni lisätty {fmtWhen(c.lastTrainingAt)}</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function KoutsiUsage({ k }) {
  return (
    <div className="v-stack">
      <section className="h-funnel" aria-label="Käytön luvut">
        <Stat label="Käyttökertoja" value={k.sessions} />
        <Stat label="Aktiivisia valmentajia" value={k.activeCoaches.length} />
        <Stat label="Aktiivisia pelaajia" value={k.activePlayers.length} />
        <Stat label="Virheitä" value={k.errorsN} quiet />
      </section>
      <section className="v-card">
        <header className="v-card-head"><h2>Käyttökerrat päivittäin</h2></header>
        {k.sessions === 0 ? <Empty /> : <DailyChart days={usageSeries(k.usageDays, k.range)} labels={SESSION_LABELS} title="Käyttökerrat päivittäin" noun="käyttökertaa" />}
      </section>
      <div className="v-grid">
        <section className="v-card">
          <header className="v-card-head"><h2>Laitteet</h2></header>
          {k.devices.length === 0 ? <Empty /> : <CountBars rows={k.devices.map((d) => ({ key: d.device, label: DEVICE_LABELS[d.device] || d.device, n: d.n }))} />}
        </section>
        <section className="v-card">
          <header className="v-card-head"><h2>Katsotuimmat sivut</h2></header>
          {k.topPages.length === 0 ? <Empty /> : (
            <ul className="v-mini">
              {k.topPages.slice(0, 8).map((p) => (
                <li key={`${p.role}${p.path}`} className="v-mini-row">
                  <span>{p.path}</span>
                  <span className="h-small h-muted">{p.role === 'valmentaja' ? 'valmentaja' : 'pelaaja'}, {p.views} katselua{p.seconds ? `, ${p.seconds} s` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="v-card">
        <header className="v-card-head"><h2>Virheet <span className="h-count">{k.errors.length}</span></h2></header>
        {k.errors.length === 0 ? <Empty>Ei virheitä tällä aikavälillä.</Empty> : (
          <ul className="v-mini">
            {k.errors.slice(0, 10).map((e, i) => (
              <li key={`${e.at}${i}`}>
                <span>{e.message || 'Tuntematon virhe'}</span>
                <span className="h-small h-muted">{fmtWhen(e.at)}, {e.role}, {e.path}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="h-small h-muted">Anonyymi käyttö, jota Koutsi kerää sovelluksesta. Tietoa säilytetään 180 päivää, joten Kaikki tarkoittaa tässä enintään niitä. Yksi käyttökerta = yksi avaus sovelluksessa.</p>
    </div>
  );
}

export function KoutsiPlans({ k }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="v-stack">
      <section className="h-funnel" aria-label="Tilaukset">
        <Stat label="Tilaus" value={k.planCounts.active} />
        <Stat label="Kokeilussa" value={k.planCounts.trial} />
        <Stat label="Maksuttomia" value={k.planCounts.free} quiet />
        <Stat label="Vaatii huomiota" value={k.planCounts.past_due + k.planCounts.ended} note="maksu epäonnistui tai kokeilu päättynyt" quiet />
      </section>
      <section className="v-card v-flush">
        <header className="v-card-head v-pad"><h2>Valmentaja-avaimet <span className="h-count">{k.keys.length}</span></h2></header>
        {k.keys.length === 0 ? <Empty>Ei avaimia.</Empty> : (
          <ul className="h-list">
            {k.keys.map((key, i) => (
              <li key={`${key.shown}${i}`} className="h-row">
                <div className="h-row-main">
                  <span className="h-name">{key.shown}</span>
                  <span className={`h-tag${key.status.works ? ' h-tag-ok' : ''}`}>{key.status.label}</span>
                </div>
                <div className="h-row-meta">
                  <span>{keyGives(key.months)}</span>
                  <span>Käytetty {key.useCount} / {key.maxUses}</span>
                  <span>Tehty {fmtWhen(key.createdAt)}</span>
                  {key.expiresAt && <span>Vanhenee {fmtWhen(key.expiresAt)}</span>}
                  {key.revokedAt && <span>Poistettu {fmtWhen(key.revokedAt)}</span>}
                  {key.note && <span>{key.note}</span>}
                </div>
                {key.uses.length > 0 && (
                  <div className="h-row-mails">
                    <button type="button" className="v-link" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                      {open === i ? 'Piilota käyttäjät' : `Näytä kuka käytti (${key.uses.length})`}
                    </button>
                    {open === i && key.uses.map((u) => <span key={u.coachId} className="h-mail is-sent">{u.name}, {fmtWhen(u.usedAt)}</span>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="h-small h-muted">Avaimet tulevat suoraan tietokannasta. Uusia avaimia tehdään ja vanhoja poistetaan edelleen Koutsin Ylläpidossa, Avaimet.</p>
    </div>
  );
}

export function KoutsiBilling({ k }) {
  const b = k.billing;
  return (
    <div className="v-stack">
      <section className="h-funnel" aria-label="Laskutuksen luvut">
        <Stat label="Laskuttavia valmentajia" value={b.coaches.length} />
        <Stat label="Lähetetty, avoinna" value={b.sent} note={euros(b.openCents)} />
        <Stat label="Maksettu" value={b.paid} note={euros(b.paidCents)} />
        <Stat label="Erääntynyt" value={b.overdue} note={b.voided ? `${b.voided} mitätöity` : ''} quiet />
      </section>
      {b.coaches.length === 0 ? <Empty>Kukaan ei ole vielä ottanut Laskutusta käyttöön.</Empty> : (
        <div className="v-card v-flush">
          <div className="h-table-wrap">
            <table className="h-table">
              <thead><tr><th className="h-left">Valmentaja</th><th>Laskuja lähetetty</th></tr></thead>
              <tbody>
                {b.coaches.map((c) => (
                  <tr key={c.id}><td className="h-left"><strong>{c.name}</strong><span className="h-small h-muted">{c.email}</span></td><td className="h-num">{c.invoices}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="h-small h-muted">Luvut ovat laskujen lähetys- tai tekopäivän mukaan valitulta aikaväliltä. Luonnoksia ei lasketa, eikä maksajien tietoja näytetä.</p>
    </div>
  );
}
