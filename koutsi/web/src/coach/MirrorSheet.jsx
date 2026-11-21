// MirrorSheet — "Viikon peili" (the simpler Koutsi, demo only: app/preview.js): the coach's own look at the
// week through the players' eyes. On the coach's tap only, the week's Miten meni? feelings and comments,
// attendance and themes go to the AI (api.ai.weekMirror; domain/mirror.js builds the input without player
// names) and come back as three observations and one thing to try next week. Only the coach sees it.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useData } from '../app/data.jsx';
import { Button, Icon, Sheet, Spinner, useToast } from '../ui/index.js';
import { hasMirror, mirrorWeek, weekMirrorInput } from '../domain/mirror.js';
import { track } from './usage.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function MirrorSheet({ open, onClose, onWeekNote }) {
  const { state } = useData();
  const toast = useToast();
  const week = useMemo(() => mirrorWeek(state), [state, open]); // eslint-disable-line react-hooks/exhaustive-deps
  const input = useMemo(() => weekMirrorInput(state, week), [state, week]);
  const [phase, setPhase] = useState('start'); // start | thinking | done
  const [answer, setAnswer] = useState(null);
  useEffect(() => { if (open) { setPhase('start'); setAnswer(null); } }, [open]);
  const feelings = input.groups.reduce((n, g) => n + g.moodCount, 0);
  const comments = input.groups.reduce((n, g) => n + g.comments.length, 0);

  const make = async () => {
    track('peili.tee');
    setPhase('thinking');
    try {
      const res = await api.ai.weekMirror(input);
      setAnswer(res);
      setPhase('done');
      track(res.example ? 'peili.esimerkki' : 'peili.tekoaly');
    } catch (err) {
      setPhase('start');
      toast(err);
    }
  };

  const footer = phase === 'thinking' ? null : (
    <div className="sheet-actions">
      {onWeekNote && <Button variant="soft" size="lg" icon="edit" onClick={() => { track('peili.muistio'); onWeekNote(week); }}>Oma muistio</Button>}
      {phase === 'start'
        ? <Button variant="dark" size="lg" icon="sparkles" missing={hasMirror(input) ? null : 'Viikolla ei ollut vielä treenejä.'} onClick={make}>Tee viikon peili</Button>
        : <Button variant="dark" size="lg" onClick={onClose}>Valmis</Button>}
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Viikon peili" subtitle={`Viikko ${week.week}`} size="md" footer={footer}>
      {phase === 'thinking' ? (
        <div className="ai-thinking" role="status"><Spinner size={18} />Luen viikon vastaukset…</div>
      ) : phase === 'done' && answer ? (
        <div className="stack-4">
          {answer.example && (
            <p className="ai-example"><Icon name="info" size={16} /><span><strong>Esimerkki ilman tekoälyä.</strong> Demossa tekoäly ei ole vielä päällä, joten havainnot on laskettu suoraan luvuista.</span></p>
          )}
          <div className="mr-obs">
            {(answer.observations || []).map((o, i) => (
              <div key={i} className="mr-item">
                <p className="mr-item-title">{o.title}</p>
                <p className="mr-item-text">{o.text}</p>
              </div>
            ))}
          </div>
          {answer.tryNext && (
            <div className="mr-try">
              <div className="eyebrow">Kokeile ensi viikolla</div>
              <p className="mr-item-title">{answer.tryNext.title}</p>
              <p className="mr-item-text">{answer.tryNext.text}</p>
            </div>
          )}
          <p className="mr-private"><Icon name="lock" size={14} />Vain sinulle. Pelaajien vastaukset luetaan ilman nimiä.</p>
        </div>
      ) : (
        <div className="stack-4">
          <p className="mk-note">Tekoäly lukee viikon {plural(input.groups.length, 'ryhmän', 'ryhmän')} läsnäolot, teemat ja pelaajien Miten meni? -vastaukset ({plural(feelings, 'fiilis', 'fiilistä')}, {plural(comments, 'kommentti', 'kommenttia')}) ja kertoo, mitä niistä näkyy, sekä yhden asian kokeiltavaksi.</p>
          <ul className="mk-list">
            {input.groups.slice(0, 8).map((g) => (
              <li key={g.name} className="mk-row">
                <span className="mk-main">
                  <span className="mk-title">{g.name}</span>
                  <span className="mk-sub">{[g.attendance != null ? `läsnä ${Math.round(g.attendance * 100)} %` : '', g.moodAverage != null ? `fiilis ${String(g.moodAverage).replace('.', ',')}` : 'ei fiiliksiä', g.theme ? `teema ${g.theme}` : ''].filter(Boolean).join(', ')}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mr-private"><Icon name="lock" size={14} />Vain sinulle. Pelaajien nimiä ei lähetetä.</p>
        </div>
      )}
    </Sheet>
  );
}
