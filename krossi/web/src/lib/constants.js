// constants.js — domain vocabulary shared by the data layer, the demo and the screens.
// Values are the strings stored in the database; labels are what the UI shows.

// The build can point a dev bundle at a local Supabase (KROSSI_SUPABASE_URL / _ANON_KEY);
// production builds leave both empty and use the real project.
export const SUPABASE_URL = process.env.KROSSI_SUPABASE_URL || 'https://hhybjpgrvlbazbqiaaao.supabase.co';
export const SUPABASE_ANON_KEY = process.env.KROSSI_SUPABASE_ANON_KEY || 'sb_publishable_IKLRGbstMLfxKeXwBTavSA_UVYyMgTL';
export const APP_ORIGIN = 'https://krossi.app';
export const PRICE_LABEL = '8,99 €';
export const INSTAGRAM_URL = 'https://www.instagram.com/krossi.app/';
export const SUPPORT_EMAIL = 'eelispuro@gmail.com';

// Launch (2026-12-04): Krossi is free and only finds tennis company — no court booking, no paywall.
// Until LAUNCH_AT the app is locked: a finished profile is a place in the queue (WaitlistScreen),
// admins and the demo get in. Court booking stays in the code for later (BOOKING_ON).
export const LAUNCH_AT = '2027-01-07T07:00:00+02:00';
export const LAUNCH_LABEL = 'torstaina 7.1.2027';
export const LAUNCH_CITY = 'Helsinki';
export const WAITLIST_GOAL = 100;
export const PAYWALL_ON = false;
export const BOOKING_ON = false;
export const isLaunched = (now = Date.now()) => now >= Date.parse(LAUNCH_AT);

export const CITIES = ['Lahti', 'Turku', 'Helsinki', 'Tampere', 'Oulu', 'Jyväskylä', 'Pori', 'Kuopio', 'Rovaniemi', 'Mikkeli'];
// City pickers after the opening: the launch city first (CITIES itself keeps its order, its [0] is a fallback elsewhere).
export const CITIES_LAUNCH_FIRST = [LAUNCH_CITY, ...CITIES.filter((c) => c !== LAUNCH_CITY)];
// The krossi.app arvonta is drawn on the opening day; Koti shows my lots until the end of 14.1.
export const DRAW_DAY_END = '2027-01-08T00:00:00+02:00';
export const DRAW_CARD_UNTIL = '2027-01-15T00:00:00+02:00';

// Kaupunkien keskipisteet: kartan oletuskeskitys ja etäisyyksien varakoordinaatti.
export const CITY_CENTERS = {
  Lahti: [60.982628, 25.661342], Turku: [60.451593, 22.266999], Helsinki: [60.166620, 24.943541],
  Tampere: [61.497799, 23.761634], Oulu: [65.011791, 25.470197], Jyväskylä: [62.241672, 25.749581],
  Pori: [61.486613, 21.797207], Kuopio: [62.892463, 27.678360], Rovaniemi: [66.502554, 25.730391],
  Mikkeli: [61.687782, 27.273192],
};

export const INDOOR_VENUES = [
  { name: 'Janus Areena', city: 'Lahti', lat: 61.0015881, lng: 25.6970796 },
  { name: 'Kispi Areena', city: 'Lahti', lat: 60.9891361, lng: 25.6520164 },
  { name: 'Jarkko Nieminen Areena', city: 'Turku', lat: 60.4804130, lng: 22.2625180 },
  { name: 'Bo Arena', city: 'Turku', lat: 60.4136855, lng: 22.3554531 },
  // Osoite Kisakatu 2, Raisio (Kerttulan kaupunginosa)
  { name: 'Kerttulantenniskeskus', city: 'Turku', lat: 60.4935085, lng: 22.1581324 },
  // 'Helsinki' = koko pääkaupunkiseutu (Espoo, Vantaa mukana). Hallit: palvelukartta (api.hel.fi,
  // palvelu 699 "tennishallit"), haettu 4.12.2026. Isoimmat ensin, Otaniemeä lähimmät heti perään.
  { name: 'Talin Tenniskeskus', city: 'Helsinki', area: 'Helsinki', district: 'Pitäjänmäki', lat: 60.2124736, lng: 24.8743292 },
  { name: 'Smash Center', city: 'Helsinki', area: 'Helsinki', district: 'Myllypuro', lat: 60.2097326, lng: 25.0680185 },
  { name: 'Tapiolan tenniskeskus', city: 'Helsinki', area: 'Espoo', district: 'Tapiola', lat: 60.172424, lng: 24.801111 },
  { name: 'Esport Center', city: 'Helsinki', area: 'Espoo', district: 'Mankkaa', lat: 60.17541, lng: 24.78198 },
  { name: 'Taivallahden tenniskeskus', city: 'Helsinki', area: 'Helsinki', district: 'Etu-Töölö', lat: 60.17501, lng: 24.913914 },
  { name: 'Meilahden liikuntakeskus', city: 'Helsinki', area: 'Helsinki', district: 'Meilahti', lat: 60.190292, lng: 24.897106 },
  { name: 'Outshine Center', city: 'Helsinki', area: 'Helsinki', district: 'Kulosaari', lat: 60.1866, lng: 25.000381 },
  { name: 'Kulosaaren tenniskupla (GVLK)', city: 'Helsinki', area: 'Helsinki', district: 'Kulosaari', lat: 60.181812, lng: 25.013548 },
  { name: 'Laajasalon tenniskeskus', city: 'Helsinki', area: 'Helsinki', district: 'Laajasalo', lat: 60.174652, lng: 25.056889 },
  { name: 'Helsingin Mailapelikeskus', city: 'Helsinki', area: 'Helsinki', district: 'Tapulikaupunki', lat: 60.27098, lng: 25.032627 },
  { name: 'Varma Tennisklubi', city: 'Helsinki', area: 'Helsinki', district: 'Pitäjänmäki', lat: 60.236565, lng: 24.863253 },
  { name: 'Olarin tennishalli', city: 'Helsinki', area: 'Espoo', district: 'Olari', lat: 60.18032, lng: 24.733463 },
  { name: 'Laaksolahden tenniskeskus', city: 'Helsinki', area: 'Espoo', district: 'Laaksolahti', lat: 60.246403, lng: 24.745087 },
  { name: 'Martinmäen tenniskeskus', city: 'Helsinki', area: 'Espoo', district: 'Kivenlahti', lat: 60.157867, lng: 24.6788 },
  { name: 'Targa Arena', city: 'Helsinki', area: 'Espoo', district: 'Espoon keskus', lat: 60.206436, lng: 24.712368 },
  { name: 'Rajakylän tenniskeskus', city: 'Helsinki', area: 'Vantaa', district: 'Rajakylä', lat: 60.252617, lng: 25.106936 },
  { name: 'Variston tenniskeskus', city: 'Helsinki', area: 'Vantaa', district: 'Varisto', lat: 60.274765, lng: 24.817322 },
  { name: 'Hiekkaharjun tenniskeskus', city: 'Helsinki', area: 'Vantaa', district: 'Hiekkaharju', lat: 60.303806, lng: 25.052519 },
  // Avautuu Jätkäsaareen — tarkennettu kaupunginosan tasolle, päivitä kun osoite tiedossa
  { name: 'Tennis Tower Helsinki', city: 'Helsinki', area: 'Helsinki', district: 'Jätkäsaari', lat: 60.1570639, lng: 24.9116552 },
  { name: 'Tampereen Tenniskeskus', city: 'Tampere', lat: 61.5088389, lng: 23.8447696 },
  // Liikuntakeskus Hukka, Isokatu 99, Oulu
  { name: 'Oulun Tenniskeskus', city: 'Oulu', lat: 65.0005813, lng: 25.4576478 },
  { name: 'Jyväskylän Tenniskeskus', city: 'Jyväskylä', lat: 62.2469898, lng: 25.6805365 },
  // Porin Tennishalli, Metsämiehenkatu 6, Pori
  { name: 'Porin Tenniskeskus', city: 'Pori', lat: 61.4737694, lng: 21.7710034 },
  { name: 'Kuopion Tenniskeskus', city: 'Kuopio', lat: 62.8675381, lng: 27.6371164 },
];

export const SKILL_LEVELS = [
  { value: 'aloittelija', label: 'Aloittelija', short: 'Aloittelija', desc: 'Juuri aloittamassa tai pelannut vasta muutaman kerran.' },
  { value: 'keskitaso', label: 'Keskitaso', short: 'Keskitaso', desc: 'Perusliikkeet hallussa ja pisteet pysyvät käynnissä.' },
  { value: 'edistynyt', label: 'Edistynyt', short: 'Edistynyt', desc: 'Pelaat säännöllisesti ja hallitset taktiikkaa ja eri lyöntejä.' },
  { value: 'kilpapelaaja', label: 'Kilpapelaaja', short: 'Kilpa', desc: 'Pelaat tai olet pelannut kilpaa, ja sinulla on kilpailuluokka.' },
];
export const SKILL_ORDER = SKILL_LEVELS.map((s) => s.value);
export const COMPETITION_CLASSES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3', 'E1', 'E2', 'E3'];

// Stored in tennis_preferences.play_style as a ", "-joined list (validated by is_valid_play_style_list).
export const PLAY_STYLES = [
  { value: 'pallottelu', label: 'Pallottelu' },
  { value: 'treenit', label: 'Treenit' },
  { value: 'matsit', label: 'Matsit' },
  { value: 'kaksinpeli', label: 'Kaksinpeli' },
  { value: 'nelinpeli', label: 'Nelinpeli' },
  { value: 'kaikki käy', label: 'Kaikki käy' },
];

export const MATCH_TYPES = [
  { value: 'kaksinpeli', label: 'Kaksinpeli', players: 2, desc: '1 vs 1' },
  { value: 'nelinpeli', label: 'Nelinpeli', players: 4, desc: '2 vs 2' },
  { value: 'pallottelu', label: 'Pallottelu', players: 2, desc: 'Rento lyöntiharjoitus' },
];
export const LOCATION_TYPES = [
  { value: 'sisätennis', label: 'Sisällä' },
  { value: 'ulkotennis', label: 'Ulkona' },
  { value: 'missä vain', label: 'Missä vain' },
];
export const COURT_SURFACES = [
  { value: 'kova', label: 'Kova' },
  { value: 'massa', label: 'Massa' },
  { value: 'nurmi', label: 'Nurmi' },
  { value: 'asfaltti', label: 'Asfaltti' },
];
export const GENDERS = [
  { value: 'mies', label: 'Mies' },
  { value: 'nainen', label: 'Nainen' },
];
export const HANDEDNESS = [
  { value: 'oikeakätinen', label: 'Oikeakätinen' },
  { value: 'vasenkätinen', label: 'Vasenkätinen' },
];
export const BACKHAND_TYPES = [
  { value: 'yhden käden', label: 'Yhden käden rysty' },
  { value: 'kahden käden', label: 'Kahden käden rysty' },
];
export const AGE_RANGES = [
  { value: 'alle20', label: 'Alle 20' },
  { value: '20-30', label: '20–30' },
  { value: '30-40', label: '30–40' },
  { value: '40-50', label: '40–50' },
  { value: '50-60', label: '50–60' },
  { value: '60+', label: '60+' },
];
export const AVAILABILITY_SLOTS = [
  { value: 'aamuvirkku', label: 'Aamuvirkku', time: '6–9' },
  { value: 'arkiaamut', label: 'Arkiaamut', time: '9–12' },
  { value: 'arkipäivät', label: 'Arkipäivät', time: '12–15' },
  { value: 'arki-iltapäivät', label: 'Arki-iltapäivät', time: '15–18' },
  { value: 'arki-illat', label: 'Arki-illat', time: '19–22' },
  { value: 'viikonloppuaamut', label: 'Viikonloppuaamut', time: '9–12' },
  { value: 'viikonloppupäivät', label: 'Viikonloppupäivät', time: '12–15' },
  { value: 'viikonloppuiltapäivät', label: 'Viikonloppuiltapäivät', time: '15–18' },
  { value: 'viikonloppuillat', label: 'Viikonloppuillat', time: '19–22' },
  { value: 'joustavasti', label: 'Joustavasti', time: '' },
];

// Haaste vanhenee feedistä tämän jälkeen sovitusta ajankohdasta; "aika avoin" -haasteet 48 h luonnista.
export const GAME_DURATION_HOURS = 3;
export const OPEN_GAME_TTL_HOURS = 48;

// Quick-create time windows for "Pelataanko?" — start hour of each window.
export const QUICK_TIME_WINDOWS = [
  { value: 'aamu', label: 'Aamu', hint: 'klo 7–10', hour: 8 },
  { value: 'paiva', label: 'Päivä', hint: 'klo 11–15', hour: 12 },
  { value: 'ilta-pv', label: 'Iltapäivä', hint: 'klo 15–18', hour: 16 },
  { value: 'ilta', label: 'Ilta', hint: 'klo 18–22', hour: 19 },
];

export const labelOf = (list, value) => list.find((x) => x.value === value)?.label ?? (value || '');
