// krossi-waitlist-welcome — the mails of krossi.app's odotuslista (2026-12-04).
// 2026-12-07: every mail is built from blocks in mail.ts (logo, hero picture, prizes, X/100 meter,
// invite box, Eelis + phone); replies go to KROSSI_OWNER_EMAIL.
//
//   welcome   "Ui juma! Ylensin sut perustajajäseneksi!" + own invite link, right after joining
//   reminder  "Kenen kanssa sä yleensä pelaat?" three days later, only if nobody has joined with the
//             invite link yet (and only 9–20 Helsinki time); one reminder per address, ever
//   xmas      "Hyvää joulua!" a greeting only, once to everyone, 23.12.2026 10.00 Helsinki for three days
//             (krossi_waitlist_xmas_due(), migration krossi_waitlist_xmas)
//   lastcall  "Hyvää uutta vuotta! Viikko aikaa" once to everyone, from 31.12.2026 10.00 Helsinki until the opening
//             (krossi_waitlist_lastcall_due(), migration krossi_waitlist_lastcall): lots + invite
//             link, or "Tee profiili" for those without a profile
//   win       "Voitit kymppikortin!" / "Voitit pallotuubin!" to each saved arvonta winner, right after the
//             draw or a replacement (krossi_claim_draw_mails, migration krossi_draw_winner_mails)
//   launch    "Krossi on auki!" to everyone, from 7.1.2027 9.00 Helsinki (krossi_waitlist_launched(),
//             migration 20261207172406). After the opening nobody gets a welcome, and a row made
//             after it gets no mail at all; no owner note or lot notice either (launch audit 7.12.,
//             migration krossi_waitlist_after_launch)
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
// Body: { "type": "weekly_report" } (pg_cron 'krossi-weekly-report', Monday 07.00 UTC): last week's report
//   to the owner (report.ts, migration krossi_weekly_report); "testTo" + optional "week" (yyyy-mm-dd) for a copy.
// Body: { "type": "waitlist_welcome" }
//   "testTo": "<address>", "kind": "welcome" | "reminder" | "launch" | "profile_nudge" | "lastcall" | "lastcall_noprofile" | "xmas" | "lot" | "owner" | "win_kymppikortti" | "win_pallotuubi"   one example copy, touches no rows
//   "dryRun": true                                          claims nothing, returns what is waiting
//
// Secrets (project-wide, already set for krossi-notify / krossi-reminders):
//   RESEND_API_KEY        Resend API key
//   KROSSI_MAIL_FROM      sender (falls back to KOUTSI_MAIL_FROM, then messages@krossi.app)
//   KROSSI_MAIL_FROM_NAME (default "Krossi")
//   KROSSI_OWNER_EMAIL    where the owner digest "Krossin päivä" goes (default: Krossi's support address)
//
// Lot notice "Kiitti, että kutsuit!" (2026-12-07 as "Sait arvan!", thanks first since 2026-12-10, the
// user's wish): when someone joins with a friend's invite
// link, the friend gets one mail saying thanks, how many lots they now have and how full the list is
// (the kymppikortti is drawn once the list reaches 100, krossi.app/arvonta §5). Sent in the same
// run as the joiner's welcome, only for welcomes that went out, so a retry never repeats it; a
// burst of friends becomes one mail with the new total. Never after the draw closes (6.1.2027
// 23.59 Helsinki), never to an unsubscribed address.
//
// Owner digest "Krossin päivä" (2026-12-10, the user's wish; before that one "Uusi jonottaja" mail per
// run with welcomes): ONE mail a day to the owner at 22.00 Helsinki (cron krossi-owner-digest, body
// {"type":"owner_digest"}) naming everyone who joined in the last 24 hours, who invited them and how
// full the list is. Sent on empty days too, so a silent day is seen. Ends at the opening.
//
// Daily cap (same day): krossi_claim_waitlist_mails hands out at most 90 mails per Helsinki day (80 for
// everything but welcomes), because Resend's free plan stops at 100 a day and a rejected mail is
// given up after three tries. A big list gets xmas / lastcall / launch over two days, oldest first.
//
// Response: { sent, failed, retry } — a failing mail goes back to the queue (3 tries, then 'failed').
import { createClient } from "npm:@supabase/supabase-js@2";
import { contentFor, escapeHtml, type Kind, lotContent, type Mail, type Prize, renderBlocks, winContent } from "./mail.ts";
import { type Report, renderReportMail } from "./report.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
const supabaseServiceRoleKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("Supabase function environment variables are missing.");
}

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

// The mails themselves (blocks, pictures, texts) live in mail.ts.
export const DRAW_CLOSES = Date.parse("2027-01-06T21:59:59Z"); // 6.1.2027 23.59 Helsinki (krossi.app/arvonta §2)
export const LAUNCH_MAIL_AT = Date.parse("2027-01-07T07:00:00Z"); // = krossi_waitlist_launched()

export function renderMail(kind: Kind, inviteCode: string, unsubToken: string, total: number | null = null, lots = 0, profileToken = ""): Mail {
  return renderBlocks(contentFor(kind, total, lots, profileToken), inviteCode, UNSUB_BASE + unsubToken);
}

// own finished profile = 1 lot + every friend who finished a profile with this ref (SQL, profile plan)
async function lotsOf(inviteCode: string): Promise<number> {
  const { data, error } = await admin.rpc("krossi_waitlist_lots", { code_input: inviteCode });
  if (error) console.error("krossi-waitlist-welcome: lots failed", error);
  return typeof data === "number" ? data : 0;
}

export function renderLotMail(lots: number, total: number | null, inviteCode: string, unsubToken: string): Mail {
  return renderBlocks(lotContent(lots, total), inviteCode, UNSUB_BASE + unsubToken);
}

async function listTotal(): Promise<number | null> {
  const { data } = await admin.rpc("krossi_waitlist_count", { city_input: null });
  return typeof data === "number" ? data : null;
}

// Resend tags (the webhook krossi-resend-webhook reads them to match opens/clicks to a waitlist row).
// Mail kind -> tag value; ASCII letters, numbers, _ and - only.
const TAG_KIND: Record<Kind, string> = {
  welcome: "welcome", reminder: "reminder", profile_nudge: "nudge", xmas: "xmas", lastcall: "lastcall", launch: "launch",
};

async function send(apiKey: string, from: string, to: string, kind: Kind, inviteCode: string, unsubToken: string, total: number | null, profileToken = "", waitlistId: number | null = null): Promise<boolean> {
  const lots = kind === "launch" || kind === "welcome" || kind === "lastcall" ? await lotsOf(inviteCode) : 0;
  const tags = waitlistId === null ? undefined : [
    { name: "waitlist_id", value: String(waitlistId) },
    { name: "kind", value: TAG_KIND[kind] },
  ];
  return sendMail(apiKey, from, to, renderMail(kind, inviteCode, unsubToken, total, lots, profileToken), unsubToken, tags);
}

async function sendMail(apiKey: string, from: string, to: string, mail: Mail, unsubToken: string, tags?: { name: string; value: string }[]): Promise<boolean> {
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from, to: [to], reply_to: [replyTo()], subject: mail.subject, html: mail.html, text: mail.text,
        headers: { "List-Unsubscribe": `<${UNSUB_BASE}${unsubToken}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        ...(tags ? { tags } : {}),
      }),
    });
    if (!response.ok) console.error("krossi-waitlist-welcome: send rejected", response.status, await response.text().catch(() => ""));
    return response.ok;
  } catch (error) {
    console.error("krossi-waitlist-welcome: send failed", error);
    return false;
  }
}

// ── Lot notice: "Kiitti, että kutsuit!" ────────────────────────────────────────────────
async function notifyInviters(apiKey: string, from: string, ids: number[]) {
  if (ids.length === 0 || Date.now() > DRAW_CLOSES || Date.now() >= LAUNCH_MAIL_AT) return;
  try {
    const { data: rows } = await admin.from("krossi_waitlist").select("ref").in("id", ids);
    const refs = [...new Set(((rows ?? []) as { ref: string | null }[]).map((r) => r.ref).filter((r): r is string => Boolean(r)))];
    if (refs.length === 0) return;
    const { data: inviters } = await admin.from("krossi_waitlist")
      .select("email, invite_code, unsub_token, unsubscribed_at").in("invite_code", refs);
    const due = ((inviters ?? []) as { email: string; invite_code: string; unsub_token: string; unsubscribed_at: string | null }[])
      .filter((i) => !i.unsubscribed_at);
    if (due.length === 0) return;
    const total = await listTotal();
    for (const [index, inviter] of due.entries()) {
      if (index > 0) await pause(550);
      const lots = await lotsOf(inviter.invite_code);
      if (!lots) continue;
      const mail = renderLotMail(lots, total, inviter.invite_code, inviter.unsub_token);
      if (!(await sendMail(apiKey, from, inviter.email, mail, inviter.unsub_token))) {
        console.error("krossi-waitlist-welcome: lot notice not sent"); // the lot itself counts anyway
      }
    }
  } catch (error) {
    console.error("krossi-waitlist-welcome: lot notice failed", error); // never fails the run
  }
}

// ── Arvonta winners: "Voitit!" ───────────────────────────────────────────────
export function renderWinMail(prize: Prize, drawnAt: string, inviteCode: string, unsubToken: string): Mail {
  return renderBlocks(winContent(prize, drawnAt), inviteCode, UNSUB_BASE + unsubToken);
}

const NO_TOKEN = "00000000-0000-0000-0000-000000000000";

async function sendWinnerMails(apiKey: string, from: string): Promise<{ sent: number; retry: number; failed: number }> {
  const out = { sent: 0, retry: 0, failed: 0 };
  const { data, error } = await admin.rpc("krossi_claim_draw_mails");
  if (error) {
    console.error("krossi-waitlist-welcome: draw mail claim failed", error);
    return out;
  }
  type Win = { id: number; email: string; prize: Prize; drawn_at: string; unsub_token: string | null; invite_code: string | null };
  for (const [index, w] of ((data ?? []) as Win[]).entries()) {
    if (index > 0) await pause(550);
    const token = w.unsub_token ?? NO_TOKEN;
    if (await sendMail(apiKey, from, w.email, renderWinMail(w.prize, w.drawn_at, w.invite_code ?? "", token), token)) {
      await admin.from("krossi_draw_results").update({ mail_status: "sent", mail_sent_at: new Date().toISOString() }).eq("id", w.id);
      out.sent++;
    } else {
      const { data: cur } = await admin.from("krossi_draw_results").select("mail_attempts").eq("id", w.id).maybeSingle();
      const giveUp = ((cur as { mail_attempts: number } | null)?.mail_attempts ?? MAX_TRIES) >= MAX_TRIES;
      await admin.from("krossi_draw_results").update({ mail_status: giveUp ? "failed" : "pending" }).eq("id", w.id);
      if (giveUp) out.failed++; else out.retry++;
    }
  }
  return out;
}

// ── Owner digest: "Krossin päivä" ────────────────────────────────────────────
const OWNER_DEFAULT = "eelispuro@gmail.com"; // = SUPPORT_EMAIL in krossi/web/src/lib/constants.js
// "vastaa tähän viestiin" (2026-12-07): replies to the player mails reach Eelis.
const replyTo = () => Deno.env.get("KROSSI_OWNER_EMAIL") ?? OWNER_DEFAULT;
const WAITLIST_GOAL = 100;
const DIGEST_HOURS = 24;

type Joiner = { email: string; invitedBy: string | null; ref: string | null; profile: boolean };

export function renderOwnerMail(joiners: Joiner[], total: number | null): Mail {
  const n = joiners.length;
  const subject = n === 0 ? "Krossin päivä: ei uusia jonottajia" : n === 1 ? "Krossin päivä: 1 uusi jonottaja 🎾" : `Krossin päivä: ${n} uutta jonottajaa 🎾`;
  const source = (j: Joiner) => (j.invitedBy ? `kutsui ${j.invitedBy}` : j.ref ? `linkki: ${j.ref}` : "");
  const note = (j: Joiner) => [source(j), j.profile ? "" : "ei profiilia vielä"].filter(Boolean).join(", ");
  const line = (j: Joiner) => j.email + (note(j) ? ` (${note(j)})` : "");
  const progress = total === null ? null : total < WAITLIST_GOAL
    ? `Jonossa nyt ${total}, tavoitteeseen ${WAITLIST_GOAL} puuttuu ${WAITLIST_GOAL - total}.`
    : `Jonossa nyt ${total}, tavoite ${WAITLIST_GOAL} täynnä!`;
  const empty = "Viimeisen vuorokauden aikana ei tullut uusia jonottajia.";
  const text = [...(n === 0 ? [empty] : joiners.map(line)), "", ...(progress ? [progress] : [])].join("\n");
  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"></head>
<body style="margin:0;background:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;color:#121212">
  <div style="max-width:520px;margin:0 auto;padding:24px 16px">
    <div style="background:#FFFFFF;border-radius:18px;padding:22px 22px 24px">
      <h1 style="margin:0 0 14px;font-size:24px;line-height:1.15;font-weight:800">${escapeHtml(subject)}</h1>
      ${n === 0 ? `<p style="margin:0 0 8px;font-size:16px;line-height:1.5">${escapeHtml(empty)}</p>` : ""}
      ${joiners.map((j) => `<p style="margin:0 0 8px;font-size:16px;line-height:1.5"><b>${escapeHtml(j.email)}</b>${note(j) ? ` <span style="color:#6A6A6A">${escapeHtml(note(j))}</span>` : ""}</p>`).join("")}
      ${progress ? `<p style="margin:16px 0 0;font-size:16px;font-weight:700;background:#F3F8CC;border-radius:12px;padding:12px 14px">${escapeHtml(progress)}</p>` : ""}
    </div>
  </div>
</body></html>`;
  return { subject, html, text };
}

// Everyone who joined in the last 24 hours, in one mail; `test` sends the real digest to another address.
async function ownerDigest(apiKey: string, from: string, test: string | null = null) {
  if (Date.now() >= LAUNCH_MAIL_AT) return json({ digest: true, sent: 0, skipped: "launched" }); // the waitlist ends at the opening
  // Fixed hour boundaries (PR 5 review): the cron fires at 20.00.0x UTC, so flooring to the hour makes
  // successive digests cover back-to-back days with no gap between them.
  const until = Math.floor(Date.now() / 3600_000) * 3600_000;
  const since = new Date(until - DIGEST_HOURS * 3600_000).toISOString();
  const { data: rows, error } = await admin.from("krossi_waitlist")
    .select("id, email, ref, profile_done_at").gte("created_at", since).lt("created_at", new Date(until).toISOString()).order("id");
  if (error) {
    console.error("krossi-waitlist-welcome: owner digest failed", error);
    return json({ error: "Digest failed." }, 500);
  }
  type Row = { email: string; ref: string | null; profile_done_at: string | null };
  const refs = [...new Set(((rows ?? []) as Row[]).map((r) => r.ref).filter((r): r is string => Boolean(r)))];
  const { data: inviters } = refs.length
    ? await admin.from("krossi_waitlist").select("email, invite_code").in("invite_code", refs)
    : { data: [] };
  const byCode = new Map(((inviters ?? []) as { email: string; invite_code: string }[]).map((i) => [i.invite_code, i.email]));
  const joiners: Joiner[] = ((rows ?? []) as Row[])
    .map((r) => ({ email: r.email, ref: r.ref, invitedBy: r.ref ? byCode.get(r.ref) ?? null : null, profile: r.profile_done_at !== null }));
  const mail = renderOwnerMail(joiners, await listTotal());
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [test ?? replyTo()], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!response.ok) console.error("krossi-waitlist-welcome: owner digest rejected", response.status, await response.text().catch(() => ""));
  return json({ digest: true, joiners: joiners.length, sent: response.ok ? 1 : 0 });
}

// ── Weekly report: "Krossin viikko" ───────────────────────────────────────────────────
// Monday of the Helsinki week before `now` (the week the report is about), as yyyy-mm-dd.
export function lastWeekStart(now = new Date()): string {
  const helsinki = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Helsinki" }));
  const back = ((helsinki.getDay() + 6) % 7) + 7; // to this Monday, then one week more
  helsinki.setDate(helsinki.getDate() - back);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${helsinki.getFullYear()}-${p(helsinki.getMonth() + 1)}-${p(helsinki.getDate())}`;
}

async function weeklyReport(apiKey: string, from: string, body: Record<string, unknown>) {
  const test = typeof body.testTo === "string" ? body.testTo.trim().toLowerCase() : null;
  if (test !== null && (!EMAIL_OK.test(test) || test.length > 254)) return json({ error: "Invalid testTo." }, 400);
  const week = typeof body.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.week) ? body.week : lastWeekStart();
  const { data, error } = await admin.rpc("krossi_weekly_report_data", { week_start_input: week });
  if (error || !data) {
    console.error("krossi-waitlist-welcome: weekly report failed", error);
    return json({ error: "Report failed." }, 500);
  }
  const mail = renderReportMail(data as Report);
  const to = test ?? replyTo();
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!response.ok) console.error("krossi-waitlist-welcome: weekly report rejected", response.status, await response.text().catch(() => ""));
  return json({ report: true, week, sent: response.ok ? 1 : 0 });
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
    return plain(Date.now() >= LAUNCH_MAIL_AT
      ? "Selvä! Et saa enää näitä viestejä Krossilta."
      : "Selvä! Et saa enää viestejä Krossin odotuslistalta.\n\nPaikkasi listalla pysyy.");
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
  if (!body || (body.type !== "waitlist_welcome" && body.type !== "weekly_report" && body.type !== "owner_digest")) return json({ error: "Invalid request." }, 400);

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return json({ error: "RESEND_API_KEY missing." }, 500);
  const fromAddress = Deno.env.get("KROSSI_MAIL_FROM") ?? Deno.env.get("KOUTSI_MAIL_FROM") ?? "messages@krossi.app";
  const from = `${Deno.env.get("KROSSI_MAIL_FROM_NAME") ?? "Krossi"} <${fromAddress}>`;

  if (body.type === "weekly_report") return weeklyReport(apiKey, from, body);
  if (body.type === "owner_digest") {
    const test = typeof body.testTo === "string" ? body.testTo.trim().toLowerCase() : null;
    if (test !== null && (!EMAIL_OK.test(test) || test.length > 254)) return json({ error: "Invalid testTo." }, 400);
    return ownerDigest(apiKey, from, test);
  }

  if (typeof body.testTo === "string") {
    const to = body.testTo.trim().toLowerCase();
    if (!EMAIL_OK.test(to) || to.length > 254) return json({ error: "Invalid testTo." }, 400);
    if (body.kind === "owner") {
      const mail = renderOwnerMail([
        { email: "esimerkki@example.com", ref: "abc123", invitedBy: "kaveri@example.com", profile: true },
        { email: "toinen@example.com", ref: "meta-uutta", invitedBy: null, profile: false },
      ], await listTotal());
      const response = await fetch(RESEND_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
      });
      return json({ test: true, kind: "owner", sent: response.ok ? 1 : 0 });
    }
    if (body.kind === "lot") {
      const ok = await sendMail(apiKey, from, to, renderLotMail(2, await listTotal(), "esimerkki", "00000000-0000-0000-0000-000000000000"), "00000000-0000-0000-0000-000000000000");
      return json({ test: true, kind: "lot", sent: ok ? 1 : 0 });
    }
    if (body.kind === "win_kymppikortti" || body.kind === "win_pallotuubi") {
      const prize: Prize = body.kind === "win_kymppikortti" ? "kymppikortti" : "pallotuubi";
      const ok = await sendMail(apiKey, from, to, renderWinMail(prize, "2027-01-07T10:00:00Z", "esimerkki", NO_TOKEN), NO_TOKEN);
      return json({ test: true, kind: body.kind, sent: ok ? 1 : 0 });
    }
    if (body.kind === "xmas") {
      const ok = await sendMail(apiKey, from, to, renderMail("xmas", "esimerkki", "00000000-0000-0000-0000-000000000000"), "00000000-0000-0000-0000-000000000000");
      return json({ test: true, kind: "xmas", sent: ok ? 1 : 0 });
    }
    if (body.kind === "lastcall" || body.kind === "lastcall_noprofile") {
      const mail = renderMail("lastcall", "esimerkki", "00000000-0000-0000-0000-000000000000", await listTotal(), body.kind === "lastcall" ? 3 : 0, "00000000-0000-0000-0000-000000000000");
      const ok = await sendMail(apiKey, from, to, mail, "00000000-0000-0000-0000-000000000000");
      return json({ test: true, kind: body.kind, sent: ok ? 1 : 0 });
    }
    const kind: Kind = body.kind === "reminder" ? "reminder" : body.kind === "launch" ? "launch" : body.kind === "profile_nudge" ? "profile_nudge" : "welcome";
    const ok = await send(apiKey, from, to, kind, "esimerkki", "00000000-0000-0000-0000-000000000000", await listTotal(), "00000000-0000-0000-0000-000000000000");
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
  const total = (claimed ?? []).length ? await listTotal() : null;
  const welcomed: number[] = [];
  type Row = { id: number; email: string; kind: Kind; invite_code: string; unsub_token: string; profile_token?: string | null };
  for (const [index, row] of ((claimed ?? []) as Row[]).entries()) {
    if (index > 0) await pause(550); // Resend: a couple of requests per second
    const col = row.kind === "reminder" || row.kind === "launch" || row.kind === "profile_nudge" || row.kind === "lastcall" || row.kind === "xmas" ? row.kind : "welcome";
    // after the opening no welcome goes out (SQL skips them; this guards the moment around 9.00)
    if (col === "welcome" && Date.now() >= LAUNCH_MAIL_AT) {
      await admin.from("krossi_waitlist").update({ welcome_status: "skipped" }).eq("id", row.id);
      continue;
    }
    const kind: Kind = row.kind;
    if (kind === "profile_nudge" && !row.profile_token) { // no link to send: never a broken button
      await admin.from("krossi_waitlist").update({ profile_nudge_status: "skipped" }).eq("id", row.id);
      continue;
    }
    if (kind === "lastcall" && !row.profile_token && (await lotsOf(row.invite_code)) === 0) { // same: no profile link
      await admin.from("krossi_waitlist").update({ lastcall_status: "skipped" }).eq("id", row.id);
      continue;
    }
    if (await send(apiKey, from, row.email, kind, row.invite_code, row.unsub_token, total, row.profile_token ?? "", row.id)) {
      const now = new Date().toISOString();
      await admin.from("krossi_waitlist").update({
        [`${col}_status`]: "sent", [`${col}_sent_at`]: now,
      }).eq("id", row.id);
      if (col === "welcome") welcomed.push(row.id);
      sent++;
    } else {
      const { data: current } = await admin.from("krossi_waitlist").select(`${col}_attempts`).eq("id", row.id).maybeSingle();
      const attempts = (current as Record<string, number> | null)?.[`${col}_attempts`] ?? MAX_TRIES;
      const giveUp = attempts >= MAX_TRIES;
      const back = col === "welcome" ? "pending" : "waiting";
      await admin.from("krossi_waitlist").update({ [`${col}_status`]: giveUp ? "failed" : back }).eq("id", row.id);
      if (giveUp) failed++; else retry++;
    }
  }
  await notifyInviters(apiKey, from, welcomed);
  const winners = await sendWinnerMails(apiKey, from);
  return json({ sent, failed, retry, winners });
});
