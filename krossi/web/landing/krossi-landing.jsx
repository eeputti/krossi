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
function Wordmark({ light = false, size = 23 }) {
  return (
    <span style={{ fontWeight: 800, fontSize: size, letterSpacing: -0.6, color: light ? '#fff' : 'var(--lime)' }}>Krossi</span>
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
  chat: { stroke: 'M4 5.5h16v10.5H9.5L5 19.5V16H4z' },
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
  { label: 'Mitä', chips: ['Kaksinpeli', 'Nelinpeli', 'Pallottelu'], on: 0 },
  { label: 'Milloin', chips: ['Tänään', 'Huomenna', 'La'], on: 1 },
  { label: 'Missä', chips: ['Sisällä', 'Ulkona', 'Missä vain'], on: 0 },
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
            <span className="mini-label">{row.label}</span>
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
        <span className="mini-share"><WhatsAppGlyph size={16} />Jaa linkki WhatsAppiin</span>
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
            <span className="mini-league-title">Lahti, keskitaso</span>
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
function CoachBanner() {
  const [dismissed, setDismissed] = React.useState(false);
  if (dismissed) return null;
  return (
    <div className="coach-banner">
      <span>Oletko valmentaja tai valmennettava?<br /><a href="https://koutsi.krossi.app">Siirry Krossi Koutsiin →</a></span>
      <button type="button" className="coach-banner-close" onClick={() => setDismissed(true)} aria-label="Sulje ilmoitus">×</button>
    </div>
  );
}

function Nav() {
  return (
    <div className="nav-wrap">
      <header className="nav-pill">
        <a href="#top" className="nav-logo"><Wordmark size={21} /></a>
        <nav className="nav-links">
          <a href="#ominaisuudet">Ominaisuudet</a>
          <a href="#avaus">Avaus 7.1.</a>
          <a href="https://koutsi.krossi.app">Valmentajille</a>
        </nav>
        <a href="/pelaa" className="btn-dark btn-sm" style={{ padding: '10px 18px', fontSize: 14 }}>Liity jonoon</a>
      </header>
    </div>
  );
}

// The launch queue: Krossi opens in Helsinki on 7.1.2027 (krossi/web/src/lib/constants.js LAUNCH_AT).
// The counter is krossi_waitlist_count() — numbers only, callable without an account.
const WAITLIST_GOAL = 100;
const SHOW_COUNT_FROM = 20; // a public "1 / 100" looks empty: the counter appears once the queue has some people
const COUNT_URL = 'https://hhybjpgrvlbazbqiaaao.supabase.co/rest/v1/rpc/krossi_waitlist_count';
const ANON_KEY = 'sb_publishable_IKLRGbstMLfxKeXwBTavSA_UVYyMgTL';

function useWaitlistCount() {
  const [count, setCount] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    fetch(COUNT_URL, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ city_input: 'Helsinki' }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((n) => { if (alive && typeof n === 'number' && Number.isFinite(n) && n >= SHOW_COUNT_FROM) setCount(n); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return count;
}

function WaitCounter({ count }) {
  if (count == null) return null;
  const pct = Math.max(3, Math.min(100, Math.round((count / WAITLIST_GOAL) * 100)));
  return (
    <div className="wait-counter" aria-label={`${count} / ${WAITLIST_GOAL} helsinkiläistä jonossa`}>
      <div className="wait-counter-top"><strong>{count}</strong><span>/ {WAITLIST_GOAL} helsinkiläistä jonossa</span></div>
      <div className="wait-counter-bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function Hero({ t, count }) {
  return (
    <section className="hero" id="lataa">
        <div className="hero-copy">
          <span className="hero-badge"><span className="hero-badge-tag">Avaus</span>Helsingissä torstaina 7.1.2027</span>
          <h1 className="hero-title">
            Löydä tennisseuraa<br />
            {t.highlight ? <span className="hl">Helsingistä.</span> : <span>Helsingistä.</span>}
          </h1>
          <p className="hero-sub">Krossi yhdistää oman tasoisesi pelaajat ja peli on sovittu muutamalla napautuksella. Liity jonoon nyt, niin pääset pelaamaan heti avauspäivänä.</p>
          <div className="hero-cta">
            <a href="/pelaa" className="btn-lime btn-lg">Liity jonoon</a>
          </div>
          <WaitCounter count={count} />
          <ul className="hero-points">
            <li><LandIcon name="check" size={15} />Ilmainen perustajajäsenille</li>
            <li><LandIcon name="check" size={15} />Puhelimella ja koneella</li>
          </ul>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <img className="hero-photo" src="assets/savikentta-mailat.jpg" alt="" width="894" height="894" loading="lazy" />
        </div>
    </section>
  );
}

const FEATURES = [
  {
    n: '01', side: 'left', kind: 'shot', title: 'Löydä pelikavereita',
    body: 'Selaa lähialueen pelaajia ja löydä oman tasoisesi peliseura. Pelaa nyt -merkki kertoo, kuka lähtisi kentälle heti.',
    media: <FeatureShot src="assets/loyda-pelikavereita.png" sticker="Pelaa nyt" stickerIcon="bolt" />,
  },
  {
    n: '02', side: 'right', kind: 'ui', title: 'Pelataanko?',
    body: 'Peli sovittu kolmella napautuksella: mitä, milloin ja missä. Lisätiedot lisäät, jos haluat — ja linkin jaat suoraan WhatsAppiin.',
    media: <CreateGameMini />,
  },
  {
    n: '03', side: 'left', kind: 'shot', title: 'Pelikaverit ja viestit',
    body: 'Pelikaverit pysyvät tallessa ja juttu luistaa suoraan Krossissa. Lähetä pelipyyntö ja sopikaa loput chatissa.',
    media: <FeatureShot src="assets/sovi-pelit-helposti.png" />,
  },
  {
    n: '04', side: 'right', kind: 'ui', title: 'Putket, merkit ja koosteet',
    body: 'Pidä viikkoputki käynnissä, kerää kaikki 26 merkkiä ja katso kuun lopussa kooste peleistäsi, voitoistasi ja pelikavereistasi.',
    media: <StreakMini />,
  },
  {
    n: '05', side: 'left', kind: 'ui', title: 'Liigat',
    body: 'Pelaa oman tasosi lohkossa koko kauden. Kun vastustaja vahvistaa tuloksen, sarjataulukko päivittyy itsestään.',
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

const LAUNCH_STEPS = [
  { n: '1', title: 'Liity jonoon', text: 'Tee tili ja kerro tasosi, kotikenttäsi ja milloin pelaat. Vie pari minuuttia.' },
  { n: '2', title: 'Kutsu kaverit', text: 'Mitä enemmän pelaajia avauspäivänä, sitä helpommin löydät oman tasoisesi pelikaverin.' },
  { n: '3', title: 'Pelaa 7.1. alkaen', text: 'Saat sähköpostin, kun Krossi aukeaa. Profiilisi on valmis, joten sopivat pelaajat näkyvät heti.' },
];

function Launch({ count }) {
  return (
    <section className="trust trust-light" id="avaus">
      <div className="trust-inner">
        <span className="eyebrow eyebrow-light"><span className="ball-dot" /> Avaus torstaina 7.1.2027</span>
        <h2>Ensin Helsinki.<br />Perustajat pelaavat ilmaiseksi.</h2>
        <p>Krossi avataan kaupunki kerrallaan, jotta jokainen löytää peliseuraa heti ensimmäisellä viikolla. Kaikki ennen avausta jonoon liittyneet ovat perustajajäseniä ja käyttävät Krossia ilmaiseksi.</p>
        <ol className="launch-steps">
          {LAUNCH_STEPS.map((step) => (
            <li key={step.n}><span className="launch-step-n">{step.n}</span><div><b>{step.title}</b><span>{step.text}</span></div></li>
          ))}
        </ol>
        <WaitCounter count={count} />
        <a href="/pelaa" className="btn-lime btn-lg">Liity jonoon</a>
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

function ClosingCTA() {
  return (
    <section className="closing" id="kentalle">
      <div className="closing-photo">
        <div className="closing-inner">
          <h2>Nähdään kentällä 7.1.!</h2>
          <p>Löydä. Valitse. Sovi. Pelaa.</p>
          <a href="/pelaa" className="btn-lime btn-lg">Liity jonoon</a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Wordmark size={26} />
        <p className="footer-tag">Löydä uusia tenniskavereita.</p>
        <div className="footer-links">
          <a href="mailto:eelispuro@gmail.com">eelispuro@gmail.com</a>
          <span>Suomi</span>
          <a href="#" onClick={e => { e.preventDefault(); window.krossiOpenCookieSettings && window.krossiOpenCookieSettings(); }}>Evästeasetukset</a>
        </div>
        <div className="footer-base">© 2026 Krossi – Tennistä lähellä sinua</div>
      </div>
    </footer>
  );
}

// ── Tinder-style launch page (2026-12-04) ─────────────────
// One full-screen photo, one big line, one button. Then three short steps, the founder offer and a
// small footer. Everything points to /pelaa (sign up = place in the queue).
const STEPS = [
  { n: '1', title: 'Kerro tasosi', text: 'Taso, kotikenttä ja milloin ehdit pelata. Vie pari minuuttia.' },
  { n: '2', title: 'Löydä oma tasoisesi', text: 'Krossi näyttää pelaajat, joiden kanssa peli on tasainen ja hauska.' },
  { n: '3', title: 'Sovi peli', text: 'Pelataanko? Aika ja paikka muutamalla napautuksella, loput chatissa.' },
];

function TopBar() {
  return (
    <header className="tl-top">
      <a href="#top" className="tl-logo"><Wordmark size={26} /></a>
      <a href="/pelaa" className="tl-login">Kirjaudu</a>
    </header>
  );
}

function BigHero({ count }) {
  return (
    <section className="tl-hero" id="top">
      <div className="tl-hero-shade" />
      <TopBar />
      <div className="tl-hero-body">
        <span className="tl-kicker">Helsinki, avaus to 7.1.2027</span>
        <h1 className="tl-title">Pelataanko?</h1>
        <p className="tl-sub">Löydä oman tasoisesi tennisseura. Perustajajäsenet pelaavat ilmaiseksi.</p>
        <a href="/pelaa" className="tl-cta">Liity jonoon</a>
        {count != null && (
          <div className="tl-count">
            <div className="tl-count-bar"><span style={{ width: `${Math.max(3, Math.min(100, Math.round((count / WAITLIST_GOAL) * 100)))}%` }} /></div>
            <span><b>{count}</b> / {WAITLIST_GOAL} helsinkiläistä jonossa</span>
          </div>
        )}
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="tl-steps">
      <h2 className="tl-h2">Vähemmän viestittelyä,<br />enemmän pelejä.</h2>
      <ol className="tl-step-list">
        {STEPS.map((st) => (
          <li key={st.n}><span className="tl-step-n">{st.n}</span><h3>{st.title}</h3><p>{st.text}</p></li>
        ))}
      </ol>
    </section>
  );
}

function Founders({ count }) {
  return (
    <section className="tl-founders">
      <h2 className="tl-h2">Ensin Helsinki.</h2>
      <p>Krossi avataan kaupunki kerrallaan, jotta jokainen löytää peliseuraa heti ensimmäisellä viikolla. Kaikki ennen 7.1. jonoon liittyneet ovat perustajajäseniä ja pelaavat ilmaiseksi.</p>
      <a href="/pelaa" className="tl-cta tl-cta-dark">Liity jonoon</a>
      {count != null && <span className="tl-founders-count">{count} / {WAITLIST_GOAL} mukana</span>}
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
      <BigHero count={count} />
      <HowItWorks />
      <Founders count={count} />
      <SmallFooter />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
