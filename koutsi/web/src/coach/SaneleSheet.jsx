// SaneleSheet — "Sanele palaute" (the simpler Koutsi, demo only: app/preview.js). The coach talks for a
// minute after a session ("Matilla kämmen myöhässä, kotiläksyksi 50 varjolyöntiä. Liisalla hyvä syöttö.
// Kaikille: split step"), one tap turns it into a draft per player (api.ai.feedbackDrafts: Claude through
// koutsi-ai, else the plain-rule example of domain/aiLocal.js), and one tap sends them all as Huomio or
// Kotiläksy. Nothing is sent before the coach taps Lähetä, and every draft can be changed or left out.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useData } from '../app/data.jsx';
import { Avatar, Button, Icon, Sheet, Spinner, Textarea, useToast } from '../ui/index.js';
import { RecipientPicker, recipientSummary } from '../shared/recipients.jsx';
import { useDictation } from '../shared/dictation.js';
import { sendLogFor } from '../domain/sends.js';
import { koutsiThemeForDate, koutsiTodayStr } from '../domain/core.js';
import { coachSessionsOn, presentPlayerIds, sessionStatus } from '../domain/week.js';
import { useCoach } from './CoachRoot.jsx';
import { track } from './usage.js';

const cx = (...c) => c.filter(Boolean).join(' ');
const HEALTH_NOTE = 'Älä sanele vammoja, sairauksia tai muita terveystietoja.';
const EXAMPLE = 'Esim. "Matilla kämmen jää myöhäiseksi, kotiläksyksi 30 varjolyöntiä. Liisan syöttö nousi hienosti. Kaikille: split step ennen jokaista lyöntiä."';

/** The sessions to pick from: today's, the one on now or just over first. */
function todaysSessions(state, now) {
  return coachSessionsOn(state, koutsiTodayStr()).map((it) => ({ ...it, status: sessionStatus(it.training, it.group, now) }));
}

export function SaneleSheet({ open, onClose, trainingId = null, initialIds = [], initialText = '' }) {
  const { state, run } = useData();
  const { coachId } = useCoach();
  const toast = useToast();
  const now = new Date();
  const sessions = useMemo(() => todaysSessions(state, now), [state, open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState(null); // trainingId
  const [custom, setCustom] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState('talk'); // talk | thinking | review
  const [drafts, setDrafts] = useState([]); // { key, studentId | null, kind, text, on }
  const [example, setExample] = useState(false);
  const [busy, setBusy] = useState(false);
  const dictation = useDictation({ onText: (t) => setText((v) => (v.trim() ? `${v.trim()} ${t}` : t)) });

  useEffect(() => {
    if (!open) { dictation.stop(); return; }
    const start = trainingId || (initialIds.length ? null : (sessions.find((x) => x.status === 'now') || sessions.filter((x) => x.status === 'past').pop() || null)?.training.id) || null;
    setPicked(start);
    setCustom(initialIds);
    setPickerOpen(!start && initialIds.length === 0 && sessions.length === 0);
    setText(initialText || '');
    setPhase('talk');
    setDrafts([]);
    setExample(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const session = sessions.find((x) => x.training.id === picked) || (picked ? { training: state.trainings.find((t) => t.id === picked), group: null } : null);
  const sessionGroup = session?.training?.groupId ? state.groups.find((g) => g.id === session.training.groupId) : null;
  const ids = useMemo(() => {
    const fromSession = session?.training ? presentPlayerIds(state, session.training) : [];
    return [...new Set([...fromSession, ...custom])];
  }, [session, custom, state]);
  const players = ids.map((id) => state.students.find((s) => s.id === id)).filter(Boolean);
  const theme = sessionGroup ? koutsiThemeForDate(sessionGroup, session.training.date)?.title || '' : '';

  const analyse = async () => {
    if (!text.trim() || !players.length) return;
    dictation.stop();
    track('sanele.jaa');
    setPhase('thinking');
    try {
      const res = await api.ai.feedbackDrafts({ transcript: text.trim(), players: players.map((p) => ({ id: p.id, name: p.name })), groupName: sessionGroup?.name || '', theme });
      const known = new Set(ids);
      const list = (res.drafts || []).filter((d) => d.text && (d.studentId == null || known.has(d.studentId)))
        .map((d, i) => ({ key: `d${i}`, studentId: d.studentId ?? null, kind: d.kind === 'laksy' ? 'laksy' : 'huomio', text: d.text, on: true }));
      setDrafts(list);
      setExample(Boolean(res.example));
      setPhase('review');
      track(res.example ? 'sanele.esimerkki' : 'sanele.tekoaly');
      if (!list.length) toast('Tekstistä ei löytynyt palautetta. Kokeile mainita pelaajan nimi.', { tone: 'info' });
    } catch (err) {
      setPhase('talk');
      toast(err);
    }
  };

  const patch = (key, p) => setDrafts((v) => v.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const chosen = drafts.filter((d) => d.on && d.text.trim());
  const sendCount = chosen.reduce((n, d) => n + (d.studentId ? 1 : ids.length), 0);
  const send = async () => {
    if (!chosen.length || busy) return;
    setBusy(true);
    const res = await run(async () => {
      for (const d of chosen) {
        const to = d.studentId ? [d.studentId] : ids;
        const log = sendLogFor(state, coachId, to);
        if (d.kind === 'laksy') await api.homework.addMany(to, d.text.trim(), log);
        else await api.notes.addMany(coachId, to, d.text.trim(), log);
      }
    }, sendCount === 1 ? 'Palaute lähetetty.' : `${sendCount} palautetta lähetetty.`);
    setBusy(false);
    if (res.ok) { track('sanele.lahetetty'); onClose(); }
  };

  const nameOf = (d) => (d.studentId ? state.students.find((s) => s.id === d.studentId)?.name || '' : `Kaikki (${ids.length})`);
  const personOf = (d) => (d.studentId ? state.students.find((s) => s.id === d.studentId) : null);

  const footer = phase === 'review' ? (
    <div className="sheet-actions">
      <Button variant="soft" size="lg" onClick={() => setPhase('talk')} disabled={busy}>Takaisin</Button>
      <Button variant="dark" size="lg" icon="send" loading={busy} missing={chosen.length ? null : 'Valitse ainakin yksi palaute.'} onClick={send}>
        {sendCount ? `Lähetä ${sendCount}` : 'Lähetä'}
      </Button>
    </div>
  ) : phase === 'talk' ? (
    <div className="sheet-actions">
      <Button variant="soft" size="lg" onClick={onClose}>Peruuta</Button>
      <Button variant="dark" size="lg" icon="sparkles" missing={!players.length ? 'Valitse ensin treeni tai pelaajat.' : !text.trim() ? 'Sanele tai kirjoita ensin.' : null} onClick={analyse}>Jaa pelaajille</Button>
    </div>
  ) : null;

  return (
    <Sheet open={open} onClose={() => !busy && onClose()} title="Sanele palaute" size="md" dismissible={!busy} confirmClose={phase === 'review' || Boolean(text.trim())} footer={footer}>
      {phase === 'thinking' ? (
        <div className="ai-thinking" role="status"><Spinner size={18} />Jaan palautteen pelaajille…</div>
      ) : phase === 'review' ? (
        <div className="stack-4">
          {example && (
            <p className="ai-example"><Icon name="info" size={16} /><span><strong>Esimerkki ilman tekoälyä.</strong> Demossa tekoäly ei ole vielä päällä, joten jako tehtiin pelkillä nimillä ja avainsanoilla. Tarkista luonnokset.</span></p>
          )}
          <p className="mk-note">Tarkista ja muokkaa. Mitään ei lähetetä ennen kuin painat Lähetä.</p>
          <ul className="mk-list" aria-label="Luonnokset">
            {drafts.map((d) => (
              <li key={d.key} className={cx('sn-draft', !d.on && 'is-off')}>
                <input type="checkbox" className="sn-check" checked={d.on} onChange={(e) => patch(d.key, { on: e.target.checked })} aria-label={`Lähetä: ${nameOf(d)}`} />
                <div className="sn-draft-body">
                  <div className="sn-draft-head">
                    {personOf(d) ? <Avatar person={personOf(d)} size={24} /> : <Icon name="users" size={18} />}
                    <span className="sn-draft-name">{nameOf(d)}</span>
                    <button type="button" className={cx('sn-kind', d.kind === 'laksy' && 'is-laksy')} onClick={() => patch(d.key, { kind: d.kind === 'laksy' ? 'huomio' : 'laksy' })}
                      aria-label={`Vaihda: nyt ${d.kind === 'laksy' ? 'kotiläksy' : 'huomio'}`}>{d.kind === 'laksy' ? 'Kotiläksy' : 'Huomio'}</button>
                  </div>
                  <Textarea rows={2} value={d.text} onChange={(e) => patch(d.key, { text: e.target.value })} aria-label={`Palaute: ${nameOf(d)}`} maxLength={4000} />
                </div>
              </li>
            ))}
          </ul>
          <p className="k-warn-text">{HEALTH_NOTE}</p>
        </div>
      ) : (
        <div className="stack-4">
          <section className="vs-to" aria-label="Kenelle">
            <div className="vs-label">Kenelle</div>
            <div className="vs-chips" role="group" aria-label="Valitse treeni">
              {sessions.map((x) => {
                const on = picked === x.training.id;
                return (
                  <button key={x.training.id} type="button" aria-pressed={on} className={cx('vs-chip', on && 'is-on', x.status === 'now' && 'is-now')}
                    onClick={() => setPicked(on ? null : x.training.id)}>
                    <span className="vs-chip-check" aria-hidden="true">{on && <Icon name="check" size={12} strokeWidth={3} />}</span>
                    <span className="vs-chip-when">{x.status === 'now' && <span className="k-ctx-live" aria-hidden="true" />}Tänään {x.training.time}</span>
                    <span className="vs-chip-name">{x.group?.name || x.student?.name || x.training.type}</span>
                  </button>
                );
              })}
              <button type="button" aria-pressed={pickerOpen} className={cx('vs-chip', 'is-more', pickerOpen && 'is-on')} onClick={() => setPickerOpen((v) => !v)}>
                <span className="vs-chip-when"><Icon name="user" size={13} /> Yksittäin</span>
                <span className="vs-chip-name">Pelaajat…</span>
              </button>
            </div>
            {pickerOpen && <div className="vs-picker"><RecipientPicker students={state.students} groups={state.groups} value={custom} onChange={setCustom} open={pickerOpen} boxed /></div>}
            {players.length > 0 && (
              <div className="vs-summary">
                <span className="vs-summary-text"><strong>{players.length === 1 ? '1 pelaaja' : `${players.length} pelaajaa`}</strong>: {recipientSummary(state.students, ids)}</span>
              </div>
            )}
          </section>

          {dictation.supported ? (
            <div className="sn-mic">
              <button type="button" className={cx('sn-mic-btn', dictation.listening && 'is-on')} onClick={() => { track(dictation.listening ? 'sanele.lopeta' : 'sanele.aloita'); dictation.listening ? dictation.stop() : dictation.start(); }}
                aria-label={dictation.listening ? 'Lopeta sanelu' : 'Aloita sanelu'}>
                <Icon name={dictation.listening ? 'stop' : 'mic'} size={34} />
              </button>
              <span className="sn-mic-label">{dictation.listening ? 'Kuuntelen… napauta, kun olet valmis' : 'Napauta ja puhu'}</span>
              <span className="sn-mic-hint">{EXAMPLE}</span>
              {dictation.error && <span className="k-warn-text">{dictation.error}</span>}
            </div>
          ) : (
            <p className="mk-note">Tämä selain ei osaa sanella. Kirjoita alle tai käytä puhelimen näppäimistön mikrofonia. {EXAMPLE}</p>
          )}
          <div className="stack-2">
            <label className="vs-label" htmlFor="sanele-text">Teksti</label>
            <Textarea id="sanele-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Sanelu tulee tähän. Voit myös kirjoittaa." maxLength={6000} />
            {dictation.interim && <p className="mk-note sn-interim">{dictation.interim}</p>}
          </div>
          <p className="k-warn-text">{HEALTH_NOTE}</p>
        </div>
      )}
    </Sheet>
  );
}
