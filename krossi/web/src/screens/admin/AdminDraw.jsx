// AdminDraw — Ylläpito's arvonta card (krossi.app/arvonta rules, drawn 7.1.2027).
// Shows who is in and with how many lots, lets the admin try the draw (nothing saved), saves the
// real draw once from the cutoff on, and draws a new winner for one who didn't answer in 14 days.
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useAsync, useBusy } from '../../app/hooks.js';
import { Button, Card, Chip, ErrorState, Skeleton, useConfirm, useToast } from '../../ui/index.js';
import { fmtNum } from './adminData.js';

const SHOWN = 8;

export function prizeLabel(w) {
  return w.prize === 'kymppikortti' ? 'Kymppikortti' : `Pallotuubi ${w.place}`;
}

/** The "Voitit!" mail's state for a saved winner (krossi-waitlist-welcome sends it right after the draw). */
export function mailText(w) {
  if (!w.mailStatus || w.replacedAt) return '';
  if (w.mailStatus === 'sent') return 'Voittoviesti lähetetty';
  if (w.mailStatus === 'failed') return 'Voittoviesti ei mennyt perille, laita viesti itse';
  if (w.mailStatus === 'skipped') return '';
  return 'Voittoviesti lähtee hetken päästä';
}

export const lotsText = (n) => (n === 1 ? '1 arpa' : `${fmtNum(n)} arpaa`);

/** Winners still standing (a replaced one is out), kymppikortti first. */
export function activeWinners(results) {
  return (results || []).filter((r) => !r.replacedAt);
}

export function AdminDraw() {
  const toast = useToast();
  const confirm = useConfirm();
  const draw = useAsync(() => api.admin.drawOverview(), []);
  const [busy, runBusy] = useBusy();
  const [trial, setTrial] = useState(null);
  const [showAll, setShowAll] = useState(false);

  if (draw.loading) return <Skeleton h={220} r={24} />;
  if (draw.error && !draw.data) return <ErrorState compact error={draw.error} onRetry={() => draw.reload()} />;

  const d = draw.data || {};
  const people = d.participants || [];
  const totalLots = people.reduce((sum, p) => sum + (p.lots || 0), 0);
  const results = d.results || [];
  const drawn = results.length > 0;

  const tryIt = () => runBusy(async () => {
    try {
      setTrial(await api.admin.drawRun(false));
    } catch (err) {
      toast(err);
    }
  });

  const drawForReal = () => runBusy(async () => {
    const ok = await confirm({
      title: 'Arvotaanko voittajat?',
      message: `${d.mainPrize ? 'Kymppikortti ja 10 pallotuubia' : '10 pallotuubia'}, ${fmtNum(people.length)} pelaajaa ja ${lotsText(totalLots)}. Arvonta tehdään vain kerran, eikä tulosta voi perua.`,
      confirmLabel: 'Arvo voittajat',
    });
    if (!ok) return;
    try {
      const out = await api.admin.drawRun(true);
      draw.setData((prev) => ({ ...(prev || {}), results: out.winners || [] }));
      setTrial(null);
      toast('Voittajat arvottu', { icon: 'trophy' });
    } catch (err) {
      toast(err);
      draw.reload({ silent: true });
    }
  });

  const replace = (w) => runBusy(async () => {
    const ok = await confirm({
      title: 'Arvotaanko uusi voittaja?',
      message: `${w.name || w.email} ei saa palkintoa (${prizeLabel(w)}). Tilalle arvotaan uusi voittaja niistä, jotka eivät ole vielä voittaneet.`,
      confirmLabel: 'Arvo uusi',
    });
    if (!ok) return;
    try {
      const next = await api.admin.drawReplace(w.id);
      draw.setData((prev) => ({ ...(prev || {}), results: next }));
      toast('Uusi voittaja arvottu', { icon: 'trophy' });
    } catch (err) {
      toast(err);
    }
  });

  const copyEmails = async () => {
    const list = activeWinners(results).map((w) => w.email).join(', ');
    try {
      await navigator.clipboard.writeText(list);
      toast('Sähköpostit kopioitu', { icon: 'copy' });
    } catch {
      toast('Kopiointi ei onnistunut.', { tone: 'error' });
    }
  };

  const listed = showAll ? people : people.slice(0, SHOWN);

  return (
    <Card padding="lg" className="admin-draw">
      <div className="eyebrow">Arvonta 7.1.</div>
      <div className="admin-draw-total">
        <strong className="t-num">{fmtNum(people.length)}</strong> pelaajaa, <strong className="t-num">{lotsText(totalLots)}</strong>
      </div>
      <div className="admin-draw-chips">
        <Chip size="sm" tone={d.mainPrize ? 'lime' : 'neutral'} icon="ticket">
          Helsinki {fmtNum(d.helsinki ?? 0)}/100: {d.mainPrize ? 'kymppikortti arvotaan' : 'kymppikorttia ei arvota'}
        </Chip>
        <Chip size="sm" tone="neutral" icon="ball-can">10 pallotuubia</Chip>
      </div>

      {drawn ? (
        <div className="admin-draw-block">
          <div className="admin-draw-head">
            <h3>Voittajat</h3>
            <Button size="sm" variant="soft" icon="copy" onClick={copyEmails}>Kopioi sähköpostit</Button>
          </div>
          <WinnerList winners={results} onReplace={replace} busy={busy} />
          <p className="admin-draw-note">Jos voittaja ei vastaa 14 päivässä, arvo hänen tilalleen uusi.</p>
        </div>
      ) : (
        <div className="admin-draw-block">
          <div className="admin-draw-actions">
            <Button variant="outline" icon="repeat" onClick={tryIt} loading={busy && !trial} disabled={busy || people.length === 0}>
              Kokeile arvontaa
            </Button>
            <Button variant="dark" icon="trophy" onClick={drawForReal} disabled={busy || !d.open || people.length === 0}>
              Arvo voittajat
            </Button>
          </div>
          {!d.open && <p className="admin-draw-note">Arvo voittajat toimii 7.1.2027 alkaen. Arvat lasketaan 6.1. klo 23.59 asti.</p>}
          {trial && (
            <div className="admin-draw-trial">
              <h3>Kokeilu, ei tallennettu</h3>
              <WinnerList winners={trial.winners || []} />
            </div>
          )}
        </div>
      )}

      <div className="admin-draw-block">
        <h3>Mukana</h3>
        {people.length === 0 ? (
          <p className="admin-draw-note">Kukaan ei ole vielä tehnyt profiilia arvontaa varten.</p>
        ) : (
          <>
            <ol className="admin-draw-people">
              {listed.map((p) => (
                <li key={p.email}>
                  <span className="admin-draw-who">{p.name || p.email}</span>
                  <span className="admin-draw-lots t-num">{lotsText(p.lots)}</span>
                </li>
              ))}
            </ol>
            {people.length > SHOWN && (
              <Button variant="ghost" size="sm" block iconRight={showAll ? 'chevron-up' : 'chevron-down'} onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Näytä vähemmän' : `Näytä kaikki (${fmtNum(people.length)})`}
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

function WinnerList({ winners, onReplace, busy }) {
  if (winners.length === 0) return <p className="admin-draw-note">Arvonnassa ei ole ketään.</p>;
  return (
    <ol className="admin-draw-winners">
      {winners.map((w, i) => (
        <li key={w.id ?? i} className={w.replacedAt ? 'is-replaced' : undefined}>
          <div className="admin-draw-prize">{prizeLabel(w)}</div>
          <div className="admin-draw-winner">
            <span className="admin-draw-who">{w.name || 'Nimetön'}</span>
            <span className="admin-draw-email">{w.email}</span>
            <span className="admin-draw-meta">
              {lotsText(w.lots)} / {fmtNum(w.totalLots)}
              {w.replacedAt ? ', ei vastannut, arvottu uusi tilalle' : ''}
            </span>
            {mailText(w) && <span className={`admin-draw-mail${w.mailStatus === 'failed' ? ' is-failed' : ''}`}>{mailText(w)}</span>}
          </div>
          {onReplace && !w.replacedAt && (
            <Button size="sm" variant="ghost" onClick={() => onReplace(w)} disabled={busy}>Arvo uusi tilalle</Button>
          )}
        </li>
      ))}
    </ol>
  );
}
