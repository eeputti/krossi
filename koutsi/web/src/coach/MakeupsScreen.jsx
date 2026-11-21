// MakeupsScreen — /valmentaja/korvaustunnit (the simpler Koutsi, demo only: app/preview.js). One page for
// korvaustunnit: who is coming to make up, the credits not used yet, the rules (one tap each, saved at
// once) and each group's places. "Anna korvauskerta" gives credits by hand, e.g. when the coach cancels.
// Matter-of-fact like the booking screens: no badges, no playful bits.
import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useData } from '../app/data.jsx';
import { navigate } from '../app/router.js';
import { lite } from '../app/preview.js';
import { Avatar, Button, ChipSelect, EmptyState, IconButton, Page, PageHeader, Segmented, Sheet, Stepper, Switch, Textarea, useConfirm } from '../ui/index.js';
import { Block, Quiet } from '../shared/bits.jsx';
import { RecipientPicker } from '../shared/recipients.jsx';
import { koutsiFmtShortDate, koutsiSortGroupsBySchedule, koutsiTodayStr } from '../domain/core.js';
import {
  NOTICE_CHOICES, PER_SEASON_CHOICES, VALID_CHOICES, creditState, hoursLabel, normalizeSettings, placesOf, weeksLabel,
} from '../domain/makeups.js';
import { useCoach } from './CoachRoot.jsx';
import { track } from './usage.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function sessionLine(state, trainingId) {
  const t = state.trainings.find((x) => x.id === trainingId);
  if (!t) return '';
  const g = state.groups.find((x) => x.id === t.groupId);
  return `${koutsiFmtShortDate(t.date)} klo ${t.time}, ${g?.name || t.type}`;
}

function GrantSheet({ open, onClose }) {
  const { state, run } = useData();
  const { coachId } = useCoach();
  const [ids, setIds] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setIds([]); setNote(''); } }
  const save = async () => {
    if (!ids.length || busy) return;
    setBusy(true);
    const res = await run(() => api.makeups.grant(coachId, ids, { note: note.trim() }), ids.length === 1 ? 'Korvauskerta annettu.' : `Korvauskerta annettu ${ids.length} pelaajalle.`);
    setBusy(false);
    if (res.ok) { track('korvaus.anna'); onClose(); }
  };
  return (
    <Sheet open={open} onClose={() => !busy && onClose()} title="Anna korvauskerta" subtitle="Esimerkiksi kun peruit treenin" size="md" dismissible={!busy}
      footer={<div className="sheet-actions"><Button variant="soft" size="lg" onClick={onClose} disabled={busy}>Peruuta</Button>
        <Button variant="dark" size="lg" loading={busy} missing={ids.length ? null : 'Valitse ensin pelaajat.'} onClick={save}>{ids.length ? `Anna ${plural(ids.length, 'pelaajalle', 'pelaajalle')}` : 'Anna'}</Button></div>}>
      <div className="stack-4">
        <RecipientPicker students={state.students.filter((s) => !s.rosterOnly)} groups={state.groups} value={ids} onChange={setIds} open={open} boxed />
        <div className="stack-2">
          <label className="vs-label" htmlFor="mk-note">Syy (valinnainen)</label>
          <Textarea id="mk-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Esim. Treeni peruttu, halli suljettu" maxLength={200} />
        </div>
      </div>
    </Sheet>
  );
}

export function MakeupsScreen() {
  const { state, run } = useData();
  const { coachId } = useCoach();
  const confirm = useConfirm();
  const [grantOpen, setGrantOpen] = useState(false);
  const today = koutsiTodayStr();
  const mk = state.makeups;
  const settings = normalizeSettings(mk?.settings);
  const credits = useMemo(() => (mk?.credits || []).map((c) => ({ ...c, state: creditState(c, today), student: state.students.find((s) => s.id === c.studentId) })).filter((c) => c.student), [mk, state.students, today]);
  const coming = credits.filter((c) => c.state === 'varattu').sort((a, b) => String(a.usedDate).localeCompare(String(b.usedDate)));
  const usable = credits.filter((c) => c.state === 'voimassa').sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
  const used = credits.filter((c) => c.state === 'kaytetty').sort((a, b) => String(b.usedDate).localeCompare(String(a.usedDate))).slice(0, 6);
  const groups = koutsiSortGroupsBySchedule(state.groups);

  if (!lite() || !mk?.ready) {
    return (
      <Page>
        <EmptyState art="calendar" title="Korvaustunnit tulevat pian" text="Tämä on vielä kokeiluvaiheessa."
          action={<Button variant="dark" onClick={() => navigate('/valmentaja/koti', { replace: true })}>Takaisin kotiin</Button>} />
      </Page>
    );
  }

  const save = (patch, event) => {
    track(`korvaus.${event}`);
    run(() => api.makeups.saveSettings(coachId, { ...settings, ...patch }), 'Säännöt tallennettu.');
  };
  const setPlaces = (group, n) => { track('korvaus.paikat'); run(() => api.makeups.setPlaces(group.id, n)); };
  const remove = async (c) => {
    const ok = await confirm({ title: 'Poistetaanko korvauskerta?', message: `${c.student.name} ei voi enää käyttää tätä kertaa.`, confirmLabel: 'Poista', danger: true });
    if (ok) { track('korvaus.poista'); run(() => api.makeups.remove(c.id), 'Korvauskerta poistettu.'); }
  };
  const fromLine = (c) => (c.reason === 'annettu' ? `Annoit itse${c.note ? `: ${c.note}` : ''}` : `Poissa ${sessionLine(state, c.sourceTrainingId)}`);

  return (
    <Page>
      <PageHeader title="Korvaustunnit" subtitle="Ajoissa ilmoitettu poissaolo antaa pelaajalle korvauskerran. Hän varaa vapaan paikan itse."
        actions={<Button variant="lime" size="sm" icon="plus" onClick={() => setGrantOpen(true)}>Anna korvauskerta</Button>} />
      <div className="stack-6 mk-page">
        <Block eyebrow="Tulossa" title={coming.length ? plural(coming.length, 'korvaaja', 'korvaajaa') : 'Ei korvaajia tulossa'}>
          {coming.length ? (
            <ul className="mk-list">
              {coming.map((c) => (
                <li key={c.id} className="mk-row">
                  <Avatar person={c.student} size={36} />
                  <span className="mk-main">
                    <span className="mk-title">{c.student.name}</span>
                    <span className="mk-sub">Tulee {sessionLine(state, c.usedTrainingId)}</span>
                    <span className="mk-sub is-quiet">{fromLine(c)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : <Quiet>Kun pelaaja varaa korvaustunnin, näet sen täällä ja treenin läsnäololistalla.</Quiet>}
        </Block>

        <Block eyebrow="Käyttämättä" title={usable.length ? plural(usable.length, 'korvauskerta', 'korvauskertaa') : 'Ei käyttämättömiä'}>
          {usable.length ? (
            <ul className="mk-list">
              {usable.map((c) => (
                <li key={c.id} className="mk-row">
                  <Avatar person={c.student} size={36} />
                  <span className="mk-main">
                    <span className="mk-title">{c.student.name}</span>
                    <span className="mk-sub">Voimassa {koutsiFmtShortDate(c.expiresOn)} asti</span>
                    <span className="mk-sub is-quiet">{fromLine(c)}</span>
                  </span>
                  <IconButton icon="trash" label={`Poista ${c.student.name}n korvauskerta`} size="sm" onClick={() => remove(c)} />
                </li>
              ))}
            </ul>
          ) : <Quiet>Ei avoimia korvauskertoja.</Quiet>}
        </Block>

        <Block eyebrow="Säännöt" title="Miten korvaus toimii">
          <div className="mk-rules stack-4">
            <div className="mk-rule-row">
              <span className="mk-main"><span className="mk-title">Korvaustunnit käytössä</span><span className="mk-sub">Pois päältä poissaolo ei anna korvauskertaa.</span></span>
              <Switch checked={settings.on} onChange={(v) => save({ on: v }, v ? 'paalle' : 'pois')} label="Korvaustunnit käytössä" />
            </div>
            {settings.on && (
              <>
                <div className="stack-2">
                  <div className="vs-label">Ilmoitus viimeistään</div>
                  <ChipSelect size="sm" ariaLabel="Ilmoitus viimeistään" value={String(settings.noticeHours)}
                    options={NOTICE_CHOICES.map((h) => ({ value: String(h), label: `${hoursLabel(h)} ennen` }))}
                    onChange={(v) => v && save({ noticeHours: Number(v) }, 'ilmoitus')} />
                </div>
                <div className="stack-2">
                  <div className="vs-label">Korvauskerta on voimassa</div>
                  <ChipSelect size="sm" ariaLabel="Voimassa" value={String(settings.validWeeks)}
                    options={VALID_CHOICES.map((w) => ({ value: String(w), label: weeksLabel(w) }))}
                    onChange={(v) => v && save({ validWeeks: Number(v) }, 'voimassa')} />
                </div>
                <div className="stack-2">
                  <div className="vs-label">Mihin ryhmiin voi tulla</div>
                  <Segmented ariaLabel="Mihin ryhmiin" value={settings.scope} onChange={(v) => save({ scope: v }, `ryhmat-${v}`)}
                    options={[{ value: 'level', label: 'Saman tason' }, { value: 'all', label: 'Kaikkiin' }]} />
                </div>
                <div className="stack-2">
                  <div className="vs-label">Montako kaudessa</div>
                  <ChipSelect size="sm" ariaLabel="Montako kaudessa" value={String(settings.perSeason ?? 'ei')}
                    options={PER_SEASON_CHOICES.map((n) => ({ value: String(n ?? 'ei'), label: n == null ? 'Ei rajaa' : `${n} kertaa` }))}
                    onChange={(v) => v && save({ perSeason: v === 'ei' ? null : Number(v) }, 'raja')} />
                </div>
              </>
            )}
          </div>
        </Block>

        <Block eyebrow="Ryhmien paikat" title="Montako mahtuu">
          <p className="mk-help">Vapaita paikkoja on, kun ryhmään mahtuu enemmän kuin siinä on pelaajia, tai kun joku on ilmoittanut poissaolon.</p>
          <ul className="mk-list">
            {groups.map((g) => {
              const members = (g.memberIds || []).length;
              const places = placesOf(g);
              return (
                <li key={g.id} className="mk-row">
                  <span className="mk-main">
                    <span className="mk-title">{g.name}</span>
                    <span className="mk-sub">{g.day} {g.time}{g.level ? `, ${g.level}` : ''}, {plural(members, 'pelaaja', 'pelaajaa')}{places > members ? `, ${places - members} vapaana` : ''}</span>
                  </span>
                  <Stepper value={places} min={Math.max(1, members)} max={40} onChange={(n) => setPlaces(g, n)} label={`${g.name}: paikkoja`} size="sm" />
                </li>
              );
            })}
          </ul>
        </Block>

        {used.length > 0 && (
          <Block eyebrow="Aiemmat" title="Käytetyt korvauskerrat">
            <ul className="mk-list">
              {used.map((c) => (
                <li key={c.id} className="mk-row">
                  <Avatar person={c.student} size={32} />
                  <span className="mk-main">
                    <span className="mk-title">{c.student.name}</span>
                    <span className="mk-sub">Korvasi {sessionLine(state, c.usedTrainingId)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        )}
      </div>
      <GrantSheet open={grantOpen} onClose={() => setGrantOpen(false)} />
    </Page>
  );
}
