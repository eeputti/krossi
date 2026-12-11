// krossi-landing.jsx — landing sections + root render + tweaks wiring

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#CFE414",
  "bgTone": "white",
  "heroLayout": "duo",
  "courtLines": true,
  "highlight": true,
  "headlineScale": 1
}/*EDITMODE-END*/;

const BG_TONES = { warm: '#F7F5EF', soft: '#EFEDE7', white: '#FFFFFF' };
const BALL = 'assets/krossi-ball.png';
const APP_STORE_URL = 'https://apps.apple.com/fi/app/krossi/id6771824274';

// ── small pieces ────────────────────────────────────────
function Wordmark({ light = false, dark = false, size = 23 }) {
  return (
    <span style={{ fontWeight: 800, fontSize: size, letterSpacing: -0.6, color: light ? '#fff' : dark ? '#121212' : 'var(--lime)' }}>Krossi</span>
  );
}

// Tiny inline icon set for the landing page (24×24, currentColor).
const LAND_ICONS = {
  bolt: { fill: 'M13.2 2.5 4.5 13.6h6.3l-1 7.9 8.7-11.1h-6.3l1-7.9z' },
  flame: { fill: 'M12 2.4c.9 3.3 5 5.4 5 10.4a5 5 0 0 1-10 0c0-2.5 1.2-4.1 2.4-5.1.1 2 1 3.1 2.1 3.3-.3-3.1.2-5.8.5-8.6z' },
  crown: { fill: 'M3.4 7.8 7.8 11.4 12 4.8l4.2 6.6 4.4-3.6-1.9 10.4H5.3z' },
  star: { fill: 'M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2 6.6 20.1l1-6.1-4.4-4.3 6.1-.9z' },
  check: { stroke: 'M5 12.6l4.4 4.4L19 7.4' },
  arrow: { stroke: 'M5 12h14M13 6l6 6-6 6' },
  plus: { stroke: 'M12 5v14M5 12h14' },
  trophy: { stroke: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 3.5M16 6h3a3 3 0 0 1-3 3.5M12 13v4M8.5 20h7' },
  ball: { stroke: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM5.6 6.3c3 2.6 3 8.8 0 11.4M18.4 6.3c-3 2.6-3 8.8 0 11.4' },
  calendar: { stroke: 'M4 6.5h16v13H4zM4 10.5h16M8.5 4v4M15.5 4v4' },
  users: { stroke: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.7 2.6 3 5.2' },
  lock: { stroke: 'M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3' },
  pin: { stroke: 'M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z' },
  chat: { stroke: 'M4 5.5h16v10.5H9.5L5 19.5V16H4z' },
  phone: { stroke: 'M6.6 3.5h3l1.5 4.2-2.1 1.4a11 11 0 0 0 5.9 5.9l1.4-2.1 4.2 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z' },
};
function LandIcon({ name, size = 16, className }) {
  const icon = LAND_ICONS[name];
  if (!icon) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill={icon.fill ? 'currentColor' : 'none'} stroke={icon.stroke ? 'currentColor' : 'none'}
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={icon.fill || icon.stroke} />
    </svg>
  );
}

function WhatsAppGlyph({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.3a8.7 8.7 0 0 0-7.5 13.1L3.3 20.7l4.4-1.2A8.7 8.7 0 1 0 12 3.3z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M9.1 8.4c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .4-.1.6l-.5.6c.6 1.2 1.6 2.1 2.8 2.7l.6-.6c.2-.2.4-.2.6-.1l1.5.7c.2.1.3.3.3.5v.5c0 .3-.1.5-.4.7-.6.4-1.5.6-2.4.3-2.3-.8-4.2-2.7-5-5-.2-.9 0-1.8.3-2.4z" fill="currentColor" />
    </svg>
  );
}

const INSTAGRAM_URL = 'https://www.instagram.com/krossi.app/';

function InstagramGlyph({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.1">
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.2" cy="6.8" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

function AppleGlyph({ size = 16, fill = 'currentColor' }) {
  return (
    <svg width={size * 0.84} height={size} viewBox="0 0 20 24" fill={fill} aria-hidden="true" focusable="false"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.7-3-2-3.7-2-1.6-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5.7-1 1-2 1-2-.1 0-2-.8-2-3.3zM13.9 3.5c.7-.9 1.2-2.1 1-3.3-1 0-2.3.7-3 1.5-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3.1-1.4z" /></svg>
  );
}

function trackDownload() {
  if (typeof fbq !== 'undefined') fbq('trackCustom', 'ClickDownload');
}

function StoreBadge() {
  return (
    <a href={APP_STORE_URL} className="store-badge" target="_blank" rel="noopener noreferrer" onClick={trackDownload}>
      <AppleGlyph size={24} fill="#fff" />
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, textAlign: 'left' }}>
        <span style={{ fontSize: 10.5, opacity: 0.8, fontWeight: 500 }}>Lataa täältä</span>
        <span style={{ fontSize: 16, fontWeight: 700 }}>App Store</span>
      </span>
    </a>
  );
}

function CourtLines({ light = false }) {
  const c = light ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.5)';
  return (
    <svg className="court-lines" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g stroke={c} strokeWidth="1.5" fill="none">
        <rect x="40" y="30" width="320" height="540" />
        <rect x="40" y="150" width="320" height="300" />
        <line x1="120" y1="150" x2="120" y2="450" />
        <line x1="280" y1="150" x2="280" y2="450" />
        <line x1="120" y1="300" x2="280" y2="300" />
        <line x1="200" y1="30" x2="200" y2="150" />
        <line x1="200" y1="450" x2="200" y2="570" />
      </g>
    </svg>
  );
}

function MiniAvatar({ initial, hue, size = 30 }) {
  return (
    <span className="mini-avatar" style={{
      width: size, height: size, fontSize: Math.round(size * 0.42),
      background: `hsl(${hue} 48% 46%)`,
    }}>{initial}</span>
  );
}

// ── feature mini-visuals ────────────────────────────────
function FeatureShot({ src, width, height, sticker, stickerIcon, stickerTone = 'lime' }) {
  return (
    <div className="fm fm-shot">
      <img src={src} alt="" width={width} height={height} loading="lazy" decoding="async" />
      {sticker && (
        <span className={`fm-sticker fm-sticker-${stickerTone}`}>
          {stickerIcon && <LandIcon name={stickerIcon} size={13} />}
          {sticker}
        </span>
      )}
    </div>
  );
}

const CREATE_ROWS = [
  { label: 'Missä', icon: 'pin', chips: ['Sisällä', 'Ulkona', 'Missä vain'], on: 0 },
  { label: 'Milloin', icon: 'calendar', chips: ['Tänään', 'Huomenna', 'La'], on: 1 },
  { label: 'Mitä', icon: 'ball', chips: ['Kaksinpeli', 'Nelinpeli', 'Pallottelu'], on: 0 },
];

function CreateGameMini() {
  return (
    <div className="fm fm-ui" aria-hidden="true">
      <div className="mini-card mini-create">
        <div className="mini-create-head">
          <span className="mini-create-title">Pelataanko?</span>
          <span className="mini-x">×</span>
        </div>
        {CREATE_ROWS.map((row, r) => (
          <div key={row.label} className="mini-create-row">
            <span className="mini-label mini-label-icon"><span className="mini-label-ic"><LandIcon name={row.icon} size={14} /></span>{row.label}</span>
            <div className="mini-chips">
              {row.chips.map((c, i) => (
                <span key={c} className={`mini-chip${i === row.on ? ' is-on' : ''}`} style={{ '--d': `${r * 0.35 + 0.3}s` }}>
                  {i === row.on && <LandIcon name="check" size={11} />}{c}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="mini-more"><LandIcon name="plus" size={13} /><span>Lisätiedot</span><em>Pinta, taso, hinta…</em></div>
      </div>
      <span className="fm-sticker fm-sticker-lime fm-sticker-tr">3 napautusta</span>
    </div>
  );
}

const MINI_BADGES = [
  { icon: 'ball', on: true },
  { icon: 'flame', on: true },
  { icon: 'trophy', on: true },
  { icon: 'users', on: true },
  { icon: 'star', on: false },
  { icon: 'crown', on: false },
];

function StreakMini() {
  return (
    <div className="fm fm-ui" aria-hidden="true">
      <div className="mini-card mini-streak">
        <CourtLines light />
        <div className="mini-streak-inner">
          <div className="mini-story">
            <span className="is-done" /><span className="is-done" /><span className="is-live" /><span />
          </div>
          <span className="mini-streak-eyebrow">Syyskuun kooste</span>
          <div className="mini-streak-main">
            <span className="mini-flame"><LandIcon name="flame" size={30} /></span>
            <span className="mini-streak-num">5<small> vk</small></span>
            <span className="mini-streak-label">viikkoputki</span>
          </div>
          <div className="mini-stats">
            <span><b>8</b>peliä</span>
            <span><b>5</b>voittoa</span>
            <span><b>6</b>pelikaveria</span>
          </div>
          <div className="mini-badges">
            {MINI_BADGES.map((b, i) => (
              <span key={i} className={`mini-badge${b.on ? ' is-on' : ''}`}>
                <LandIcon name={b.on ? b.icon : 'lock'} size={b.on ? 15 : 13} />
              </span>
            ))}
            <span className="mini-badge-count">14/26</span>
          </div>
        </div>
      </div>
      <span className="fm-sticker fm-sticker-lime fm-sticker-bl"><LandIcon name="star" size={12} />Uusi merkki!</span>
    </div>
  );
}

const MINI_TABLE = [
  { initial: 'R', hue: 150, name: 'Riikka', wl: '4–0', pts: 8, leader: true },
  { initial: 'A', hue: 160, name: 'Sinä', wl: '3–1', pts: 6, me: true },
  { initial: 'J', hue: 48, name: 'Joonas', wl: '2–2', pts: 4 },
  { initial: 'M', hue: 214, name: 'Mikko', wl: '1–3', pts: 2 },
];

function LeagueMini() {
  return (
    <div className="fm fm-ui" aria-hidden="true">
      <div className="mini-card mini-league">
        <div className="mini-league-head">
          <div>
            <span className="mini-league-title">{CITY_NAME}, keskitaso</span>
            <span className="mini-league-sub">Syyskausi 2026</span>
          </div>
          <span className="mini-league-group">Lohko A</span>
        </div>
        <div className="mini-table">
          <div className="mini-tr mini-th"><span>#</span><span>Pelaaja</span><span>V–H</span><span>Pist</span></div>
          {MINI_TABLE.map((r, i) => (
            <div key={r.name} className={`mini-tr${r.me ? ' is-me' : ''}`}>
              <span className="mini-rank">{r.leader ? <LandIcon name="crown" size={14} /> : i + 1}</span>
              <span className="mini-player"><MiniAvatar initial={r.initial} hue={r.hue} size={22} />{r.name}</span>
              <span>{r.wl}</span>
              <span className="mini-pts">{r.pts}</span>
            </div>
          ))}
        </div>
      </div>
      <span className="fm-sticker fm-sticker-dark fm-sticker-br"><LandIcon name="check" size={12} />Tulos vahvistettu</span>
    </div>
  );
}

// ── sections ────────────────────────────────────────────
const WAITLIST_GOAL = 100;

// ── Lahti (krossi.app/lahti, 2026-12-10) ─────────────────
// The same page with Lahti's texts: scripts/build-cloudflare.mjs writes lahti.html from index.html and
// sets window.KROSSI_CITY before this file runs. Lahti has its own e-mail list (krossi_city_waitlist):
// an address there gets none of the Helsinki mails, no lot in the arvonta and no profile before Lahti
// opens. No date yet, so the page never flips to "auki" by itself.
const IS_LAHTI = (() => { try { return window.KROSSI_CITY === 'lahti'; } catch { return false; } })();
const CITY_NAME = IS_LAHTI ? 'Lahti' : 'Helsinki';
const CITY_JOIN_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_join_city_waitlist';
const LAHTI_SHARE_URL = 'https://krossi.app/lahti';

// ── Avauspäivä (7.1.2027 klo 7, same moment as LAUNCH_AT in krossi/web/src/lib/constants.js) ──
// From then on the page stops collecting e-mails: one button to /pelaa, where the app is open.
// ?auki previews it before the day. index.html marks <html class="krossi-open"> before the
// prerendered (pre-launch) markup paints, so nobody sees the waitlist form flash on the day.
const OPEN_AT = Date.parse('2027-01-07T07:00:00+02:00');
const IS_OPEN = (() => {
  try { return !IS_LAHTI && (Date.now() >= OPEN_AT || /[?&]auki\b/.test(window.location.search)); } catch { return false; }
})();
const APP_URL = '/pelaa';

function OpenCta({ center = true }) {
  return (
    <div className={`wl-open${center ? '' : ' wl-open-left'}`}>
      <a className="btn-lime wl-open-btn" href={APP_URL}>Luo tili ja etsi peliseuraa</a>
      <a className="wl-open-login" href={APP_URL}>Onko sulla jo tili? Kirjaudu</a>
    </div>
  );
}
// 7.12.: the counter shows from the start as "X/100": the kymppikortti is drawn once the list reaches 100
// (krossi.app/arvonta §5), so the goal itself is the reason to invite friends.
const COUNT_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_waitlist_count';
const ANON_KEY = 'sb_publishable_IKLRGbstMLfxKeXwBTavSA_UVYyMgTL';

const CountContext = React.createContext({ count: null, bump: () => {} });

function useWaitlistCount() {
  const [count, setCount] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    if (IS_LAHTI) return undefined; // the X/100 meter is Helsinki's
    fetch(COUNT_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => { if (alive && typeof n === 'number' && Number.isFinite(n) && n >= 0) setCount((c) => Math.max(c ?? 0, n)); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  // after joining, the visitor's own place is at least the list size: the meter moves without a reload
  const bump = React.useCallback((place) => setCount((c) => (c == null ? c : Math.max(c, place))), []);
  return { count, bump };
}

// Cheer line above the meter, a new one every 5 players (user 7.12.: the first ones are the hardest, keep it fun).
const CHEERS = [
  'Eka pallo on aina vaikein lyödä. Nyt se lähti liikkeelle!',
  'Helsingin poppoo kasaantuu!',
  'Kymmenen! Tästä saa jo parit nelinpelit kasaan.',
  '15–0! Hyvä alku, jatketaan.',
  'Kaksikymmentä pelaajaa. Kentät alkaa jo odottaa.',
  'Neljännes matkasta! Pallotuubit tärisee jännityksestä.',
  '30–0! Nyt rullaa.',
  'Joku täällä on jo varmasti juuri sinun tasollasi.',
  '40–0! Gamepallo, mutta matsi on vasta alussa.',
  'Melkein puolessa välissä. Vaihdetaan puolta!',
  'Puolet koossa! Juomatauko ja jatketaan.',
  'Helsingin kentillä alkaa kuulua pallon pomppu.',
  'Kaikki tasot mukana. Sinunkin pelikaverisi on täällä.',
  'Kutsu se kaveri, joka aina sanoo "pelataan joskus".',
  'Tiebreak lähestyy!',
  'Kolme neljäsosaa! Kymppikortti alkaa jo vilkuttaa.',
  'Tämä on jo kunnon liiga.',
  'Viimeinen erä alkaa!',
  'Matsipallo näkyvissä! Kutsu kaveri ja hoidetaan tämä.',
  'Ihan kohta! Pidätä hengitystä.',
];

function GoalMeter() {
  const { count } = React.useContext(CountContext);
  if (count == null) return null;
  const full = count >= WAITLIST_GOAL;
  return (
    <div className="wl-meter">
      {!full && <p className="wl-cheer">{CHEERS[Math.min(CHEERS.length - 1, Math.floor(count / 5))]}</p>}
      <div className="wl-meter-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(3, (count / WAITLIST_GOAL) * 100))}%` }} /></div>
      <p className="wl-count">
        <b>{count}/{WAITLIST_GOAL}</b> {full ? 'Mukana on 100 pelaajaa, kymppikortti arvotaan 7.1.!' : 'pelaajaa mukana'}
      </p>
      <BallSea />
    </div>
  );
}

// ── Pallomeri (2026-12-07) ───────────────────────────────
// One tennis ball per finished Helsinki profile under the meter, so visitors see real players.
// krossi_waitlist_faces gives no names and no ids: the photo only for players who ticked "Näytä kuvani
// etusivulla", else the first letter; nobody who hasn't ticked "Olen täyttänyt 18 vuotta" is in it.
// The last ball is always the visitor's own empty one ("Sinun pallosi") that takes them to the form.
const FACES_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_waitlist_faces';
const SEA_MAX = 60;

function useFaces() {
  const [faces, setFaces] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    fetch(FACES_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: '{}' })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => { if (alive) setFaces(Array.isArray(rows) ? rows : []); })
      .catch(() => alive && setFaces([]));
    return () => { alive = false; };
  }, []);
  return faces;
}

function SeaBall({ face, i }) {
  const size = [54, 46, 60, 42, 50, 56, 44][i % 7];
  const style = { width: size, height: size, animationDelay: `${(i * 0.37) % 3}s` };
  if (face.photo) {
    return (
      <span className="sea-ball sea-photo" style={style}>
        <img src={face.photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </span>
    );
  }
  return (
    <span className="sea-ball sea-initial" style={{ ...style, fontSize: Math.round(size * 0.42) }}>
      <b>{face.initial || '?'}</b>
    </span>
  );
}

function BallSea() {
  const faces = useFaces();
  if (!faces) return null;
  const shown = faces.slice(0, SEA_MAX);
  const more = faces.length - shown.length;
  return (
    <div className="sea" aria-label={faces.length ? `${faces.length} pelaajaa pallomeressä` : 'Pallomeri'}>
      {shown.map((f, i) => <SeaBall key={i} face={f} i={i} />)}
      {more > 0 && <span className="sea-ball sea-more" style={{ width: 54, height: 54 }}>+{more}</span>}
      <a className="sea-ball sea-you" href="#top" style={{ width: 54, height: 54 }}
        onClick={(e) => { const input = document.querySelector('#root .wl-form input'); if (input) { e.preventDefault(); input.focus(); } }}>
        <span>Sinun<br />pallosi</span>
      </a>
    </div>
  );
}

// ── Odotuslista (2026-12-04) → profiili = arpa (2026-12-07) ─────────────
// One white screen, floating balls and one white pill — the e-mail field and an arrow.
// krossi_join_waitlist_code stores the address (so one "Viimeistele profiilisi" mail can follow if
// the visitor stops here), then the visitor goes straight to /pelaa/liity: Luo tili with the address
// already filled in (sessionStorage, same origin, never in the URL) → the Krossi profile. A finished
// profile is the lot (kymppikortti + pallotuubit, /arvonta); the app shows the own invite link.
// The ?ref=<code> a visitor came with is kept in localStorage for the app (krossi_waitlist_claim):
// the inviter's lot comes once the friend's profile is done. Launch: Helsinki 7.1.
// No cookie banner here: joining = consent to the e-mails + the draw (/tietosuoja, /arvonta).
const WAITLIST_REF_KEY = 'krossi_waitlist_ref';
const LANDING_EMAIL_KEY = 'krossi_landing_email';
(() => {
  try {
    const ref = new URLSearchParams(window.location.search).get('ref');
    // not on /lahti: a club's own tag (?ref=lvs) must not follow the visitor to the Helsinki list
    if (!IS_LAHTI && ref && /^[A-Za-z0-9_-]{1,64}$/.test(ref)) { localStorage.setItem(WAITLIST_REF_KEY, ref); sessionStorage.setItem(WAITLIST_REF_KEY, ref); }
  } catch {}
})();
const JOIN_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_join_waitlist_code';
const PROFILE_URL = '/pelaa/liity';
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function refFromUrl() {
  if (IS_LAHTI) {
    try { const ref = new URLSearchParams(window.location.search).get('ref'); return ref && /^[A-Za-z0-9_-]{1,64}$/.test(ref) ? ref : null; } catch { return null; }
  }
  try { return new URLSearchParams(window.location.search).get('ref') || localStorage.getItem(WAITLIST_REF_KEY) || null; } catch { return null; }
}

// The shipped HTML is prerendered (scripts/prerender.mjs), so a visitor on a slow phone can type
// before React mounts. index.html blocks the native submit until then and notes which form was sent;
// here each pill takes over the address typed into its prerendered twin and, if that one was sent,
// sends it right away — nothing typed is lost and nothing reloads the page.
const PRE_MOUNT = (() => {
  try {
    const inputs = [...document.querySelectorAll('#root .wl-form input[type=email]')].map((i) => i.value || '');
    return { emails: inputs, pending: typeof window.__krossiPendingForm === 'number' ? window.__krossiPendingForm : -1 };
  } catch { return { emails: [], pending: -1 }; }
})();

// Same marks as the app's own sign-in (krossi/web/src/ui/Icon.jsx).
function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.0 24.0 0 0 0 0 21.56l7.98-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
function AppleMark() {
  return (
    <svg width="16" height="19" viewBox="0 0 20 24" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.7-3-2-3.7-2-1.6-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5.7-1 1-2 1-2-.1 0-2-.8-2-3.3zM13.9 3.5c.7-.9 1.2-2.1 1-3.3-1 0-2.3.7-3 1.5-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3.1-1.4z" />
    </svg>
  );
}

// A mistyped address (gmail.con, gmial.com) never gets a mail: before joining, the pill asks
// "Tarkoititko …?" with one tap to fix it (krossi/web/src/lib/emailTypo.js, also in the app's sign-up).
const EMAIL_TYPO = window.KrossiEmailTypo || { suggestEmail: () => null, isSurelyWrong: () => false };

function JoinPill({ slot = 0 }) {
  const [email, setEmail] = React.useState(PRE_MOUNT.emails[slot] || '');
  const [state, setState] = React.useState({ status: 'idle' }); // idle | sending | done | error | suggest
  const okAsIs = React.useRef('');
  const valid = EMAIL_OK.test(email.trim());
  const join = async (address) => {
    setState({ status: 'sending' });
    try {
      const r = await fetch(IS_LAHTI ? CITY_JOIN_URL : JOIN_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(IS_LAHTI ? { email_input: address, city_input: CITY_NAME, ref_input: refFromUrl() } : { email_input: address, ref_input: refFromUrl() }) });
      const res = r.ok ? await r.json() : null;
      if (!res || !(IS_LAHTI ? res.ok : res.code)) throw new Error(r.status === 400 ? 'typo' : 'join failed');
      // Meta Pixel Lead (for Instagram ads): only when the pixel is loaded = the visitor accepted cookies.
      // Nothing personal goes along, not even the e-mail address.
      try { if (window._krossiPixelLoaded && typeof fbq === 'function') fbq('track', 'Lead', { content_name: IS_LAHTI ? 'odotuslista-lahti' : 'odotuslista' }); } catch {}
      // Lahti: the address is the whole step, the profile comes when Lahti opens
      if (IS_LAHTI) { setState({ status: 'done' }); return; }
      try { sessionStorage.setItem(LANDING_EMAIL_KEY, address); } catch {}
      setState({ status: 'done' });
      window.location.assign(PROFILE_URL);
    } catch (err) {
      setState({ status: 'error', message: err && err.message === 'typo'
        ? 'Tarkista sähköpostiosoite. Sen loppu näyttää kirjoitusvirheeltä.'
        : 'Liittyminen ei onnistunut. Yritä hetken päästä uudelleen.' });
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!valid || state.status === 'sending') { if (!valid) setState({ status: 'error', message: 'Tarkista sähköpostiosoite.' }); return; }
    const address = email.trim();
    const fix = EMAIL_TYPO.suggestEmail(address);
    if (fix && okAsIs.current !== address) { setState({ status: 'suggest', fix, sure: EMAIL_TYPO.isSurelyWrong(address) }); return; }
    join(address);
  };
  const takeFix = () => { setEmail(state.fix); join(state.fix); };
  const keepAsIs = () => { okAsIs.current = email.trim(); join(email.trim()); };
  React.useEffect(() => {
    if (PRE_MOUNT.pending === slot) { PRE_MOUNT.pending = -1; submit({ preventDefault() {} }); }
  }, []);
  if (state.status === 'done' && IS_LAHTI) return <LahtiDone />;
  if (state.status === 'done') {
    return (
      <div className="wl-done">
        <div className="wl-pill wl-pill-done"><span>Hienoa! Luodaan profiilisi… 🎾</span></div>
        <p className="wl-note"><a href={PROFILE_URL}>Jatka profiiliin</a></p>
      </div>
    );
  }
  return (
    <form className="wl-form" onSubmit={submit} noValidate>
      <label className="wl-pill">
        <span className="sr-only">Sähköpostiosoite</span>
        <input type="email" inputMode="email" autoComplete="email" placeholder="Sähköpostisi" value={email}
          onChange={(e) => { setEmail(e.target.value); if (state.status === 'error' || state.status === 'suggest') setState({ status: 'idle' }); }} />
        <button type="submit" className="wl-send" aria-label="Liity mukaan" disabled={state.status === 'sending'}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </label>
      {state.status === 'suggest' && (
        <div className="wl-typo" role="alert">
          <p>Tarkoititko <strong>{state.fix}</strong>?</p>
          <div className="wl-typo-btns">
            <button type="button" className="wl-typo-yes" onClick={takeFix}>Kyllä, korjaa</button>
            {!state.sure && <button type="button" className="wl-typo-no" onClick={keepAsIs}>Osoite on oikein</button>}
          </div>
        </div>
      )}
      {!IS_LAHTI && (
        <div className="wl-oauth">
          <a className="wl-oauth-btn" href={`${PROFILE_URL}?with=google`}><GoogleMark /><span>Jatka Googlella</span></a>
          <a className="wl-oauth-btn" href={`${PROFILE_URL}?with=apple`}><AppleMark /><span>Jatka Applella</span></a>
        </div>
      )}
      {state.status === 'error'
        ? <p className="wl-note wl-error" role="alert">{state.message}</p>
        : IS_LAHTI
        ? <p className="wl-note wl-legal">Saat viestin, kun Krossi aukeaa Lahdessa. <a href="/tietosuoja">Tietosuojaseloste</a>.</p>
        : <p className="wl-note wl-legal">Jatkamalla hyväksyt <a href="/arvonta">arvonnan säännöt</a> ja <a href="/tietosuoja">tietosuojaselosteen</a>.</p>}
    </form>
  );
}

// Lahti, after joining: nothing more to fill in, so the one thing to ask is the friend they play with.
function LahtiDone() {
  const [copied, setCopied] = React.useState(false);
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Krossi Lahti', text: 'Krossi tulee Lahteen. Liity listalle, niin pelataan!', url: LAHTI_SHARE_URL }); return; }
      await navigator.clipboard.writeText(LAHTI_SHARE_URL);
      setCopied(true);
    } catch {}
  };
  return (
    <div className="wl-done">
      <div className="wl-pill wl-pill-done"><span>Olet listalla! 🎾</span></div>
      <p className="wl-note">Laitamme sinulle viestin heti, kun Krossi aukeaa Lahdessa.</p>
      <p className="wl-note"><b>Kenen kanssa pelaat yleensä?</b> Laita hänelle linkki, niin teillä on peliseuraa heti alusta.</p>
      <button type="button" className="btn-lime wl-open-btn" onClick={share}>{copied ? 'Linkki kopioitu!' : 'Jaa linkki kaverille'}</button>
    </div>
  );
}

const FLOATERS = [
// Sizes are the ball itself: tennisball.webp is cropped tight (the old PNG had 12 % empty margin on each side).
// m = the place on a phone (x %, y px from the top): the text fills the width there, so three small balls sit
// in the strip between the top bar and the title and three peek in from the screen edges (index.html, max-width 640px).
  { x: 14, y: 22, s: 49, d: 0, m: { x: 20, y: 82, s: 22 } }, { x: 80, y: 17, s: 33, d: 1.2, m: { x: 80, y: 84, s: 20 } }, { x: 8, y: 70, s: 30, d: 2.1, m: { x: 1, y: 158, s: 30 } },
  { x: 88, y: 78, s: 55, d: .6, m: { x: 99, y: 226, s: 34 } }, { x: 62, y: 84, s: 26, d: 1.7, m: { x: 2, y: 424, s: 26 } }, { x: 34, y: 12, s: 21, d: 2.6, m: { x: 50, y: 76, s: 26 } },
];

// Arvonta: main prize = kymppikortti (10 court hours) to the winner's chosen hall, plus 10 ball tubes.
// The picture stays the tube + ball so people see something real they can win.
function PrizeCard({ title = 'Voita kymppikortti halliin!', text = <>Liity mukaan, niin olet myös arvonnassa.</>, children }) {
  const inner = (
    <>
      <span className="wl-prize-pic" aria-hidden="true">
        <img className="wl-prize-tube" src="assets/pallotuubi.webp" alt="" width="119" height="440" />
        <img className="wl-prize-ball" src="assets/pallo-tuubista.webp" alt="" width="259" height="260" />
        <GiftCard />
      </span>
      <span className="wl-prize-text">
        <strong>{title}</strong>
        <span>{text}</span>
        <em className="wl-prize-plus">+ 10 pallotuubia</em>
        {children}
      </span>
    </>
  );
  // A plain box: the rules are linked under the form, the card itself is not a link (user 7.12.).
  return <div className="wl-prize">{inner}</div>;
}

// Kymppikortti drawn as a white gift card wrapped in a satin gold ribbon (both ways) with a bow; same look as the Instagram ad.
function GiftCard() {
  const font = '-apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
  return (
    <svg className="wl-prize-card" viewBox="0 0 100 64" width="100" height="64">
      <defs>
        <linearGradient id="wl-rbV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B8860B"/><stop offset=".4" stopColor="#F7D774"/><stop offset=".6" stopColor="#E8B94A"/><stop offset="1" stopColor="#A97A12"/></linearGradient>
  <linearGradient id="wl-rbH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B8860B"/><stop offset=".4" stopColor="#F7D774"/><stop offset=".6" stopColor="#E8B94A"/><stop offset="1" stopColor="#A97A12"/></linearGradient>
  <linearGradient id="wl-bgLight" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#FFE9A3"/><stop offset=".35" stopColor="#F2C94C"/><stop offset=".75" stopColor="#D4A12A"/><stop offset="1" stopColor="#A9780F"/>
  </linearGradient>
  <linearGradient id="wl-bgDark" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#7A5408"/><stop offset=".6" stopColor="#A57A16"/><stop offset="1" stopColor="#C9962A"/>
  </linearGradient>
  <linearGradient id="wl-bgTail" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#C08F22"/><stop offset=".5" stopColor="#F0C75A"/><stop offset="1" stopColor="#B8861A"/>
  </linearGradient>
  <radialGradient id="wl-bgKnot" cx=".4" cy=".35" r=".75">
    <stop offset="0" stopColor="#FFF0B8"/><stop offset=".45" stopColor="#E9B940"/><stop offset="1" stopColor="#9C700F"/>
  </radialGradient>
  <filter id="wl-bgShadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#5a3d00" floodOpacity=".35"/></filter>
        <clipPath id="wl-cardClip"><rect width="100" height="64" rx="6" /></clipPath>
      </defs>
      <rect width="100" height="64" rx="6" fill="#fff" />
      <g clipPath="url(#wl-cardClip)">
        <rect x="70" y="0" width="8" height="64" fill="url(#wl-rbV)" />
        <rect x="0" y="18" width="100" height="8" fill="url(#wl-rbH)" />
      </g>
      <text x="8" y="44" fontFamily={font} fontWeight="800" fontSize="12" letterSpacing="-.3" fill="#121212">KYMPPI</text>
      <text x="8" y="57" fontFamily={font} fontWeight="800" fontSize="12" letterSpacing="-.3" fill="#121212">KORTTI</text>
      <g transform="translate(74 22)">
        <g filter="url(#wl-bgShadow)">
  <path d="M-1.5 2 C-4 7 -7 12 -11 18 L-7.2 16.6 L-5.6 20.4 C-3 14 -0.8 8 1 3 Z" fill="url(#wl-bgTail)"/>
  <path d="M1.5 2 C4 7 7 12 11 18 L7.2 16.6 L5.6 20.4 C3 14 0.8 8 -1 3 Z" fill="url(#wl-bgTail)"/>
  <path d="M-1 3 C-2.6 8 -4.4 13 -5.6 20.4 L-4.6 18 C-3.2 12.5 -1.6 8 0 3.5 Z M1 3 C2.6 8 4.4 13 5.6 20.4 L4.6 18 C3.2 12.5 1.6 8 0 3.5 Z" fill="#8a6008" opacity=".35"/>
  <path d="M-2 0.5 C-6 -9 -14 -14.5 -19 -11.5 C-23 -9 -21 -1 -14 1.8 C-10 3.2 -5 2.6 -2 1.6 Z" fill="url(#wl-bgLight)"/>
  <path d="M-3 0.6 C-7 -4.5 -12.5 -7 -15.5 -5.6 C-17.5 -4.6 -15.5 -1 -11 0.6 C-8 1.5 -5 1.3 -3 0.9 Z" fill="url(#wl-bgDark)"/>
  <path d="M2 0.5 C6 -9 14 -14.5 19 -11.5 C23 -9 21 -1 14 1.8 C10 3.2 5 2.6 2 1.6 Z" fill="url(#wl-bgLight)"/>
  <path d="M3 0.6 C7 -4.5 12.5 -7 15.5 -5.6 C17.5 -4.6 15.5 -1 11 0.6 C8 1.5 5 1.3 3 0.9 Z" fill="url(#wl-bgDark)"/>
  <path d="M-5 -4.5 C-8.5 -9.5 -14 -12.6 -17.6 -10.6" fill="none" stroke="#FFF6D6" strokeWidth="1" strokeLinecap="round" opacity=".85"/>
  <path d="M5 -4.5 C8.5 -9.5 14 -12.6 17.6 -10.6" fill="none" stroke="#FFF6D6" strokeWidth="1" strokeLinecap="round" opacity=".85"/>
  <rect x="-3.6" y="-3.4" width="7.2" height="6.8" rx="2.4" fill="url(#wl-bgKnot)"/>
  <path d="M-1.3 -2.6 L-1 2.6 M1.3 -2.6 L1 2.6" fill="none" stroke="#8a6008" strokeWidth=".35" opacity=".45" strokeLinecap="round"/>
  <path d="M-2.2 -2.2 C-1 -2.9 1 -2.9 2.2 -2.2" fill="none" stroke="#FFF6D6" strokeWidth=".55" opacity=".8" strokeLinecap="round"/>
</g>
      </g>
    </svg>
  );
}

// Top right corner: "Kirjaudu" → the app's sign-in (Kirjaudu tab), or, when this browser already has a
// Krossi session (same origin, supabase-js keeps it in localStorage), the player's own ball → /pelaa.
// Read after mount only, so the prerendered page always starts with "Kirjaudu".
const API_BASE = FACES_URL.replace(/\/rest\/v1\/.*$/, '');

function readSession() {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!/^sb-.+-auth-token$/.test(key || '')) continue;
      const s = JSON.parse(localStorage.getItem(key) || 'null');
      if (s?.user?.id) return s;
    }
  } catch { /* private mode, bad JSON */ }
  return null;
}

function TopAccount() {
  const [me, setMe] = React.useState(null); // { initial, photo }
  React.useEffect(() => {
    const s = readSession();
    if (!s) return undefined;
    const meta = s.user.user_metadata || {};
    const photoOk = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);
    const first = (t) => String(t || '').trim().charAt(0).toUpperCase();
    setMe({ initial: first(meta.name || meta.full_name || s.user.email) || 'K', photo: photoOk(meta.avatar_url || meta.picture) });
    let alive = true;
    if (s.access_token) {
      fetch(`${API_BASE}/rest/v1/profiles?id=eq.${encodeURIComponent(s.user.id)}&select=name,avatar_url`, {
        headers: { apikey: ANON_KEY, Authorization: `Bearer ${s.access_token}` },
      })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => {
          const p = Array.isArray(rows) ? rows[0] : null;
          if (!alive || !p) return;
          setMe((cur) => ({ initial: first(p.name) || cur?.initial || 'K', photo: photoOk(p.avatar_url) || cur?.photo || null }));
        })
        .catch(() => {});
    }
    return () => { alive = false; };
  }, []);
  if (!me) return <a className="wl-login" href={`${PROFILE_URL}?tila=kirjaudu`}>Kirjaudu</a>;
  return (
    <a className="wl-me" href="/pelaa" aria-label="Oma profiilisi">
      {me.photo ? <img src={me.photo} alt="" referrerPolicy="no-referrer" /> : <b>{me.initial}</b>}
    </a>
  );
}

function WaitHero() {
  return (
    <section className="wl-hero" id="top">
      <header className="wl-top"><Wordmark dark size={26} /><TopAccount /></header>
      {FLOATERS.map((f, i) => (
        <img key={i} className={f.m ? 'wl-ball' : 'wl-ball wl-ball-wide'} src="assets/tennisball.webp" alt="" aria-hidden="true" decoding="async"
          style={{ '--x': `${f.x}%`, '--y': `${f.y}%`, '--s': `${f.s}px`, ...(f.m ? { '--mx': `${f.m.x}%`, '--my': `${f.m.y}px`, '--ms': `${f.m.s}px` } : {}), animationDelay: `${f.d}s` }} />
      ))}
      <div className="wl-center">
        <h1 className="wl-title">Pelataanko?</h1>
        {IS_OPEN ? (
          <>
            <p className="wl-sub"><b>Krossi on auki Helsingissä!</b> Löydä oman tasoisesi tennispelikaveri ja sovi peli muutamalla napautuksella.</p>
            <OpenCta />
          </>
        ) : (
          <>
            {IS_LAHTI
              ? <p className="wl-sub">Krossi löytää sinulle oman tasoisesi tennispelikaverin Lahdesta. Tulossa alkuvuodesta 2027.</p>
              : <p className="wl-sub">Krossi löytää sinulle oman tasoisesi tennispelikaverin Helsingistä. Aukeaa 7.1.</p>}
            <JoinPill slot={0} />
            {!IS_LAHTI && <PrizeCard />}
            {!IS_LAHTI && <GoalMeter />}
          </>
        )}
      </div>
    </section>
  );
}

const FEATURES = [
  {
    n: '01', side: 'left', kind: 'shot', title: 'Löydä pelikavereita',
    body: 'Löydä oman tasoisesi peliseura läheltä.',
    media: <FeatureShot src="assets/loyda-pelikavereita.webp" width={880} height={1190} sticker="Pelaa nyt" stickerIcon="bolt" />,
  },
  {
    n: '02', side: 'right', kind: 'ui', title: 'Pelataanko?',
    body: 'Missä, milloin ja mitä. Peli sovittu kolmella napautuksella.',
    media: <CreateGameMini />,
  },
  {
    n: '03', side: 'left', kind: 'shot', title: 'Pelikaverit ja viestit',
    body: 'Lähetä pelipyyntö ja sopikaa loput chatissa.',
    media: <FeatureShot src="assets/sovi-pelit-helposti.webp" width={880} height={1006} />,
  },
  {
    n: '04', side: 'right', kind: 'ui', title: 'Putket, merkit ja koosteet',
    body: 'Pidä viikkoputki käynnissä ja kerää merkkejä.',
    media: <StreakMini />,
  },
  {
    n: '05', side: 'left', kind: 'ui', title: 'Liigat',
    body: 'Pelaa oman tasosi lohkossa koko kauden.',
    media: <LeagueMini />,
  },
];

function Features() {
  return (
    <section className="features" id="ominaisuudet">
      <div className="features-header">
        <h2 className="sec-title">Vähemmän viestittelyä, enemmän pelejä.</h2>
      </div>
      <div className="feat-zig">
        {FEATURES.map((f) => (
          <article key={f.n} className={`feat-card feat-${f.side} feat-kind-${f.kind}`}>
            <div className="feat-media">{f.media}</div>
            <div className="feat-body">
              <span className="feat-num">{f.n}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Clubs() {
  return (
    <section className="clubs" id="halleille">
      <div className="clubs-card">
        <div className="clubs-text">
          <h2>Hallille, seuralle tai{' '}<br />valmentajalle?</h2>
          <p>Krossi voi auttaa kokoamaan paikalliset pelaajat, tapahtumat ja ilmoitukset yhteen selkeään kanavaan.</p>
          <a href="#tekija" className="btn-outline btn-lg">Ota yhteyttä</a>
        </div>
        <div className="clubs-deco" aria-hidden="true"><img src={BALL} alt="" width="800" height="800" loading="lazy" decoding="async" /></div>
      </div>
    </section>
  );
}

// Krossi's own ball (same shapes as krossi/web/src/ui/ballArt.js); the photo sits inside it.
const MAKER_BALL_OUTLINE = 'M4.9 50.0 5.0 48.8 5.1 47.6 5.2 46.5 5.4 45.3 5.6 44.2 5.9 43.0 6.1 41.9 6.4 40.7 6.8 39.6 7.1 38.5 7.5 37.4 7.9 36.3 8.3 35.2 8.7 34.2 9.2 33.1 9.7 32.0 10.2 31.0 10.7 30.0 11.2 28.9 11.8 27.9 12.4 26.9 12.9 25.9 13.6 25.0 14.2 24.0 14.8 23.0 15.5 22.1 16.2 21.1 16.9 20.2 17.7 19.3 18.4 18.4 19.2 17.5 20.0 16.7 20.8 15.8 21.7 15.0 22.5 14.2 23.4 13.4 24.4 12.7 25.3 12.0 26.3 11.3 27.3 10.6 28.3 10.0 29.3 9.4 30.3 8.8 31.4 8.3 32.5 7.8 33.6 7.3 34.7 6.9 35.9 6.5 36.9 5.8 37.8 4.4 39.0 4.1 40.2 3.8 41.4 3.6 42.6 3.4 43.9 3.3 45.1 3.2 46.3 3.1 47.5 3.1 48.8 3.1 50.0 3.2 51.2 3.2 52.4 3.3 53.7 3.5 54.9 3.6 56.1 3.8 57.3 4.0 58.5 4.3 59.7 4.6 60.8 4.9 62.0 5.2 63.2 5.5 64.3 5.9 65.5 6.3 66.6 6.8 67.7 7.2 68.8 7.7 69.9 8.2 71.0 8.7 72.1 9.3 73.2 9.9 74.2 10.5 75.2 11.1 76.2 11.8 77.2 12.5 78.2 13.2 79.2 14.0 80.1 14.8 81.0 15.6 81.9 16.4 82.8 17.2 83.6 18.1 84.4 19.0 85.2 19.9 86.0 20.9 86.7 21.8 87.4 22.8 88.1 23.8 88.8 24.8 89.4 25.9 90.0 26.9 90.5 28.0 91.1 29.1 91.6 30.2 92.1 31.3 91.7 32.7 91.6 34.0 92.0 35.1 92.3 36.2 92.7 37.4 93.0 38.5 93.3 39.6 93.6 40.7 93.8 41.9 94.0 43.0 94.2 44.2 94.4 45.3 94.6 46.5 94.7 47.7 94.8 48.8 94.9 50.0 94.9 51.2 95.0 52.4 95.0 53.5 94.9 54.7 94.9 55.9 94.8 57.1 94.6 58.3 94.5 59.5 94.3 60.6 94.0 61.8 93.8 63.0 93.5 64.1 93.1 65.3 92.8 66.4 92.3 67.5 91.9 68.7 91.4 69.7 90.9 70.8 90.3 71.9 89.7 72.9 89.1 74.0 88.4 75.0 87.7 75.9 87.0 76.9 86.2 77.8 85.5 78.7 84.6 79.6 83.8 80.4 82.9 81.3 82.0 82.0 81.1 82.8 80.2 83.6 79.3 84.3 78.3 85.0 77.3 85.6 76.3 86.2 75.3 86.9 74.3 87.4 73.3 88.0 72.3 88.5 71.2 89.1 70.2 89.6 69.1 90.0 68.0 90.5 66.9 90.9 65.9 91.3 64.8 91.7 63.7 92.2 62.8 93.2 61.7 93.6 60.5 93.9 59.4 94.2 58.2 94.5 57.1 94.7 55.9 94.9 54.7 95.1 53.6 95.3 52.4 95.4 51.2 95.5 50.0 95.6 48.8 95.6 47.6 95.6 46.4 95.6 45.2 95.5 44.0 95.4 42.8 95.3 41.6 95.1 40.4 94.9 39.3 94.7 38.1 94.4 36.9 94.1 35.8 93.8 34.6 93.4 33.5 93.0 32.4 92.6 31.3 92.1 30.2 91.6 29.1 91.1 28.0 90.5 27.0 89.9 25.9 89.3 24.9 88.6 23.9 88.0 22.9 87.3 22.0 86.5 21.0 85.8 20.1 85.0 19.2 84.2 18.3 83.4 17.4 82.6 16.6 81.7 15.8 80.8 15.0 79.9 14.2 79.0 13.4 78.1 12.7 77.1 12.0 76.2 11.3 75.2 10.6 74.1 10.0 73.1 9.3 72.1 8.8 71.0 8.2 69.9 7.7 68.8 7.2 67.7 6.7 66.6 6.3 65.5 5.9 64.3 5.5 63.2 5.2 62.0 4.9 60.8 4.7 59.6 4.4 58.4 4.3 57.2 4.4 56.0 4.9 54.7 4.9 53.6 4.8 52.4 4.8 51.2Z';
const MAKER_BALL_SEAMS = 'M34.1 10.6 35.5 11.2 36.9 11.9 38.3 12.5 39.7 13.1 41.1 13.8 42.5 14.4 44.0 15.1 45.4 15.7 46.8 16.4 48.2 17.0 49.7 17.7 51.1 18.3 52.5 19.0 54.0 19.6 55.4 20.3 56.9 20.9 58.4 21.6 59.8 22.2 61.3 22.9 62.8 23.5 64.3 24.2 65.8 24.8 67.3 25.5 68.8 26.1 70.3 26.7 71.9 27.4 73.4 28.0 74.9 28.7 76.5 29.3 78.0 29.9 79.6 30.6 81.1 31.2 82.7 31.9 84.2 32.5 85.8 33.2 87.4 33.8 89.0 34.5 90.6 35.1 92.2 35.8 93.8 36.4 94.8 34.1 93.3 33.3 91.8 32.5 90.3 31.7 88.7 30.9 87.2 30.1 85.7 29.4 84.2 28.6 82.7 27.8 81.2 27.1 79.7 26.3 78.1 25.6 76.6 24.8 75.1 24.1 73.6 23.4 72.1 22.7 70.6 22.0 69.1 21.3 67.6 20.6 66.1 20.0 64.6 19.3 63.1 18.7 61.6 18.0 60.2 17.4 58.7 16.8 57.2 16.2 55.7 15.6 54.2 15.0 52.7 14.5 51.2 13.9 49.7 13.3 48.3 12.8 46.8 12.3 45.3 11.7 43.8 11.2 42.4 10.7 40.9 10.2 39.4 9.7 38.0 9.2 36.5 8.7 35.1 8.2ZM4.0 55.6 5.9 55.8 7.8 56.1 9.6 56.5 11.5 56.8 13.2 57.3 15.0 57.7 16.8 58.2 18.5 58.7 20.2 59.2 21.9 59.8 23.5 60.4 25.2 61.1 26.8 61.8 28.4 62.5 30.0 63.2 31.5 64.0 33.0 64.8 34.6 65.6 36.1 66.5 37.5 67.4 39.0 68.4 40.5 69.3 41.9 70.3 43.3 71.4 44.7 72.5 46.1 73.6 47.5 74.7 48.8 75.9 50.2 77.1 51.5 78.4 52.8 79.7 54.2 81.0 55.4 82.4 56.7 83.8 58.0 85.3 59.2 86.8 60.4 88.3 61.7 89.9 62.8 91.5 64.0 93.2 66.3 91.8 65.2 90.0 64.1 88.2 63.0 86.5 61.9 84.8 60.7 83.2 59.5 81.5 58.3 80.0 57.1 78.4 55.8 76.9 54.5 75.5 53.2 74.1 51.9 72.7 50.5 71.4 49.1 70.1 47.6 68.9 46.2 67.7 44.7 66.5 43.2 65.4 41.7 64.4 40.1 63.4 38.5 62.4 36.9 61.5 35.2 60.6 33.6 59.8 31.9 59.0 30.2 58.3 28.5 57.6 26.7 57.0 24.9 56.4 23.1 55.8 21.3 55.4 19.5 54.9 17.7 54.5 15.8 54.2 13.9 53.8 12.0 53.6 10.1 53.4 8.1 53.2 6.2 53.0 4.2 53.0Z';

const PHONE_SHOWN = '050 326 0441';
const PHONE_TEL = '+358503260441';
// wa.me opens a chat with this number straight away; the first words are there so nobody starts from an empty box.
const WHATSAPP_URL = `https://wa.me/${PHONE_TEL.replace('+', '')}?text=${encodeURIComponent('Moi Eelis! Kysyisin Krossista: ')}`;
// WhatsApp's own green mark (same shapes as the app's InviteSheet).
function WhatsAppMark({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
      <path fill="#fff" d="M17.3 14.4c-.3-.1-1.7-.8-1.9-.9-.3-.1-.5-.1-.6.1l-.9 1.1c-.2.2-.3.2-.6.1a7.6 7.6 0 0 1-3.8-3.3c-.3-.5.3-.5.8-1.6.1-.2 0-.3 0-.5l-.9-2.1c-.2-.5-.5-.5-.6-.5h-.6a1 1 0 0 0-.8.4 3.2 3.2 0 0 0-1 2.4 5.6 5.6 0 0 0 1.2 3c.1.2 2 3 4.8 4.2 1.8.8 2.5.8 3.4.7.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3Z" />
    </svg>
  );
}

function Maker() {
  return (
    <section className="maker" id="tekija">
      <div className="maker-card">
        <div className="maker-ball">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <defs><clipPath id="maker-ball-clip"><path d={MAKER_BALL_OUTLINE} /></clipPath></defs>
            <path d={MAKER_BALL_OUTLINE} fill="#CFE414" />
            <path d={MAKER_BALL_SEAMS} fill="#F0F8BE" clipPath="url(#maker-ball-clip)" />
          </svg>
          <div className="maker-photo"><img src="assets/eelis-puro.webp" alt="Eelis Puro" width="720" height="720" loading="lazy" /></div>
        </div>
        <div className="maker-text">
          <span className="maker-eyebrow">Kuka tätä tekee?</span>
          <h2>Moi, olen Eelis!</h2>
          <p>Oon pelannu tennistä junnuajoista asti ja opiskelen Aallossa kauppista. Joskus kaveri peruu eikä uutta pelikaveria löydy. Siksi teen Krossia.</p>
          {IS_LAHTI
            ? <p className="maker-goal">Seuraavaksi: <strong>Lahden pelaajat samaan paikkaan</strong> alkuvuodesta 2027.</p>
            : !IS_OPEN && <p className="maker-goal">Tavoite: <strong>100 pelaajaa Helsingistä</strong> ennen 7.1.</p>}
          <p>Kysyttävää? Soita tai laita viestiä!</p>
          <div className="maker-actions">
            <a className="maker-phone maker-wa" href={WHATSAPP_URL} target="_blank" rel="noopener"><WhatsAppMark size={21} />Laita WhatsApp-viesti</a>
            <a className="maker-phone" href={`tel:${PHONE_TEL}`}><LandIcon name="phone" size={18} />Soita {PHONE_SHOWN}</a>
            {IS_OPEN
              ? <a className="btn-lime maker-join" href={APP_URL}>Luo tili</a>
              : <a className="btn-lime maker-join" href="#liity">Liity mukaan</a>}
          </div>
          <a className="maker-ig" href={INSTAGRAM_URL} target="_blank" rel="noopener">
            <InstagramGlyph size={20} /><span>Seuraa miten Krossi etenee: <b>@krossi.app</b></span>
          </a>
        </div>
      </div>
    </section>
  );
}

function JoinEnd() {
  if (IS_OPEN) {
    return (
      <section className="wl-end closing-photo" id="liity">
        <h2>Krossi on auki!</h2>
        <p>Luo tili, kerro tasosi ja löydä peliseuraa Helsingistä. Ilmainen.</p>
        <OpenCta />
      </section>
    );
  }
  return (
    <section className="wl-end closing-photo" id="liity">
      <h2>Liity mukaan</h2>
      <p>{IS_LAHTI ? 'Krossi tulee Lahteen alkuvuodesta 2027. Saat viestin, kun se aukeaa.' : 'Aukeaa 7.1. Olet myös arvonnassa.'}</p>
      <JoinPill slot={1} />
    </section>
  );
}

function SmallFooter() {
  return (
    <footer className="tl-foot">
      <Wordmark size={22} />
      <nav>
        <a className="tl-foot-ig" href={INSTAGRAM_URL} target="_blank" rel="noopener"><InstagramGlyph size={17} />Instagram @krossi.app</a>
        <a href="https://koutsi.krossi.app">Valmentajille: Krossi Koutsi</a>
        <a href="#tekija">Ota yhteyttä</a>
        <a href="#" onClick={e => { e.preventDefault(); window.krossiOpenCookieSettings && window.krossiOpenCookieSettings(); }}>Evästeasetukset</a>
      </nav>
      <span>© 2026 Krossi</span>
    </footer>
  );
}

function App() {
  const counter = useWaitlistCount();
  React.useEffect(() => { window.__krossiMounted = true; }, []);
  return (
    <CountContext.Provider value={counter}>
    <div className="tl-root">
      <WaitHero />
      <div className="krossi-root wl-more" style={{ '--paper': '#FFFFFF', '--hscale': 1 }}>
        <Features />
        <Clubs />
        <Maker />
      </div>
      <JoinEnd />
      <SmallFooter />
    </div>
    </CountContext.Provider>
  );
}

document.documentElement.classList.add('krossi-mounted'); // prerendered markup goes, the open-state guard in index.html lifts
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
