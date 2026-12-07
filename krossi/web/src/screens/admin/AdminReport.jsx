// AdminReport — Ylläpito's Viikkoraportti card: the Monday mail's numbers live (joiners by source,
// profiles, Helsinki X/100) and the place to type each Meta ad's spend from Ads Manager, so the
// report can say what one joiner cost. Spend saves when the field loses focus.
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useAsync } from '../../app/hooks.js';
import { Card, ErrorState, Input, Segmented, Skeleton, useToast } from '../../ui/index.js';
import { day, euro, isAd, parseEuro, perJoin, sourceLabel, weekStart } from './adminReport.js';

const WEEKS = [
  { value: 0, label: 'Tämä viikko' },
  { value: 1, label: 'Viime viikko' },
];

export function AdminReport() {
  const [back, setBack] = useState(1);
  const week = weekStart(back);
  const report = useAsync(() => api.admin.weeklyReport(week), [week]);

  return (
    <Card padding="lg" className="admin-report">
      <div className="eyebrow">Viikkoraportti</div>
      <Segmented size="sm" options={WEEKS} value={back} onChange={setBack} ariaLabel="Viikko" />
      {report.loading && !report.data ? <Skeleton h={180} r={18} /> : report.error && !report.data
        ? <ErrorState compact error={report.error} onRetry={() => report.reload()} />
        : <ReportBody r={report.data} onSaved={() => report.reload({ silent: true })} />}
      <p className="admin-draw-note">Raportti tulee sähköpostiisi maanantaisin klo 9 edelliseltä viikolta.</p>
    </Card>
  );
}

function ReportBody({ r, onSaved }) {
  const adPer = perJoin(r.spend, r.adJoined);
  const shown = (r.sources || []).filter((s) => s.joined > 0 || isAd(s.source));
  return (
    <>
      <div className="admin-report-range">{day(r.weekStart)}–{day(r.weekEnd)}</div>
      <div className="admin-report-tiles">
        <div><span>Uusia liittyjiä</span><strong className="t-num">{r.joined}</strong></div>
        <div><span>Teki profiilin</span><strong className="t-num">{r.profiles}</strong></div>
        <div><span>Helsinki</span><strong className="t-num">{r.helsinki ?? 0}/100</strong></div>
      </div>
      {r.spend > 0 && (
        <p className="admin-report-summary">
          Mainoksiin {euro(r.spend)}{adPer == null ? ', ei liittyjiä mainoksista.' : `, yksi liittyjä maksoi ${euro(adPer)}.`}
        </p>
      )}
      <ul className="admin-report-rows">
        {shown.map((s) => (
          <li key={`${r.weekStart}-${s.source}`}>
            <div className="admin-report-src">
              <span className="admin-draw-who">{sourceLabel(s.source)}</span>
              <span className="admin-draw-meta">
                {s.joined} liittyi, {s.profiles} profiilia
                {isAd(s.source) && perJoin(s.eur, s.joined) != null ? `, ${euro(perJoin(s.eur, s.joined))}/liittyjä` : ''}
              </span>
            </div>
            {isAd(s.source) && <SpendInput week={r.weekStart} ad={s.source} eur={s.eur} onSaved={onSaved} />}
          </li>
        ))}
      </ul>
    </>
  );
}

function SpendInput({ week, ad, eur, onSaved }) {
  const toast = useToast();
  const initial = eur == null ? '' : String(eur).replace('.', ',');
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const value = parseEuro(text);
    if (Number.isNaN(value)) {
      toast('Kirjoita summa euroina, esimerkiksi 12,50.', { tone: 'error' });
      return;
    }
    if ((value ?? 0) === (eur ?? 0)) return;
    setSaving(true);
    try {
      await api.admin.setAdSpend(week, ad, value);
      onSaved();
    } catch (err) {
      toast(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <label className="admin-report-eur">
      <Input
        size="sm"
        inputMode="decimal"
        placeholder="€"
        aria-label={`${sourceLabel(ad)}, kulut euroina`}
        value={text}
        disabled={saving}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
      <span>€</span>
    </label>
  );
}
