// GameSuggestion — Koti's "Sinulle sopiva peli": one ready game with one well-fitting player.
//
// The pick and the game come from features/gameSuggestions.js. "Ehdota peliä" opens the create
// sheet filled in (CreateGameSheet ?ehdotus=1 + ?kutsu=<id>): the player checks or changes it and
// taps Lähetä kutsu, which creates the game and invites them — they answer on their own Koti
// ("… kutsui sinut peliin", Liity). "Ei nyt" hides the player for a week and shows the next one.
import { useMemo, useState } from 'react';
import { api } from '../../api/index.js';
import { openCreateGame } from '../../app/AppShell.jsx';
import { useAsync } from '../../app/hooks.js';
import { useSession } from '../../app/session.jsx';
import { hidePlayer, hiddenIds, suggestGames } from '../../features/gameSuggestions.js';
import { reasonLine } from '../../features/matching.js';
import { INDOOR_VENUES, labelOf, SKILL_LEVELS } from '../../lib/constants.js';
import { firstName, formatGameTime } from '../../lib/format.js';
import { Avatar, Button, Card, Icon, Section } from '../../ui/index.js';
import { matchLabel } from '../games/gameUtils.js';

const pad = (n) => String(n).padStart(2, '0');
const dateParam = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clockParam = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function storage() {
  try { return window.localStorage; } catch { return null; }
}

/**
 * @param {{ mine: { data?: { upcoming: Object[], past: Object[] } }, invites: { data?: Object[] } }} props
 *   Koti's own listMine and listInvites
 */
export function GameSuggestion({ mine, invites }) {
  const { profile } = useSession();
  const city = profile?.city || profile?.areas?.[0] || null;
  const players = useAsync(() => (city ? api.players.list({ city }) : Promise.resolve([])), [city]);
  const partners = useAsync(() => api.players.listPartners().catch(() => []), []);
  // Reloads with listMine, so a just-sent invite drops the player from the suggestion.
  const sent = useAsync(() => api.games.listSentInvites().catch(() => []), [mine.data]);
  const [hidden, setHidden] = useState(() => hiddenIds(storage(), Date.now()));

  const suggestion = useMemo(() => {
    if (!profile || !players.data || !mine.data || !sent.data) return null;
    const upcoming = mine.data.upcoming || [];
    const [first] = suggestGames(profile, players.data, {
      now: Date.now(),
      partners: partners.data || [],
      myGames: [...upcoming, ...(mine.data.past || [])],
      upcoming,
      cityVenues: INDOOR_VENUES.filter((v) => v.city === city),
      skip: hidden,
      invites: invites?.data || [],
      sentInvites: sent.data || [],
      max: 1,
    });
    return first || null;
  }, [profile, players.data, partners.data, mine.data, invites?.data, sent.data, hidden, city]);

  if (!suggestion) return null;
  const { player, reasons, at, type, place } = suggestion;

  const propose = () => {
    const q = new URLSearchParams({ kutsu: player.id, ehdotus: '1', pvm: dateParam(at), klo: clockParam(at), tyyppi: type });
    if (place) { q.set('paikka', place.name); q.set('ptyyppi', place.locationType); }
    openCreateGame(`?${q}`);
  };
  const notNow = () => {
    hidePlayer(storage(), player.id, Date.now());
    setHidden(hiddenIds(storage(), Date.now()));
  };

  const level = labelOf(SKILL_LEVELS, player.skillLevel);
  return (
    <Section title="Sinulle sopiva peli" className="home-suggest">
      <Card padding="none" className="home-invite home-suggest-card rise">
        <div className="home-invite-main home-suggest-main">
          <span className="home-invite-avatar">
            <Avatar person={player} size={46} />
            <span className="home-invite-badge" aria-hidden="true"><Icon name="sparkles" size={12} strokeWidth={2.4} /></span>
          </span>
          <span className="home-invite-text">
            <span className="home-invite-title"><strong>{firstName(player.name)}</strong>{level ? `, ${level.toLowerCase()}` : ''}</span>
            {reasons.length > 0 && <span className="home-invite-meta truncate">{reasonLine(reasons, { skip: ['level'] }) || reasonLine(reasons)}</span>}
            <span className="home-invite-place truncate">
              <Icon name="calendar" size={13} />
              {matchLabel(type)}, {formatGameTime(at.toISOString()).replace(/^\S+/, (w) => w.toLowerCase())}
            </span>
            {place && <span className="home-invite-place truncate"><Icon name="pin" size={13} />{place.name}</span>}
          </span>
        </div>
        <div className="home-invite-actions">
          <Button variant="soft" size="md" onClick={notNow}>Ei nyt</Button>
          <Button variant="lime" size="md" icon="send" onClick={propose}>Ehdota peliä</Button>
        </div>
      </Card>
    </Section>
  );
}
