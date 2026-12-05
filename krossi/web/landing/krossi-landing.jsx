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
function FeatureShot({ src, sticker, stickerIcon, stickerTone = 'lime' }) {
  return (
    <div className="fm fm-shot">
      <img src={src} alt="" />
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
            <span className="mini-league-title">Helsinki, keskitaso</span>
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
const SHOW_COUNT_FROM = 20; // a public "1 / 100" looks empty: the counter appears once the queue has some people
const COUNT_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_waitlist_count';
const ANON_KEY = 'sb_publishable_IKLRGbstMLfxKeXwBTavSA_UVYyMgTL';

function useWaitlistCount() {
  const [count, setCount] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    fetch(COUNT_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => { if (alive && typeof n === 'number' && Number.isFinite(n) && n >= SHOW_COUNT_FROM) setCount(n); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return count;
}

// ── Odotuslista (2026-12-04) ────────────────────────────
// One white screen, floating balls and one white pill — the e-mail field and an
// arrow, like a message being sent. No sign-in yet: krossi_join_waitlist_code stores the address
// and returns { place, code }; the code makes "Kutsu kaveri" a personal link (?ref=<code>) so
// friends who join count as lots in the arvonta (kymppikortti + pallotuubit, /arvonta). Launch: Helsinki 7.1.
// No cookie banner here: joining = consent to the e-mails + the draw (/tietosuoja, /arvonta).
const JOIN_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_join_waitlist_code';
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function refFromUrl() {
  try { return new URLSearchParams(window.location.search).get('ref') || null; } catch { return null; }
}

function JoinPill() {
  const [email, setEmail] = React.useState('');
  const [state, setState] = React.useState({ status: 'idle' }); // idle | sending | done | error
  const valid = EMAIL_OK.test(email.trim());
  const submit = async (e) => {
    e.preventDefault();
    if (!valid || state.status === 'sending') { if (!valid) setState({ status: 'error', message: 'Tarkista sähköpostiosoite.' }); return; }
    setState({ status: 'sending' });
    try {
      const r = await fetch(JOIN_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email_input: email.trim(), ref_input: refFromUrl() }) });
      const res = r.ok ? await r.json() : null;
      if (!res || typeof res.place !== 'number') throw new Error('join failed');
      setState({ status: 'done', place: res.place, code: res.code || null });
      // Meta Pixel Lead (for Instagram ads): only when the pixel is loaded = the visitor accepted cookies.
      // Nothing personal goes along, not even the e-mail address.
      try { if (window._krossiPixelLoaded && typeof fbq === 'function') fbq('track', 'Lead', { content_name: 'odotuslista' }); } catch {}
    } catch {
      setState({ status: 'error', message: 'Liittyminen ei onnistunut. Yritä hetken päästä uudelleen.' });
    }
  };
  // Kutsu kaveri opens WhatsApp with a ready message (wa.me works on phones and on WhatsApp Web)
  const inviteLink = 'https://krossi.app/' + (state.code ? `?ref=${encodeURIComponent(state.code)}` : '');
  const inviteHref = 'https://wa.me/?text=' + encodeURIComponent(`Liity Krossiin, löydetään tennisseuraa! ${inviteLink}`);

  if (state.status === 'done') {
    return (
      <div className="wl-done">
        <div className="wl-pill wl-pill-done"><span>Kiitos, olet listalla! 🎾</span></div>
        <p className="wl-note">Krossi aukeaa Helsingissä 7.1. Lähetämme sinulle silloin sähköpostia.</p>
        <PrizeCard title="Kutsu kaveri, voita kymppikortti!" text="Jokainen linkilläsi liittynyt kaveri on yksi arpa. Pääpalkintona kymppikortti haluamaasi halliin, lisäksi 10 pallotuubia.">
          <span className="wl-prize-actions">
            <a className="wl-share" href={inviteHref} target="_blank" rel="noopener">Kutsu kaveri</a>
            <a className="wl-prize-rules" href="/arvonta">Säännöt</a>
          </span>
        </PrizeCard>
      </div>
    );
  }
  return (
    <form className="wl-form" onSubmit={submit} noValidate>
      <label className="wl-pill">
        <span className="sr-only">Sähköpostiosoite</span>
        <input type="email" inputMode="email" autoComplete="email" placeholder="Sähköpostisi" value={email}
          onChange={(e) => { setEmail(e.target.value); if (state.status === 'error') setState({ status: 'idle' }); }} />
        <button type="submit" className="wl-send" aria-label="Liity odotuslistalle" disabled={state.status === 'sending'}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </label>
      {state.status === 'error'
        ? <p className="wl-note wl-error" role="alert">{state.message}</p>
        : <p className="wl-note wl-legal">Liittymällä hyväksyt <a href="/arvonta">arvonnan säännöt</a> ja <a href="/tietosuoja">tietosuojaselosteen</a>. Lähetämme sinulle sähköpostia, kun Krossi aukeaa.</p>}
    </form>
  );
}

const FLOATERS = [
  { x: 14, y: 22, s: 64, d: 0 }, { x: 80, y: 17, s: 44, d: 1.2 }, { x: 8, y: 70, s: 40, d: 2.1 },
  { x: 88, y: 78, s: 72, d: .6 }, { x: 62, y: 84, s: 34, d: 1.7 }, { x: 34, y: 12, s: 28, d: 2.6 },
];

// Arvonta: main prize = kymppikortti (10 court hours) to the winner's chosen hall, plus 10 ball tubes.
// The picture stays the tube + ball so people see something real they can win.
function PrizeCard({ title = 'Voita kymppikortti halliin!', text = 'Kutsu kaveri, niin olet arvonnassa. Lisäksi 10 pallotuubia jaossa!', children }) {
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
        {children}
      </span>
    </>
  );
  // With buttons inside (thank-you view) the card is a plain box; otherwise the whole card opens the rules.
  return children ? <div className="wl-prize">{inner}</div> : <a className="wl-prize" href="/arvonta">{inner}</a>;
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

function WaitHero({ count }) {
  return (
    <section className="wl-hero" id="top">
      <header className="wl-top"><Wordmark dark size={26} /></header>
      {FLOATERS.map((f, i) => (
        <img key={i} className="wl-ball" src="assets/tennisball.png" alt="" aria-hidden="true"
          style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.s, height: f.s, animationDelay: `${f.d}s` }} />
      ))}
      <div className="wl-center">
        <h1 className="wl-title">Pelataanko?</h1>
        <p className="wl-sub">Krossi löytää sinulle oman tasoisesi tennisseuran Helsingistä. Aukeaa 7.1.</p>
        <PrizeCard />
        <JoinPill />
        {count != null && <p className="wl-count">{count} pelaajaa jo listalla</p>}
      </div>
    </section>
  );
}

const FEATURES = [
  {
    n: '01', side: 'left', kind: 'shot', title: 'Löydä pelikavereita',
    body: 'Löydä oman tasoisesi peliseura läheltä.',
    media: <FeatureShot src="assets/loyda-pelikavereita.png" sticker="Pelaa nyt" stickerIcon="bolt" />,
  },
  {
    n: '02', side: 'right', kind: 'ui', title: 'Pelataanko?',
    body: 'Missä, milloin ja mitä. Peli sovittu kolmella napautuksella.',
    media: <CreateGameMini />,
  },
  {
    n: '03', side: 'left', kind: 'shot', title: 'Pelikaverit ja viestit',
    body: 'Lähetä pelipyyntö ja sopikaa loput chatissa.',
    media: <FeatureShot src="assets/sovi-pelit-helposti.png" />,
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
          <a href="mailto:eelispuro@gmail.com" className="btn-outline btn-lg">Ota yhteyttä</a>
        </div>
        <div className="clubs-deco" aria-hidden="true"><img src={BALL} alt="" /></div>
      </div>
    </section>
  );
}

const PHONE_SHOWN = '050 326 0441';
const PHONE_TEL = '+358503260441';

function Maker() {
  return (
    <section className="maker" id="tekija">
      <div className="maker-card">
        <img className="maker-photo" src="assets/eelis-puro.webp" alt="Eelis Puro mailan kanssa" width="720" height="720" loading="lazy" />
        <div className="maker-text">
          <span className="maker-eyebrow">Kuka tätä tekee?</span>
          <h2>Moi, olen Eelis!</h2>
          <p>Pelasin junnuna tennistä ja pelaan edelleen. Opiskelen Aallossa, ja sama juttu toistuu koko ajan: kaveri peruu, eikä uutta pelikaveria löydy mistään. Siksi teen Krossia.</p>
          <p className="maker-goal">Tavoite: <strong>100 tennispelaajaa Helsingistä</strong> listalle ennen avausta 7.1.</p>
          <p>Jos tulee kysyttävää tai keksit jotain, missä voisin auttaa, soita tai laita viestiä. Vastaan ihan itse!</p>
          <div className="maker-actions">
            <a className="maker-phone" href={`tel:${PHONE_TEL}`}><LandIcon name="phone" size={18} />{PHONE_SHOWN}</a>
            <a className="btn-lime maker-join" href="#liity">Muista liittyä listalle</a>
          </div>
        </div>
      </div>
    </section>
  );
}

function JoinEnd() {
  return (
    <section className="wl-end closing-photo" id="liity">
      <h2>Liity odotuslistalle</h2>
      <p>Krossi aukeaa Helsingissä 7.1. Kutsu kavereita ja voita kymppikortti halliin!</p>
      <JoinPill />
    </section>
  );
}

function SmallFooter() {
  return (
    <footer className="tl-foot">
      <Wordmark size={22} />
      <nav>
        <a href="https://koutsi.krossi.app">Valmentajille: Krossi Koutsi</a>
        <a href="mailto:eelispuro@gmail.com">Ota yhteyttä</a>
        <a href="#" onClick={e => { e.preventDefault(); window.krossiOpenCookieSettings && window.krossiOpenCookieSettings(); }}>Evästeasetukset</a>
      </nav>
      <span>© 2026 Krossi</span>
    </footer>
  );
}

function App() {
  const count = useWaitlistCount();
  return (
    <div className="tl-root">
      <WaitHero count={count} />
      <div className="krossi-root wl-more" style={{ '--paper': '#FFFFFF', '--hscale': 1 }}>
        <Features />
        <Clubs />
        <Maker />
      </div>
      <JoinEnd />
      <SmallFooter />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
