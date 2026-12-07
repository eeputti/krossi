// CreateGameSheet — overlay route /pelaa/uusi-peli.
//   ?tapahtuma=1  event mode (only when canCreateEvents)
//   ?kutsu=<id>   invite that player right after publishing
//   ?varaus=<id>  fill in a court I booked (BookSheet's "Etsi pelikaveri tähän vuoroon")
//   ?ehdotus=1&pvm=YYYY-MM-DD&klo=HH:MM&paikka=<name>&ptyyppi=<locationType>&tyyppi=<matchType>   Koti's "Sinulle sopiva
//                 peli" (with ?kutsu=): the proposed game filled in; publishing hides the player
//                 from the suggestions for a week
// Required basics are always visible (what / when / where); extras live in a "Lisätiedot"
// Disclosure. Success state stays in the same sheet: share link, invite, open the game.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api/index.js';
import { useAsync, useBusy } from '../../app/hooks.js';
import { usePaywall } from '../../app/paywall.jsx';
import { appUrl, goBack, navigate } from '../../app/router.js';
import { useSession } from '../../app/session.jsx';
import {
  Avatar, Button, ChipSelect, Disclosure, Field, Icon, Illustration, Input, Sheet, Stepper, Textarea, Toggle,
  confetti, useShare, useToast,
} from '../../ui/index.js';
import {
  COURT_SURFACES, INDOOR_VENUES, LAUNCH_CITY, MATCH_TYPES, QUICK_TIME_WINDOWS, SKILL_LEVELS, labelOf,
} from '../../lib/constants.js';
import { capitalize, firstName, formatEuro, WEEKDAYS_SHORT } from '../../lib/format.js';
import { cityCenter } from '../../lib/geo.js';
import { cityPlaces, findPlace, formSurface, placeLine, searchPlaces } from '../../lib/places.js';
import { InviteToGameSheet } from './InviteToGameSheet.jsx';
import { PinPicker } from './MapView.jsx';
import { matchLabel, notifyGamesChanged, shareText, whenText } from './gameUtils.js';
import { hidePlayer } from '../../features/gameSuggestions.js';

const cx = (...c) => c.filter(Boolean).join(' ');
const DAYS_AHEAD = 14;

const TYPE_OPTIONS = [
  { value: 'kaksinpeli', label: 'Kaksinpeli', hint: '1 vs 1', icon: 'user' },
  { value: 'nelinpeli', label: 'Nelinpeli', hint: '2 vs 2', icon: 'users' },
  { value: 'pallottelu', label: 'Pallottelu', hint: 'Rennosti', icon: 'ball' },
];
const PLACE_OPTIONS = [
  { value: 'sisätennis', label: 'Sisällä', icon: 'home' },
  { value: 'ulkotennis', label: 'Ulkona', icon: 'sun' },
  { value: 'missä vain', label: 'Missä vain', icon: 'compass' },
];
const OTHER_VENUE = '__muu';
/** Up to this many halls show as chips; a longer list gets the search. */
const CHIP_PLACES = 5;

/** Up to 5 places for what was typed (empty → the list's first), each with its one-line facts. */
function PlaceSuggestions({ places, query, onPick }) {
  const found = searchPlaces(places, query, 5);
  if (!found.length) {
    return <p className="games-place-none">Ei löytynyt listalta. Kirjoita paikan nimi, niin se näkyy pelissä sellaisenaan.</p>;
  }
  return (
    <ul className="games-place-list" aria-label="Paikkaehdotukset">
      {found.map((p) => (
        <li key={p.name}>
          <button type="button" className="games-place-row" onClick={() => onPick(p)}>
            <Icon name={p.free ? 'sun' : 'pin'} size={18} />
            <span className="games-place-text">
              <strong className="truncate">{p.name}</strong>
              <span className="truncate">{placeLine(p)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

function dayOptions(today) {
  const opts = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = addDays(today, i);
    const wd = WEEKDAYS_SHORT[d.getDay()];
    const dm = `${d.getDate()}.${d.getMonth() + 1}.`;
    return { value: String(i), label: i === 0 ? 'Tänään' : i === 1 ? 'Huomenna' : capitalize(wd), hint: i < 2 ? `${wd} ${dm}` : dm };
  });
  opts.push({ value: 'open', label: 'Aika sovitaan', hint: 'Sovitaan chatissa' });
  return opts;
}

/** Quick windows still ahead on the chosen day (today drops the ones that have started). */
function windowsFor(day) {
  if (day !== '0') return QUICK_TIME_WINDOWS;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  return QUICK_TIME_WINDOWS.filter((w) => w.hour * 60 > mins + 20);
}
function defaultTime(day) {
  const list = windowsFor(day);
  return list.find((w) => w.value === 'ilta')?.value || list[0]?.value || 'exact';
}

function scheduledIso(form, today) {
  if (form.day === 'open') return null;
  const d = addDays(today, Number(form.day));
  if (form.time === 'exact') {
    const [h, m] = String(form.exactTime || '18:00').split(':').map(Number);
    d.setHours(h || 0, m || 0, 0, 0);
  } else {
    const w = QUICK_TIME_WINDOWS.find((x) => x.value === form.time) || QUICK_TIME_WINDOWS[3];
    d.setHours(w.hour, 0, 0, 0);
  }
  return d.toISOString();
}

const squash = (s) => String(s || '').toLocaleLowerCase('fi').replace(/[^a-zåäö]/g, '');
const clock = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Fills the form from one of my court bookings: its day, exact time, place and court price. */
function useBookedCourt(bookingId, today, setForm, setBooked) {
  useEffect(() => {
    if (!bookingId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const { upcoming } = await api.booking.listMine();
        const booking = upcoming.find((b) => b.id === bookingId);
        if (!booking || cancelled) return;
        const venue = await api.booking.getVenue(booking.venueId);
        const location = venue?.locations.find((l) => l.courts.some((c) => c.id === booking.courtId));
        const day = Math.round((new Date(booking.startsAt).setHours(0, 0, 0, 0) - today.getTime()) / 86_400_000);
        if (cancelled || day < 0 || day >= DAYS_AHEAD) return;
        const indoor = location?.indoor !== false;
        const known = INDOOR_VENUES.find((v) => squash(v.name) === squash(booking.locationName));
        setForm((f) => ({
          ...f,
          day: String(day),
          time: 'exact',
          exactTime: clock(booking.startsAt),
          locationType: indoor ? 'sisätennis' : 'ulkotennis',
          venue: indoor ? (known ? known.name : OTHER_VENUE) : f.venue,
          place: known ? known.name : booking.locationName,
          courtPrice: booking.priceCents ? String(booking.priceCents / 100).replace('.', ',') : f.courtPrice,
          description: f.description || `Kenttä on jo varattu: ${booking.courtName}, ${booking.locationName} klo ${clock(booking.startsAt).replace(':', '.')}–${clock(booking.endsAt).replace(':', '.')}.`,
        }));
        setBooked(booking);
      } catch (err) {
        console.warn('[krossi] booked court could not be filled in', err);
      }
    })();
    return () => { cancelled = true; };
  }, [bookingId, today, setForm, setBooked]);
}

/** The form fields a game suggestion fills in (?ehdotus=1), or {} when the query has none. */
function suggestionFields(query, today, city) {
  if (query.ehdotus !== '1') return {};
  const fields = {};
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(query.pvm || '');
  if (m) {
    const day = Math.round((new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() - today.getTime()) / 86_400_000);
    if (day >= 0 && day < DAYS_AHEAD) fields.day = String(day);
  }
  if (fields.day && /^\d{2}:\d{2}$/.test(query.klo || '')) { fields.time = 'exact'; fields.exactTime = query.klo; }
  if (TYPE_OPTIONS.some((t) => t.value === query.tyyppi)) fields.matchType = query.tyyppi;
  const name = String(query.paikka || '').trim().slice(0, 80);
  if (name) {
    // Both venue (hall chips) and place (typed / searched) are filled: the form shows whichever
    // the city's place list uses.
    const known = findPlace(city, name);
    if (known) Object.assign(fields, { locationType: known.locationType, venue: known.locationType === 'sisätennis' ? known.name : '', place: known.name, courtSurface: formSurface(known.surface) });
    else if (query.ptyyppi !== 'ulkotennis') Object.assign(fields, { locationType: 'sisätennis', venue: OTHER_VENUE, place: name });
    else Object.assign(fields, { locationType: 'ulkotennis', place: name });
  }
  return fields;
}

function Question({ n, title, children, className }) {
  return (
    <section className={cx('games-q', className)}>
      <h3 className="games-q-title"><span className="games-q-num t-num">{n}</span>{title}</h3>
      {children}
    </section>
  );
}

export function CreateGameSheet({ query }) {
  const { user, profile, canCreateEvents, eventCities } = useSession();
  const { requirePaid } = usePaywall();
  const toast = useToast();
  const shareLink = useShare();
  const [busy, run] = useBusy();
  const eventMode = query.tapahtuma === '1' && canCreateEvents;
  const inviteId = query.kutsu && query.kutsu !== user?.id ? query.kutsu : null;
  const homeCity = profile?.city || profile?.areas?.[0] || LAUNCH_CITY;

  const today = useMemo(startOfToday, []);
  const days = useMemo(() => dayOptions(today), [today]);
  const [form, setForm] = useState(() => {
    const day = new Date().getHours() >= 19 ? '1' : '0';
    return {
      matchType: 'kaksinpeli', day, time: defaultTime(day), exactTime: '18:00',
      locationType: 'sisätennis', venue: '', place: '',
      courtSurface: '', minSkillLevel: '', courtPrice: '', creatorCoversFull: false, title: '', description: '', pin: null,
      city: '', maxPlayers: 8,
      ...suggestionFields(query, today, homeCity),
    };
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setDay = (day) => setForm((f) => ({
    ...f, day, time: f.time === 'exact' || windowsFor(day).some((w) => w.value === f.time) ? f.time : defaultTime(day),
  }));
  const [tried, setTried] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [created, setCreated] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [open, setOpen] = useState(true);
  const after = useRef(null);
  const close = (then) => { after.current = then || null; setOpen(false); };

  const invitee = useAsync(() => (inviteId ? api.players.get(inviteId) : Promise.resolve(null)), [inviteId]);
  const [bookedCourt, setBookedCourt] = useState(null);
  useBookedCourt(query.varaus, today, setForm, setBookedCourt);

  // ── derived ──
  const city = eventMode ? (form.city || eventCities[0] || homeCity) : homeCity;
  // A few halls → chips; a long list (Helsinki: halls of the whole capital area, ~65 outdoor
  // courts) → a search with suggestions under the place field.
  const places = cityPlaces(city, form.locationType);
  const venueChips = form.locationType === 'sisätennis' && places.length > 0 && places.length <= CHIP_PLACES;
  const placeSearch = places.length > CHIP_PLACES;
  const venue = venueChips ? places.find((v) => v.name === form.venue) : null;
  const typing = !venueChips || form.venue === OTHER_VENUE;
  const locationName = venue ? venue.name : typing ? form.place.trim() : '';
  const pickedPlace = placeSearch ? places.find((p) => p.name === form.place.trim()) || null : null;
  const knownPlace = venue || pickedPlace;
  const coords = form.pin || (knownPlace ? [knownPlace.lat, knownPlace.lng] : null);
  const pickPlace = (p) => setForm((f) => ({ ...f, place: p.name, pin: null, courtSurface: f.courtSurface || formSurface(p.surface) }));
  const iso = scheduledIso(form, today);
  const timeError = iso && Date.parse(iso) < Date.now() + 5 * 60_000 ? 'Tämä aika on jo mennyt — valitse myöhempi.' : null;
  const priceNum = form.courtPrice === '' ? null : Number(String(form.courtPrice).replace(',', '.'));
  const priceError = priceNum != null && (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > 999) ? 'Tarkista hinta.' : null;
  const titleError = eventMode && tried && !form.title.trim() ? 'Anna tapahtumalle nimi.' : null;
  const players = MATCH_TYPES.find((m) => m.value === form.matchType)?.players || 2;
  const perPlayer = priceNum && !form.creatorCoversFull ? Math.round((priceNum / players) * 2) / 2 : null;
  const windows = windowsFor(form.day);
  const timeOptions = [
    ...windows.map((w) => ({ value: w.value, label: w.label, hint: w.hint })),
    { value: 'exact', label: 'Tarkka aika', hint: 'Valitse itse', icon: 'clock' },
  ];

  const placeText = locationName || (form.locationType === 'missä vain' ? 'paikka sovitaan' : labelOf(PLACE_OPTIONS, form.locationType).toLowerCase());
  const summary = [eventMode && form.title.trim() ? form.title.trim() : matchLabel(form.matchType), whenText(iso), placeText].join(', ');
  const extras = [
    form.courtSurface && labelOf(COURT_SURFACES, form.courtSurface),
    form.minSkillLevel && `${labelOf(SKILL_LEVELS, form.minSkillLevel)}+`,
    !eventMode && priceNum ? formatEuro(priceNum) : null,
    !eventMode && form.creatorCoversFull && 'tarjoan vuoron',
    !eventMode && form.title.trim() && 'otsikko',
    form.description.trim() && 'kuvaus',
    form.pin && 'karttapiste',
  ].filter(Boolean);

  const publish = () => {
    setTried(true);
    if (timeError || priceError || (eventMode && !form.title.trim())) {
      toast('Tarkista merkityt kohdat.', { tone: 'error' });
      return;
    }
    const doPublish = () => run(async () => {
      const input = {
        kind: eventMode ? 'event' : 'open',
        matchType: form.matchType,
        locationType: form.locationType,
        locationName,
        city,
        lat: coords ? coords[0] : null,
        lng: coords ? coords[1] : null,
        scheduledAt: iso,
        title: form.title.trim() || null,
        description: form.description.trim() || null,
        courtSurface: form.courtSurface || null,
        minSkillLevel: form.minSkillLevel || null,
        courtPrice: priceNum || null,
        creatorCoversFull: !eventMode && form.creatorCoversFull,
        maxPlayers: eventMode ? form.maxPlayers : null,
      };
      try {
        const id = await api.games.create(input);
        notifyGamesChanged();
        if (inviteId) {
          try {
            const res = await api.games.invite(id, [inviteId]);
            const name = firstName(invitee.data?.name);
            if (res?.alreadyInvited?.length) toast(`${name} on jo kutsuttu`, { tone: 'info', icon: 'info' });
            else toast(`Kutsu lähti: ${name} 🎾`, { icon: 'send' });
            if (query.ehdotus === '1') hidePlayer(window.localStorage, inviteId, Date.now());
          } catch (err) {
            toast(err);
          }
        }
        setCreated({ id, summary, kind: input.kind, share: { title: input.title, matchType: input.matchType, scheduledAt: iso, locationName, city } });
        confetti();
      } catch (err) {
        toast(err);
      }
    });
    if (eventMode) doPublish();
    else requirePaid(doPublish, 'Julkaise peli ja löydä pelikaveri');
  };

  const shareCreated = () => shareLink({ title: 'Krossi', text: shareText(created.share), url: appUrl(`/pelaa/peli/${created.id}`) });

  const formBody = (
    <div className="games-create">
      {bookedCourt && (
        <div className="games-create-invitee rise">
          <span className="games-create-booked" aria-hidden="true"><Icon name="court" size={20} /></span>
          <span><strong>Kenttä on varattu</strong> — {bookedCourt.courtName}, {bookedCourt.locationName}. Julkaise peli, niin löydät pelikaverin vuoroosi.</span>
        </div>
      )}
      {inviteId && invitee.data && (
        <div className="games-create-invitee rise">
          <Avatar person={invitee.data} size={38} />
          <span><strong>{firstName(invitee.data.name)}</strong> saa kutsun heti, kun julkaiset pelin.</span>
        </div>
      )}

      {eventMode && (
        <Question n={<Icon name="flag" size={13} strokeWidth={2.6} />} title="Tapahtuma" className="games-q-event">
          <Field label="Tapahtuman nimi" error={titleError} htmlFor="games-event-title">
            <Input id="games-event-title" value={form.title} maxLength={60} placeholder="Esim. Lauantain nelinpeliturnaus" onChange={(e) => set('title', e.target.value)} />
          </Field>
          {eventCities.length > 1 && (
            <Field label="Kaupunki">
              <ChipSelect options={eventCities.map((c) => ({ value: c, label: c }))} value={city} onChange={(v) => setForm((f) => ({ ...f, city: v, venue: '', pin: null }))} size="sm" ariaLabel="Kaupunki" />
            </Field>
          )}
          <div className="games-create-row">
            <Field label="Osallistujia enintään">
              <Stepper value={form.maxPlayers} onChange={(v) => set('maxPlayers', v)} min={2} max={64} label="Osallistujia enintään" />
            </Field>
            <Field label="Osallistumismaksu" optional error={tried ? priceError : null} htmlFor="games-event-fee">
              <span className="games-euro">
                <Input id="games-event-fee" inputMode="decimal" value={form.courtPrice} placeholder="0" onChange={(e) => set('courtPrice', e.target.value)} />
                <span className="games-euro-unit">€ / hlö</span>
              </span>
            </Field>
          </div>
        </Question>
      )}

      <Question n={1} title="Mitä pelataan?">
        <ChipSelect options={TYPE_OPTIONS} value={form.matchType} onChange={(v) => set('matchType', v)} size="lg" layout="grid" columns={3} className="games-create-type" ariaLabel="Pelimuoto" />
      </Question>

      <Question n={2} title="Milloin?">
        <ChipSelect options={days} value={form.day} onChange={setDay} layout="scroll" size="md" className="games-create-days" ariaLabel="Päivä" />
        {form.day !== 'open' && (
          <div className="games-create-time">
            <ChipSelect options={timeOptions} value={form.time} onChange={(v) => set('time', v)} layout="scroll" size="md" className="games-create-days" ariaLabel="Kellonaika" />
            {form.time === 'exact' && (
              <div className="games-create-exact rise">
                <Icon name="clock" size={18} />
                <Input type="time" step={900} value={form.exactTime} onChange={(e) => set('exactTime', e.target.value)} aria-label="Tarkka kellonaika" />
              </div>
            )}
            {windows.length === 0 && form.time === 'exact' && <p className="games-create-note">Tälle päivälle ehtii enää tarkalla ajalla — tai valitse huomenna.</p>}
            {timeError && <p className="games-create-error" role="alert">{timeError}</p>}
          </div>
        )}
      </Question>

      <Question n={3} title="Missä?">
        <ChipSelect options={PLACE_OPTIONS} value={form.locationType} onChange={(v) => setForm((f) => ({ ...f, locationType: v, place: findPlace(city, f.place) ? '' : f.place }))} layout="grid" columns={3} className="games-create-where" ariaLabel="Sisällä vai ulkona" />
        {venueChips && (
          <ChipSelect
            options={[...places.map((v) => ({ value: v.name, label: v.name })), { value: OTHER_VENUE, label: 'Muu paikka', icon: 'edit' }]}
            value={form.venue}
            onChange={(v) => setForm((f) => ({ ...f, venue: v }))}
            allowEmpty
            className="games-create-venues"
            ariaLabel="Halli"
          />
        )}
        {typing && pickedPlace && (
          <div className="games-place-picked">
            <Icon name="pin" size={18} />
            <span className="games-place-text">
              <strong className="truncate">{pickedPlace.name}</strong>
              <span className="truncate">{placeLine(pickedPlace)}</span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => set('place', '')}>Vaihda</Button>
          </div>
        )}
        {typing && !pickedPlace && (
          <Input
            icon="pin"
            className="games-create-place"
            value={form.place}
            maxLength={80}
            onChange={(e) => set('place', e.target.value)}
            placeholder={placeSearch ? (form.locationType === 'ulkotennis' ? 'Hae kenttää tai kaupunginosaa' : 'Hae hallia tai kaupunginosaa') : form.locationType === 'ulkotennis' ? 'Esim. Kisapuiston kentät' : form.locationType === 'missä vain' ? 'Esim. keskustan kentät (valinnainen)' : 'Hallin tai kentän nimi'}
            aria-label="Paikka"
          />
        )}
        {placeSearch && !pickedPlace && (
          <PlaceSuggestions places={places} query={form.place} onPick={pickPlace} />
        )}
      </Question>

      <Disclosure title="Lisätiedot" summary={extras.length ? extras.map((x, i) => (i ? x.toLowerCase() : x)).join(', ') : 'Pinta, taso, hinta, kuvaus…'} className="games-create-more">
        <Field label="Kenttäpinta">
          <ChipSelect options={COURT_SURFACES.map((s) => ({ value: s.value, label: s.label }))} value={form.courtSurface} onChange={(v) => set('courtSurface', v)} allowEmpty size="sm" ariaLabel="Kenttäpinta" />
        </Field>
        <Field label="Vastustajan minimitaso" hint={form.minSkillLevel ? 'Näkyy pelikortissa — sopivan tasoiset löytävät pelin.' : 'Tyhjä = kaikki tasot tervetulleita.'}>
          <ChipSelect options={SKILL_LEVELS.map((s) => ({ value: s.value, label: s.label }))} value={form.minSkillLevel} onChange={(v) => set('minSkillLevel', v)} allowEmpty size="sm" ariaLabel="Minimitaso" />
        </Field>
        {!eventMode && (
          <>
            <Field
              label="Kenttävuoron hinta"
              optional
              htmlFor="games-price"
              error={tried ? priceError : null}
              hint={perPlayer ? `Noin ${formatEuro(perPlayer)} / pelaaja` : form.creatorCoversFull && priceNum ? 'Muut pelaavat ilmaiseksi 🙌' : 'Koko vuoron hinta — jaetaan pelaajien kesken.'}
            >
              <span className="games-euro">
                <Input id="games-price" inputMode="decimal" value={form.courtPrice} placeholder="Esim. 28" onChange={(e) => set('courtPrice', e.target.value)} />
                <span className="games-euro-unit">€</span>
              </span>
            </Field>
            <Toggle icon="gift" label="Tarjoan koko vuoron" hint="Muut pelaavat ilmaiseksi." checked={form.creatorCoversFull} onChange={(v) => set('creatorCoversFull', v)} />
            <Field label="Otsikko" optional htmlFor="games-title">
              <Input id="games-title" value={form.title} maxLength={60} placeholder="Esim. Rento iltamatsi" onChange={(e) => set('title', e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Kuvaus" optional htmlFor="games-desc">
          <Textarea id="games-desc" value={form.description} maxLength={500} rows={3} placeholder="Kerro tasosta, palloista tai mistä sovitaan…" onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field label="Karttapiste" optional hint={knownPlace && !form.pin ? `${knownPlace.name} näkyy kartalla automaattisesti.` : null}>
          {showMap ? (
            <>
              <PinPicker lat={coords?.[0] ?? null} lng={coords?.[1] ?? null} center={cityCenter(city)} onPick={(lat, lng) => set('pin', [lat, lng])} />
              {form.pin && <Button variant="ghost" size="sm" icon="close" className="games-create-unpin" onClick={() => set('pin', null)}>Poista oma karttapiste</Button>}
            </>
          ) : (
            <Button variant="outline" size="sm" icon="map" onClick={() => setShowMap(true)}>{coords ? 'Tarkenna kartalla' : 'Lisää karttaan'}</Button>
          )}
        </Field>
      </Disclosure>
    </div>
  );

  const successBody = created && (
    <div className="games-created">
      <Illustration name="celebrate" size={200} className="games-created-art" />
      <h2 className="games-created-title">{created.kind === 'event' ? 'Tapahtuma julkaistu!' : 'Peli julkaistu!'} 🎾</h2>
      <p className="games-created-text">Jaa linkki kavereille — peli täyttyy nopeimmin, kun pyydät suoraan.</p>
      <div className="games-created-summary"><Icon name="calendar" size={16} /><span>{created.summary}</span></div>
      <div className="games-created-actions">
        <Button variant="lime" size="lg" block icon="share" onClick={shareCreated}>Jaa linkki kavereille</Button>
        <Button variant="dark" size="lg" block icon="users" onClick={() => setInviteOpen(true)}>Kutsu pelikavereita</Button>
        <Button variant="ghost" size="lg" block iconRight="arrow-right" onClick={() => close(() => navigate(`/pelaa/peli/${created.id}`, { replace: true }))}>Avaa peli</Button>
      </div>
    </div>
  );

  return (
    <>
      <Sheet
        open={open}
        onClose={() => close()}
        onClosed={() => (after.current ? after.current() : goBack('/pelaa/pelit'))}
        size="lg"
        title={created ? undefined : eventMode ? 'Uusi tapahtuma' : 'Pelataanko?'}
        subtitle={created ? undefined : 'Perusasiat riittävät — loput voi lisätä halutessa.'}
        className="games-create-sheet"
        footer={created ? null : (
          <div className="games-create-footer">
            <p className="games-create-summary"><Icon name="ball" size={16} /><span className="truncate">{summary}</span></p>
            <Button variant="lime" size="lg" block icon="send" loading={busy} onClick={publish}>{eventMode ? 'Julkaise tapahtuma' : query.ehdotus === '1' && inviteId ? 'Lähetä kutsu' : 'Julkaise peli'}</Button>
          </div>
        )}
      >
        {created ? successBody : formBody}
      </Sheet>
      {created && (
        <InviteToGameSheet
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          gameId={created.id}
          city={city}
          excludeIds={[]}
          shareText={shareText(created.share)}
        />
      )}
    </>
  );
}
