// MakeupSheet (player) — korvaustunnit (the simpler Koutsi, demo only: app/preview.js). The Koti card says
// how many korvauskertaa the player has and until when; the sheet lists the sessions with a free place
// (listed by the backend: a player can't read other groups) and books one with a tap. A booked make-up is
// one of the player's own sessions in Koti and Viikko; "En pääse" on it cancels it until the notice limit.
import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { useData } from '../app/data.jsx';
import { lite } from '../app/preview.js';
import { Button, Icon, Sheet } from '../ui/index.js';
import { koutsiFmtShortDate, koutsiTodayStr } from '../domain/core.js';
import { canCancel, normalizeSettings, playerCredits, rulesLine } from '../domain/makeups.js';

const cx = (...c) => c.filter(Boolean).join(' ');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** What the player has: usable credits, booked make-ups to come. */
export function useMakeups() {
  const { state, ownerId } = useData();
  const mk = state.makeups;
  const on = lite() && mk?.ready && normalizeSettings(mk.settings).on;
  const today = koutsiTodayStr();
  const credits = on ? playerCredits({ makeups: mk }, ownerId, today) : [];
  const usable = credits.filter((c) => c.state === 'voimassa');
  const booked = (state.trainings || []).filter((t) => t.makeup && t.date >= today).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  return { on, settings: normalizeSettings(mk?.settings), usable, booked, options: on ? mk.options || [] : [] };
}

/** Koti: "1 korvauskerta, voimassa ke 26.11. asti" or the booked make-up, with one button. */
export function MakeupCard({ onOpen }) {
  const { on, usable, booked } = useMakeups();
  if (!on || (!usable.length && !booked.length)) return null;
  const first = usable[0];
  return (
    <div className="mk-card">
      <div className="mk-card-head">
        <span className="mk-card-icon"><Icon name="repeat" size={18} /></span>
        <span className="mk-main">
          <span className="mk-card-title">{usable.length ? plural(usable.length, 'korvauskerta', 'korvauskertaa') : 'Korvaustunti varattu'}</span>
          <span className="mk-card-sub">
            {usable.length ? `Käytä ${koutsiFmtShortDate(first.expiresOn)} mennessä` : `${koutsiFmtShortDate(booked[0].date)} klo ${booked[0].time}, ${booked[0].makeup.groupName}`}
          </span>
        </span>
      </div>
      <Button variant={usable.length ? 'dark' : 'outline'} size="md" block icon={usable.length ? 'calendar' : undefined} onClick={onOpen}>
        {usable.length ? 'Valitse korvaava treeni' : 'Näytä korvaustunnit'}
      </Button>
    </div>
  );
}

export function MakeupSheet({ open, onClose }) {
  const { run } = useData();
  const { settings, usable, booked, options } = useMakeups();
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setPicked(null); }, [open]);
  const book = async () => {
    if (!picked || busy) return;
    setBusy(true);
    const o = options.find((x) => x.trainingId === picked);
    const res = await run(() => api.makeups.book(picked), `Korvaustunti varattu: ${koutsiFmtShortDate(o.date)} klo ${o.time}. Valmentaja näkee sen.`, { waitForRefresh: true });
    setBusy(false);
    if (res.ok) onClose();
  };
  const cancel = async (t) => {
    setBusy(true);
    await run(() => api.makeups.cancel(t.makeup.creditId), 'Korvaustunti peruttu. Korvauskerta on taas käytettävissä.');
    setBusy(false);
  };
  return (
    <Sheet open={open} onClose={() => !busy && onClose()} title="Korvaustunnit" size="md" dismissible={!busy}
      subtitle={usable.length ? `${plural(usable.length, 'korvauskerta', 'korvauskertaa')}, käytä ${koutsiFmtShortDate(usable[0].expiresOn)} mennessä` : 'Ei käyttämättömiä korvauskertoja'}
      footer={usable.length ? <Button variant="dark" size="lg" block loading={busy} missing={picked ? null : 'Valitse ensin treeni.'} onClick={book}>Varaa paikka</Button> : null}>
      <div className="stack-4">
        {booked.length > 0 && (
          <section className="stack-2" aria-label="Varatut">
            <div className="vs-label">Varattu</div>
            {booked.map((t) => (
              <div key={t.id} className="mk-option is-static">
                <span className="mk-main">
                  <span className="mk-option-when">{koutsiFmtShortDate(t.date)} klo {t.time}</span>
                  <span className="mk-sub">{t.makeup.groupName}{t.makeup.level ? `, ${t.makeup.level}` : ''}</span>
                </span>
                {canCancel(settings, t)
                  ? <Button variant="ghost" size="sm" disabled={busy} onClick={() => cancel(t)}>Peru</Button>
                  : <span className="mk-sub is-quiet">Ei voi enää perua</span>}
              </div>
            ))}
          </section>
        )}
        {usable.length > 0 && (
          <section className="stack-2" aria-label="Vapaat paikat">
            <div className="vs-label">Vapaat paikat</div>
            {options.length === 0 ? (
              <p className="mk-note">Juuri nyt sopivissa ryhmissä ei ole tilaa. Katso myöhemmin uudelleen: paikkoja vapautuu, kun joku ilmoittaa poissaolon.</p>
            ) : options.map((o) => (
              <button key={o.trainingId} type="button" className={cx('mk-option', picked === o.trainingId && 'is-on')} aria-pressed={picked === o.trainingId} onClick={() => setPicked(o.trainingId)}>
                <span className="mk-check" aria-hidden="true">{picked === o.trainingId && <Icon name="check" size={12} strokeWidth={3} />}</span>
                <span className="mk-main">
                  <span className="mk-option-when">{koutsiFmtShortDate(o.date)} klo {o.time}</span>
                  <span className="mk-sub">{o.groupName}{o.level ? `, ${o.level}` : ''}</span>
                </span>
                <span className="mk-option-free">{o.free === 1 ? '1 paikka' : `${o.free} paikkaa`}</span>
              </button>
            ))}
          </section>
        )}
        <p className="mk-rules-line">{rulesLine(settings)}</p>
      </div>
    </Sheet>
  );
}
