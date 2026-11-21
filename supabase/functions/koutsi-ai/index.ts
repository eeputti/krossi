// koutsi-ai — the AI helpers of the simpler Koutsi (koutsi/web/src/app/preview.js), Claude behind one endpoint:
//   POST { task: 'palaute', input: { transcript, players: [{ id, name }], groupName, theme } }
//        → { drafts: [{ studentId | null, kind: 'huomio' | 'laksy', text }], leftover }   (Sanele palaute)
//   POST { task: 'peili', input: domain/mirror.js weekMirrorInput }
//        → { observations: [{ title, text }], tryNext: { title, text } }                  (Viikon peili)
// Always on the coach's tap, always a draft the coach checks; nothing is stored here.
//
// NOT DEPLOYED YET (21.11.2026). Before it goes live:
//   1. the owner adds the secret ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets) and a spend limit in the
//      Anthropic console; nobody else handles the key;
//   2. deploy: `supabase functions deploy koutsi-ai --no-verify-jwt --use-api` (the demo has no user; signed-in
//      coaches are checked here), and KOUTSI_AI_DEMO=1 lets demo.koutsi.krossi.app in without a user;
//   3. flip AI_LIVE in koutsi/web/src/api/ai.js and redeploy the demo.
// Player names go to the model only for Sanele palaute (to match "Matilla" to a player); Viikon peili sends none.
// Real coaches need this in the käsittelysopimus / tietosuojaseloste before it is on for them.
import Anthropic from 'npm:@anthropic-ai/sdk@1.5.0';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const MODEL = 'claude-opus-5-5';
const ORIGINS = ['https://koutsi.krossi.app', 'https://demo.koutsi.krossi.app'];
const DEMO_ORIGIN = 'https://demo.koutsi.krossi.app';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function cors(req: Request) {
  const origin = req.headers.get('Origin') || '';
  return {
    'access-control-allow-origin': ORIGINS.includes(origin) || LOCAL.test(origin) ? origin : ORIGINS[0],
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'Origin',
  };
}
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'content-type': 'application/json' } });
const fail = (req: Request, status: number, code: string, error: string) => json(req, { code, error }, status);

// A light brake per instance (the real cap is the API key's spend limit): 30 calls per 10 minutes per address.
const hits = new Map<string, number[]>();
function tooMany(key: string) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 600_000);
  list.push(now);
  hits.set(key, list);
  return list.length > 30;
}

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);

const PALAUTE_SCHEMA = {
  type: 'object',
  properties: {
    drafts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          studentId: { type: ['string', 'null'], description: 'Pelaajan id listalta, tai null kun viesti on koko ryhmälle.' },
          kind: { type: 'string', enum: ['huomio', 'laksy'] },
          text: { type: 'string' },
        },
        required: ['studentId', 'kind', 'text'],
        additionalProperties: false,
      },
    },
    leftover: { type: ['string', 'null'], description: 'Sanelun osa, joka ei sopinut kenellekään, tai null.' },
  },
  required: ['drafts', 'leftover'],
  additionalProperties: false,
};

const PEILI_SCHEMA = {
  type: 'object',
  properties: {
    observations: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } }, required: ['title', 'text'], additionalProperties: false },
    },
    tryNext: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } }, required: ['title', 'text'], additionalProperties: false },
  },
  required: ['observations', 'tryNext'],
  additionalProperties: false,
};

const PALAUTE_SYSTEM = `Olet tennisvalmentajan apuri Koutsi-sovelluksessa. Valmentaja saneli treenin jälkeen palautetta pelaajilleen puhelimeen, joten tekstissä voi olla puheentunnistuksen virheitä ja välimerkit puuttua.

Tehtäväsi: jaa sanelu pelaajakohtaisiksi viesteiksi.
- Käytä vain annettujen pelaajien id:itä. Tunnista nimet myös taivutettuina (Matilla, Matin, Liisalle). Jos nimi on epäselvä, älä arvaa: laita kohta leftover-kenttään.
- Viesti koko ryhmälle (kaikki, koko ryhmä, jokainen) saa studentId: null.
- kind on "laksy", kun kyse on tehtävästä kotiin tai ennen seuraavaa treeniä; muuten "huomio".
- Kirjoita jokainen viesti suoraan pelaajalle sinä-muodossa, lyhyesti ja ystävällisesti suomeksi. Säilytä valmentajan sisältö ja sävy, älä lisää mitään, mitä hän ei sanonut.
- Yksi pelaaja voi saada sekä huomion että kotiläksyn, mutta yhdistä saman pelaajan samanlaiset kohdat yhdeksi viestiksi.
- Jätä pois terveystiedot (vammat, sairaudet, lääkkeet). Jos sanelussa on sellaista, kirjoita leftover-kenttään vain "Terveystieto jätetty pois.".
- Jos mitään ei jää yli, leftover on null.`;

const PEILI_SYSTEM = `Olet kokenut tennisvalmentajien kouluttaja. Saat valmentajan yhden viikon tiedot ryhmittäin: läsnäolo (osuus 0–1), pelaajien fiilis treenin jälkeen (1–5, keskiarvo tältä viikolta ja kolmelta edelliseltä), pelaajien omat kommentit nimettöminä, toiveet ja viikon teema. Mukana voi olla myös valmentajan oma viikkomuistio.

Kirjoita valmentajalle suomeksi:
- 2–3 havaintoa (title lyhyt, text 1–3 virkettä). Jokaisen pitää perustua annettuihin lukuihin tai kommentteihin: mainitse ryhmä ja luku. Älä keksi mitään, mitä aineistossa ei ole.
- yksi konkreettinen asia kokeiltavaksi ensi viikolla (tryNext), joka liittyy havaintoihin ja jonka voi tehdä yhdessä treenissä.
Ole suora ja käytännöllinen, ei kehuja eikä yleisiä neuvoja. Jos aineistoa on vähän, sano se ja ehdota, miten pelaajilta saa enemmän palautetta. Älä koskaan yritä päätellä, kuka pelaaja kirjoitti minkäkin kommentin.`;

async function ask(client: Anthropic, system: string, user: string, schema: Record<string, unknown>) {
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (res.stop_reason === 'refusal') throw Object.assign(new Error('refusal'), { code: 'refusal' });
  if (res.stop_reason === 'max_tokens') throw Object.assign(new Error('max_tokens'), { code: 'bad_answer' });
  const text = res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('');
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('bad json'), { code: 'bad_answer' }); }
}

/** A signed-in coach (the JWT's user has a koutsi_coaches row), or the demo page when it is allowed. */
async function allowed(req: Request) {
  const origin = req.headers.get('Origin') || '';
  const auth = req.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ') && auth.split('.').length === 3) {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data } = await db.auth.getUser(auth.slice(7));
    if (data?.user) {
      // a coach row's id is the coach's own auth user id
      const { data: coach } = await db.from('koutsi_coaches').select('id').eq('id', data.user.id).is('archived_at', null).maybeSingle();
      if (coach) return true;
    }
  }
  return Deno.env.get('KOUTSI_AI_DEMO') === '1' && (origin === DEMO_ORIGIN || LOCAL.test(origin));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return fail(req, 405, 'method', 'Vain POST.');
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return fail(req, 503, 'no_key', 'Tekoäly ei ole vielä käytössä.');
  if (!(await allowed(req))) return fail(req, 401, 'auth', 'Kirjaudu sisään valmentajana.');
  if (tooMany(req.headers.get('x-forwarded-for') || 'anon')) return fail(req, 429, 'busy', 'Liian monta pyyntöä. Odota hetki.');
  const body = await req.json().catch(() => null) as { task?: string; input?: Record<string, unknown> } | null;
  const input = body?.input || {};
  const client = new Anthropic({ apiKey: key });
  try {
    if (body?.task === 'palaute') {
      const transcript = clip(input.transcript, 6000).trim();
      const players = (Array.isArray(input.players) ? input.players : []).slice(0, 40)
        .map((p: { id?: unknown; name?: unknown }) => ({ id: clip(p?.id, 64), name: clip(p?.name, 80) })).filter((p) => p.id && p.name);
      if (!transcript || !players.length) return fail(req, 400, 'input', 'Sanelu tai pelaajat puuttuvat.');
      const user = `Ryhmä: ${clip(input.groupName, 80) || '(ei ryhmää)'}\nViikon teema: ${clip(input.theme, 120) || '(ei teemaa)'}\nPelaajat:\n${players.map((p) => `- ${p.id}: ${p.name}`).join('\n')}\n\nSanelu:\n"""${transcript}"""`;
      const out = await ask(client, PALAUTE_SYSTEM, user, PALAUTE_SCHEMA);
      const ids = new Set(players.map((p) => p.id));
      const drafts = (out.drafts || []).filter((d: { studentId: string | null; text: string }) => d.text && (d.studentId == null || ids.has(d.studentId)))
        .map((d: { studentId: string | null; kind: string; text: string }) => ({ studentId: d.studentId, kind: d.kind === 'laksy' ? 'laksy' : 'huomio', text: clip(d.text, 2000) }));
      return json(req, { drafts, leftover: out.leftover ? clip(out.leftover, 1000) : null });
    }
    if (body?.task === 'peili') {
      const groups = (Array.isArray(input.groups) ? input.groups : []).slice(0, 20).map((g: Record<string, unknown>) => ({
        name: clip(g.name, 80), level: clip(g.level, 40), theme: clip(g.theme, 120), sessions: Number(g.sessions) || 0,
        attendance: g.attendance == null ? null : Number(g.attendance), moodAverage: g.moodAverage == null ? null : Number(g.moodAverage),
        moodBefore: g.moodBefore == null ? null : Number(g.moodBefore), moodCount: Number(g.moodCount) || 0,
        comments: (Array.isArray(g.comments) ? g.comments : []).slice(0, 12).map((c) => clip(c, 300)),
        wishes: (Array.isArray(g.wishes) ? g.wishes : []).slice(0, 6).map((c) => clip(c, 300)),
      }));
      if (!groups.length) return fail(req, 400, 'input', 'Viikolla ei ollut treenejä.');
      const week = input.week as { year?: number; week?: number } | undefined;
      const user = JSON.stringify({ viikko: week?.week, vuosi: week?.year, valmentajanMuistio: clip(input.coachNote, 1500), ryhmat: groups });
      const out = await ask(client, PEILI_SYSTEM, user, PEILI_SCHEMA);
      return json(req, {
        observations: (out.observations || []).slice(0, 3).map((o: { title: string; text: string }) => ({ title: clip(o.title, 120), text: clip(o.text, 600) })),
        tryNext: out.tryNext ? { title: clip(out.tryNext.title, 120), text: clip(out.tryNext.text, 600) } : null,
      });
    }
    return fail(req, 400, 'task', 'Tuntematon tehtävä.');
  } catch (err) {
    const code = (err as { code?: string }).code || 'offline';
    console.error('koutsi-ai', code, (err as Error).message);
    return fail(req, code === 'refusal' ? 422 : 502, code, 'Tekoäly ei nyt vastannut. Yritä hetken päästä uudelleen.');
  }
});
