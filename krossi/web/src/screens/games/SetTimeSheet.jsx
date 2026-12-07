// SetTimeSheet — the creator of an "Aika sovitaan" game sets the agreed time on GameScreen.
//   <SetTimeSheet open game onClose onSaved />
// Day chips (today + 13) and a clock; saving calls api.games.setTime (the game then ends 3 h after
// that time, like any timed game) and tells the game chat, so the others know too.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/index.js';
import { useBusy } from '../../app/hooks.js';
import { Button, ChipSelect, Icon, Input, Sheet, useToast } from '../../ui/index.js';
import { capitalize, formatTime, WEEKDAYS_SHORT } from '../../lib/format.js';
import { whenText } from './gameUtils.js';

const DAYS_AHEAD = 14;

function dayChips(today) {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const wd = WEEKDAYS_SHORT[d.getDay()];
    const dm = `${d.getDate()}.${d.getMonth() + 1}.`;
    return { value: String(i), label: i === 0 ? 'Tänään' : i === 1 ? 'Huomenna' : capitalize(wd), hint: i < 2 ? `${wd} ${dm}` : dm };
  });
}

function isoOf(today, day, clock) {
  const d = new Date(today);
  d.setDate(d.getDate() + Number(day));
  const [h, m] = String(clock || '18:00').split(':').map(Number);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.toISOString();
}

export function SetTimeSheet({ open, game, onClose, onSaved }) {
  const toast = useToast();
  const [busy, run] = useBusy();
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, [open]);
  const days = useMemo(() => dayChips(today), [today]);
  const [day, setDay] = useState('1');
  const [clock, setClock] = useState('18:00');
  useEffect(() => { if (open) { setDay(new Date().getHours() >= 19 ? '1' : '0'); setClock('18:00'); } }, [open]);

  const iso = isoOf(today, day, clock);
  const past = Date.parse(iso) < Date.now() + 5 * 60_000;

  const save = () => run(async () => {
    if (past) return;
    try {
      await api.games.setTime(game.id, iso);
    } catch (err) {
      toast(err);
      return;
    }
    if (game.conversationId) {
      // The others learn the time where they agreed on it. A failed message doesn't undo the time.
      // A date, not "huomenna": the message stays in the chat.
      const d = new Date(iso);
      const date = `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}. klo ${formatTime(iso)}`;
      try { await api.messages.send(game.conversationId, `Aika lyöty lukkoon: ${date}`); } catch { /* the time is saved anyway */ }
    }
    toast(`Aika lisätty: ${whenText(iso)}`, { icon: 'calendar' });
    onSaved?.();
    onClose?.();
  });

  const footer = (
    <Button variant="lime" size="lg" block icon="check" loading={busy} disabled={past} onClick={save}>Tallenna aika</Button>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Milloin pelataan?" subtitle="Peli näkyy muille tällä ajalla." footer={footer} size="sm">
      <div className="games-settime">
        <ChipSelect options={days} value={day} onChange={(v) => v && setDay(v)} layout="scroll" size="md" className="games-create-days" ariaLabel="Päivä" />
        <div className="games-create-exact">
          <Icon name="clock" size={18} />
          <Input type="time" step={900} value={clock} onChange={(e) => setClock(e.target.value)} aria-label="Kellonaika" />
        </div>
        {past && <p className="games-create-error" role="alert">Tämä aika on jo mennyt — valitse myöhempi.</p>}
      </div>
    </Sheet>
  );
}
