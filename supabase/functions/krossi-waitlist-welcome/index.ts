// krossi-waitlist-welcome — the mails of krossi.app's odotuslista (2026-12-04).
//
//   welcome   "Ui juma! Ylensin sut perustajajäseneksi!" + own invite link, right after joining
//   reminder  "Haluatko pelata tennistä?" three days later, only if nobody has joined with the
//             invite link yet (and only 9–20 Helsinki time); one reminder per address, ever
//
// Never called by a browser for sending: deploy with verify_jwt = false. Sending is triggered by
// public.krossi_dispatch_waitlist_welcome() (the AFTER INSERT trigger on krossi_waitlist and the
// 10-minute pg_cron sweep 'krossi-waitlist-welcome', migration 20261204140644), with the
// x-krossi-cron-key header that public.krossi_cron_key_valid() checks against the Vault secret
// 'krossi_cron_key'. The body never names recipients: the function claims due mails itself
// (krossi_claim_waitlist_mails, at most 60 mails per rolling hour), so whoever adds addresses
// on the landing page can't make it mail anything else, or anyone twice.
//
// The one public door: ?pois=<unsub_token> (GET from the link in the mail, or the
// List-Unsubscribe one-click POST) marks the address unsubscribed. The token is a random uuid.
//
// Body: { "type": "waitlist_welcome" }
//   "testTo": "<address>", "kind": "welcome" | "reminder" | "lot" | "owner"   one example copy, touches no rows
//   "dryRun": true                                          claims nothing, returns what is waiting
//
// Secrets (project-wide, already set for krossi-notify / krossi-reminders):
//   RESEND_API_KEY        Resend API key
//   KROSSI_MAIL_FROM      sender (falls back to KOUTSI_MAIL_FROM, then messages@krossi.app)
//   KROSSI_MAIL_FROM_NAME (default "Krossi")
//   KROSSI_OWNER_EMAIL    where "Uusi jonottaja" goes (default: Krossi's support address)
//
// Lot notice "Sait arvan!" (2026-12-07, the user's wish): when someone joins with a friend's invite
// link, the friend gets one mail saying how many lots they now have and how full the list is
// (the kymppikortti is drawn once the list reaches 100, krossi.app/arvonta §5). Sent in the same
// run as the joiner's welcome, only for welcomes that went out, so a retry never repeats it; a
// burst of friends becomes one mail with the new total. Never after the draw closes (6.1.2027
// 23.59 Helsinki), never to an unsubscribed address.
//
// Owner notice (2026-12-04, the user's wish): every run that sent welcomes also sends ONE short
// mail to the owner naming the new joiners, who invited them and how full the list is. A burst
// of joins becomes one mail, not one each. Never sent for reminders or test copies.
//
// Response: { sent, failed, retry } — a failing mail goes back to the queue (3 tries, then 'failed').
import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
const supabaseServiceRoleKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("Supabase function environment variables are missing.");
}

const APP_ORIGIN = "https://krossi.app";
const HEADER_IMAGE = `${APP_ORIGIN}/krossi/static/mail-perustajajasen.png`;
const UNSUB_BASE = "https://hhybjpgrvlbazbqiaaao.supabase.co/functions/v1/krossi-waitlist-welcome?pois=";
const RESEND_URL = "https://api.resend.com/emails";
const MAX_CRON_KEY_LENGTH = 256;
const MAX_TRIES = 3;
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID_OK = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const admin = createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } });

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

// ── The mails ────────────────────────────────────────────────────────────────
// The user's own words (4.12.2026), lightly tidied. Krossi look: white card, black text, lime button.
type Kind = "welcome" | "reminder";
type Mail = { subject: string; html: string; text: string };

const inviteUrl = (code: string) => `${APP_ORIGIN}/?ref=${encodeURIComponent(code)}`;
const inviteMailto = (code: string) =>
  "mailto:?subject=" + encodeURIComponent("Lähdetään pelaamaan tennistä!") +
  "&body=" + encodeURIComponent(
    `Moi! Liityin Krossin odotuslistalle. Krossi aukeaa Helsingissä 7.1. Liity sinäkin, niin saat Krossin ilmaiseksi ja saadaan kunnon pelit aikaiseksi: ${inviteUrl(code)}`,
  );

const MAILS: Record<Kind, { subject: string; preheader: string; title: string; image: boolean; before: string[]; invite: string[]; after: string[] }> = {
  welcome: {
    subject: "Ui juma, olet Krossin perustajajäsen! 🎾",
    preheader: "Krossi aukeaa Helsingissä 7.1. Kutsu kaveri, ja kun meitä on 100, arvomme kymppikortin halliin!",
    title: "Ui juma!",
    image: true,
    before: [
      "Ylensin sut Krossin perustajajäseneksi. Kiitos, että liityit!",
      "Krossi aukeaa Helsingissä 7.1. Saat sen käyttöösi ilmaiseksi, ja laitan sulle viestin heti, kun pääset pelaamaan.",
    ],
    invite: [
      "Kutsu kaveri mukaan, niin kaverikin saa ilmaisen Krossin. Kaikki voittaa, wuu!",
      "Ja kun listalla on 100 pelaajaa, arvomme kymppikortin sun valitsemaan halliin! 10 pallotuubia arvotaan joka tapauksessa. Jokainen kaveri, joka liittyy sun linkillä, on sulle yksi arpa. Mitä enemmän kutsut, sitä paremmat mahdollisuudet :-)",
    ],
    after: [
      "Palataan asiaan!",
      "Hyviä pelejä, ja parempia pelejä tiedossa ;)",
    ],
  },
  reminder: {
    subject: "Haluatko pelata tennistä? 🎾",
    preheader: "Krossi aukeaa 7.1. Kerätään porukka kasaan, niin saadaan kunnon pelit heti alkuun.",
    title: "Haluatko pelata tennistä?",
    image: false,
    before: [
      "Krossi aukeaa Helsingissä 7.1. Kutsu kaverisi mukaan, niin Krossi ei aukea tyhjänä. Kerätään porukka kasaan, niin saadaan kunnon pelit heti alkuun!",
    ],
    invite: [
      "Jokainen, joka liittyy sun linkillä, saa myös Krossin ilmaiseksi ja on sulle yksi arpa arvontaan. Arvomme 7.1. 10 pallotuubia, ja kun listalla on 100 pelaajaa, myös kymppikortin halliin :-)",
    ],
    after: [
      "Hyviä pelejä!",
    ],
  },
};
const SIGNATURE = "Eelis, Krossi";
const INVITE_LABEL = "Kutsu kaveri mukaan";
const FOOTER = "Arvonnan säännöt: krossi.app/arvonta. Sait tämän viestin, koska tämä osoite liitettiin Krossin odotuslistalle krossi.app-sivulla. Jos et liittynyt itse, voit jättää viestin huomiotta.";
const UNSUB_LABEL = "En halua enää viestejä Krossilta";

type Content = { subject: string; preheader: string; title: string; image: boolean; before: string[]; invite: string[]; after: string[]; lots?: number };

export function renderMail(kind: Kind, inviteCode: string, unsubToken: string): Mail {
  return renderContent(MAILS[kind], inviteCode, unsubToken);
}

export const LOT_GOAL = 100;
export const DRAW_CLOSES = Date.parse("2027-01-06T21:59:59Z"); // 6.1.2027 23.59 Helsinki (krossi.app/arvonta §2)
const lotWord = (n: number) => (n === 1 ? "1 arpa" : `${n} arpaa`);

export function renderLotMail(lots: number, total: number | null, inviteCode: string, unsubToken: string): Mail {
  const goal = total == null
    ? `Kun listalla on ${LOT_GOAL} pelaajaa, arvomme kymppikortin halliin. 10 pallotuubia arvotaan joka tapauksessa.`
    : total >= LOT_GOAL
      ? `Listalla on jo ${total} pelaajaa, joten 7.1. arvomme kymppikortin halliin ja 10 pallotuubia!`
      : `Listalla on nyt ${total}/${LOT_GOAL} pelaajaa. Kun meitä on ${LOT_GOAL}, arvomme kymppikortin halliin. 10 pallotuubia arvotaan joka tapauksessa.`;
  return renderContent({
    subject: lots === 1 ? "Sait arvan! 🎾" : `Sait arvan, nyt sulla on ${lots} arpaa! 🎾`,
    preheader: `Kaveri liittyi Krossiin sun linkillä. Sulla on nyt ${lotWord(lots)} arvonnassa.`,
    title: "Sait arvan!",
    image: false,
    before: [
      "Kaveri liittyi Krossin odotuslistalle sun kutsulinkillä. Kiitos, että kutsuit!",
      `Sulla on nyt ${lotWord(lots)} arvonnassa.`,
    ],
    invite: [
      goal,
      "Kutsu lisää kavereita, niin saat lisää arpoja. Voittajat arvotaan 7.1., kun Krossi aukeaa.",
    ],
    after: ["Hyviä pelejä!"],
    lots,
  }, inviteCode, unsubToken);
}

function renderContent(m: Content, inviteCode: string, unsubToken: string): Mail {
  const link = inviteUrl(inviteCode);
  const unsub = UNSUB_BASE + unsubToken;
  const text = [
    m.title,
    "",
    ...m.before.flatMap((line) => [line, ""]),
    ...m.invite.flatMap((line) => [line, ""]),
    `Sun oma kutsulinkki: ${link}`,
    "",
    ...m.after.flatMap((line) => [line, ""]),
    SIGNATURE,
    "",
    "—",
    FOOTER,
    `${UNSUB_LABEL}: ${unsub}`,
  ].join("\n");

  const p = (line: string, extra = "") =>
    `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#121212${extra}">${escapeHtml(line)}</p>`;

  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(m.subject)}</title></head>
<body style="margin:0;background:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;color:#121212">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(m.preheader)}</div>
  <div style="max-width:520px;margin:0 auto;padding:28px 16px">
    <div style="font-weight:800;font-size:24px;color:#121212;letter-spacing:-0.6px;margin:0 0 18px 4px">Krossi</div>
    <div style="background:#FFFFFF;border-radius:18px;overflow:hidden">
      ${m.image ? `<img src="${HEADER_IMAGE}" width="520" alt="Krossi perustajajäsen" style="display:block;width:100%;max-width:520px;height:auto;border:0;background:#121212">` : ""}
      <div style="padding:26px 24px 28px">
        <h1 style="margin:0 0 14px;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-0.6px;color:#121212">${escapeHtml(m.title)}</h1>
        ${m.lots != null ? `<div style="display:inline-block;background:#121212;color:#CFE414;border-radius:16px;padding:12px 20px;margin:0 0 16px;font-weight:800;font-size:28px;letter-spacing:-0.5px">🎟️ ${escapeHtml(lotWord(m.lots))}</div>` : ""}
        ${m.before.map((line) => p(line)).join("")}
        <div style="background:#F3F8CC;border-radius:14px;padding:18px 18px 20px;margin:6px 0 20px">
          ${m.invite.map((line) => p(line, ";font-weight:600")).join("")}
          <a href="${escapeHtml(inviteMailto(inviteCode))}" style="display:inline-block;background:#CFE414;color:#121212;text-decoration:none;font-weight:800;font-size:16px;padding:14px 28px;border-radius:999px">${escapeHtml(INVITE_LABEL)}</a>
          <p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#121212">Tai jaa oma kutsulinkkisi:<br><a href="${escapeHtml(link)}" style="color:#121212;font-weight:700;word-break:break-all">${escapeHtml(link.replace("https://", ""))}</a></p>
        </div>
        ${m.after.map((line) => p(line)).join("")}
        ${p(SIGNATURE, ";font-weight:700;margin-bottom:0")}
      </div>
    </div>
    <p style="margin:16px 4px 0;font-size:12px;color:#6A6A6A;line-height:1.5">${escapeHtml(FOOTER)}<br><a href="${escapeHtml(unsub)}" style="color:#6A6A6A">${escapeHtml(UNSUB_LABEL)}</a></p>
  </div>
</body></html>`;

  return { subject: m.subject, html, text };
}

async function send(apiKey: string, from: string, to: string, kind: Kind, inviteCode: string, unsubToken: string): Promise<boolean> {
  return sendMail(apiKey, from, to, renderMail(kind, inviteCode, unsubToken), unsubToken);
}

async function sendMail(apiKey: string, from: string, to: string, mail: Mail, unsubToken: string): Promise<boolean> {
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from, to: [to], subject: mail.subject, html: mail.html, text: mail.text,
        headers: { "List-Unsubscribe": `<${UNSUB_BASE}${unsubToken}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      }),
    });
    if (!response.ok) console.error("krossi-waitlist-welcome: send rejected", response.status, await response.text().catch(() => ""));
    return response.ok;
  } catch (error) {
    console.error("krossi-waitlist-welcome: send failed", error);
    return false;
  }
}

// ── Lot notice: "Sait arvan!" ────────────────────────────────────────────────
async function notifyInviters(apiKey: string, from: string, ids: number[]) {
  if (ids.length === 0 || Date.now() > DRAW_CLOSES) return;
  try {
    const { data: rows } = await admin.from("krossi_waitlist").select("ref").in("id", ids);
    const refs = [...new Set(((rows ?? []) as { ref: string | null }[]).map((r) => r.ref).filter((r): r is string => Boolean(r)))];
    if (refs.length === 0) return;
    const { data: inviters } = await admin.from("krossi_waitlist")
      .select("email, invite_code, unsub_token, unsubscribed_at").in("invite_code", refs);
    const due = ((inviters ?? []) as { email: string; invite_code: string; unsub_token: string; unsubscribed_at: string | null }[])
      .filter((i) => !i.unsubscribed_at);
    if (due.length === 0) return;
    const { data: total } = await admin.rpc("krossi_waitlist_count", { city_input: null });
    for (const [index, inviter] of due.entries()) {
      if (index > 0) await pause(550);
      const { count: lots } = await admin.from("krossi_waitlist").select("id", { count: "exact", head: true })
        .eq("ref", inviter.invite_code).lte("created_at", new Date(DRAW_CLOSES).toISOString());
      if (!lots) continue;
      const mail = renderLotMail(lots, typeof total === "number" ? total : null, inviter.invite_code, inviter.unsub_token);
      if (!(await sendMail(apiKey, from, inviter.email, mail, inviter.unsub_token))) {
        console.error("krossi-waitlist-welcome: lot notice not sent"); // the lot itself counts anyway
      }
    }
  } catch (error) {
    console.error("krossi-waitlist-welcome: lot notice failed", error); // never fails the run
  }
}

// ── Owner notice: "Uusi jonottaja" ───────────────────────────────────────────
const OWNER_DEFAULT = "eelispuro@gmail.com"; // = SUPPORT_EMAIL in krossi/web/src/lib/constants.js
const WAITLIST_GOAL = 100;

type Joiner = { email: string; invitedBy: string | null; ref: string | null };

export function renderOwnerMail(joiners: Joiner[], total: number | null): Mail {
  const many = joiners.length > 1;
  const subject = many ? `${joiners.length} uutta jonottajaa Krossiin! 🎾` : "Uusi jonottaja Krossiin! 🎾";
  const line = (j: Joiner) => j.email + (j.invitedBy ? ` (kutsui ${j.invitedBy})` : j.ref ? ` (linkki: ${j.ref})` : "");
  const progress = total === null ? null : total < WAITLIST_GOAL
    ? `Jonossa nyt ${total}, tavoitteeseen ${WAITLIST_GOAL} puuttuu ${WAITLIST_GOAL - total}.`
    : `Jonossa nyt ${total}, tavoite ${WAITLIST_GOAL} täynnä!`;
  const text = [...joiners.map(line), "", ...(progress ? [progress] : [])].join("\n");
  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"></head>
<body style="margin:0;background:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;color:#121212">
  <div style="max-width:520px;margin:0 auto;padding:24px 16px">
    <div style="background:#FFFFFF;border-radius:18px;padding:22px 22px 24px">
      <h1 style="margin:0 0 14px;font-size:24px;line-height:1.15;font-weight:800">${escapeHtml(subject)}</h1>
      ${joiners.map((j) => `<p style="margin:0 0 8px;font-size:16px;line-height:1.5"><b>${escapeHtml(j.email)}</b>${j.invitedBy ? ` <span style="color:#6A6A6A">kutsui ${escapeHtml(j.invitedBy)}</span>` : j.ref ? ` <span style="color:#6A6A6A">linkki: ${escapeHtml(j.ref)}</span>` : ""}</p>`).join("")}
      ${progress ? `<p style="margin:16px 0 0;font-size:16px;font-weight:700;background:#F3F8CC;border-radius:12px;padding:12px 14px">${escapeHtml(progress)}</p>` : ""}
    </div>
  </div>
</body></html>`;
  return { subject, html, text };
}

async function notifyOwner(apiKey: string, from: string, ids: number[]) {
  if (ids.length === 0) return;
  try {
    const { data: rows } = await admin.from("krossi_waitlist").select("id, email, ref").in("id", ids).order("id");
    const refs = [...new Set(((rows ?? []) as { ref: string | null }[]).map((r) => r.ref).filter((r): r is string => Boolean(r)))];
    const { data: inviters } = refs.length
      ? await admin.from("krossi_waitlist").select("email, invite_code").in("invite_code", refs)
      : { data: [] };
    const byCode = new Map(((inviters ?? []) as { email: string; invite_code: string }[]).map((i) => [i.invite_code, i.email]));
    const joiners: Joiner[] = ((rows ?? []) as { email: string; ref: string | null }[])
      .map((r) => ({ email: r.email, ref: r.ref, invitedBy: r.ref ? byCode.get(r.ref) ?? null : null }));
    if (joiners.length === 0) return;
    const { data: total } = await admin.rpc("krossi_waitlist_count", { city_input: null });
    const mail = renderOwnerMail(joiners, typeof total === "number" ? total : null);
    const to = Deno.env.get("KROSSI_OWNER_EMAIL") ?? OWNER_DEFAULT;
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!response.ok) console.error("krossi-waitlist-welcome: owner notice rejected", response.status, await response.text().catch(() => ""));
  } catch (error) {
    console.error("krossi-waitlist-welcome: owner notice failed", error); // never fails the run
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function plain(text: string, status = 200) {
  return new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

Deno.serve(async (request) => {
  // ── "En halua enää viestejä" (link in the mail, or one-click List-Unsubscribe) ──
  const pois = new URL(request.url).searchParams.get("pois");
  if (pois !== null) {
    if (request.method !== "GET" && request.method !== "POST") return plain("", 405);
    if (!UUID_OK.test(pois)) return plain("Linkki ei toimi.", 400);
    const { error } = await admin.rpc("krossi_waitlist_unsubscribe", { token_input: pois.toLowerCase() });
    if (error) {
      console.error("krossi-waitlist-welcome: unsubscribe failed", error);
      return plain("Jokin meni pieleen. Yritä hetken päästä uudelleen.", 500);
    }
    return plain("Selvä! Et saa enää viestejä Krossin odotuslistalta.\n\nPaikkasi listalla pysyy.");
  }

  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const cronKey = request.headers.get("x-krossi-cron-key") ?? "";
  if (!cronKey || cronKey.length > MAX_CRON_KEY_LENGTH) return json({ error: "Unauthorized." }, 401);
  const { data: keyValid, error: keyError } = await admin.rpc("krossi_cron_key_valid", { key_input: cronKey });
  if (keyError) {
    console.error("krossi-waitlist-welcome: could not verify the cron key", keyError);
    return json({ error: "Could not verify caller." }, 500);
  }
  if (keyValid !== true) return json({ error: "Unauthorized." }, 401);

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || body.type !== "waitlist_welcome") return json({ error: "Invalid request." }, 400);

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return json({ error: "RESEND_API_KEY missing." }, 500);
  const fromAddress = Deno.env.get("KROSSI_MAIL_FROM") ?? Deno.env.get("KOUTSI_MAIL_FROM") ?? "messages@krossi.app";
  const from = `${Deno.env.get("KROSSI_MAIL_FROM_NAME") ?? "Krossi"} <${fromAddress}>`;

  if (typeof body.testTo === "string") {
    const to = body.testTo.trim().toLowerCase();
    if (!EMAIL_OK.test(to) || to.length > 254) return json({ error: "Invalid testTo." }, 400);
    if (body.kind === "owner") {
      const mail = renderOwnerMail([{ email: "esimerkki@example.com", ref: "abc123", invitedBy: "kaveri@example.com" }], 23);
      const response = await fetch(RESEND_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
      });
      return json({ test: true, kind: "owner", sent: response.ok ? 1 : 0 });
    }
    if (body.kind === "lot") {
      const ok = await sendMail(apiKey, from, to, renderLotMail(2, 23, "esimerkki", "00000000-0000-0000-0000-000000000000"), "00000000-0000-0000-0000-000000000000");
      return json({ test: true, kind: "lot", sent: ok ? 1 : 0 });
    }
    const kind: Kind = body.kind === "reminder" ? "reminder" : "welcome";
    const ok = await send(apiKey, from, to, kind, "esimerkki", "00000000-0000-0000-0000-000000000000");
    return json({ test: true, kind, sent: ok ? 1 : 0 });
  }

  if (body.dryRun === true) {
    const { count: welcomes } = await admin.from("krossi_waitlist").select("id", { count: "exact", head: true }).eq("welcome_status", "pending");
    const { count: reminders } = await admin.from("krossi_waitlist").select("id", { count: "exact", head: true }).eq("reminder_status", "waiting").eq("welcome_status", "sent");
    return json({ dryRun: true, welcomesPending: welcomes ?? 0, remindersWaiting: reminders ?? 0 });
  }

  const { data: claimed, error: claimError } = await admin.rpc("krossi_claim_waitlist_mails", { max_rows: 20 });
  if (claimError) {
    console.error("krossi-waitlist-welcome: claim failed", claimError);
    return json({ error: "Claim failed." }, 500);
  }

  let sent = 0, failed = 0, retry = 0;
  const welcomed: number[] = [];
  type Row = { id: number; email: string; kind: Kind; invite_code: string; unsub_token: string };
  for (const [index, row] of ((claimed ?? []) as Row[]).entries()) {
    if (index > 0) await pause(550); // Resend: a couple of requests per second
    const col = row.kind === "reminder" ? "reminder" : "welcome";
    if (await send(apiKey, from, row.email, row.kind, row.invite_code, row.unsub_token)) {
      await admin.from("krossi_waitlist").update({ [`${col}_status`]: "sent", [`${col}_sent_at`]: new Date().toISOString() }).eq("id", row.id);
      if (col === "welcome") welcomed.push(row.id);
      sent++;
    } else {
      const { data: current } = await admin.from("krossi_waitlist").select(`${col}_attempts`).eq("id", row.id).maybeSingle();
      const attempts = (current as Record<string, number> | null)?.[`${col}_attempts`] ?? MAX_TRIES;
      const giveUp = attempts >= MAX_TRIES;
      const back = col === "reminder" ? "waiting" : "pending";
      await admin.from("krossi_waitlist").update({ [`${col}_status`]: giveUp ? "failed" : back }).eq("id", row.id);
      if (giveUp) failed++; else retry++;
    }
  }
  await notifyInviters(apiKey, from, welcomed);
  await notifyOwner(apiKey, from, welcomed);
  return json({ sent, failed, retry, owner: welcomed.length > 0 });
});
