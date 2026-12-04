// krossi-waitlist-welcome — the welcome e-mail for krossi.app's odotuslista (2026-12-04).
//
// "Ui juma! Ylensin sut perustajajäseneksi!" — one mail per address, ever.
//
// Never called by a browser: deploy with verify_jwt = false. It is called by
// public.krossi_dispatch_waitlist_welcome() (the AFTER INSERT trigger on krossi_waitlist and the
// 10-minute pg_cron sweep 'krossi-waitlist-welcome', migration 20261204103000), with the
// x-krossi-cron-key header that public.krossi_cron_key_valid() checks against the Vault secret
// 'krossi_cron_key'. The body never names recipients: the function claims pending rows itself
// (krossi_claim_waitlist_welcomes, at most 60 mails per rolling hour), so whoever adds addresses
// on the landing page can't make it mail anything else, or anyone twice.
//
// Body: { "type": "waitlist_welcome" }
//   "testTo": "<address>"  sends one copy of the mail to that address and touches no rows
//   "dryRun": true          claims nothing, sends nothing, returns how many are pending
//
// Secrets (project-wide, already set for krossi-notify / krossi-reminders):
//   RESEND_API_KEY        Resend API key
//   KROSSI_MAIL_FROM      sender (falls back to KOUTSI_MAIL_FROM, then messages@krossi.app)
//   KROSSI_MAIL_FROM_NAME (default "Krossi")
//
// Response: { sent, failed, retry } — a failing address goes back to 'pending' (3 tries, then 'failed').
import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
const supabaseServiceRoleKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("Supabase function environment variables are missing.");
}

const APP_ORIGIN = "https://krossi.app";
const HEADER_IMAGE = `${APP_ORIGIN}/krossi/static/mail-perustajajasen.png`;
const INVITE_URL = `${APP_ORIGIN}/?ref=tervetuloviesti`;
const RESEND_URL = "https://api.resend.com/emails";
const MAX_CRON_KEY_LENGTH = 256;
const MAX_TRIES = 3;
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const admin = createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } });

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

// ── The mail ─────────────────────────────────────────────────────────────────
// The user's own words (4.12.2026), lightly tidied. Krossi look: white card, black text, lime button.
const SUBJECT = "Ui juma, olet Krossin perustajajäsen! 🎾";
const PREHEADER = "Kiitos, että liityit Krossin odotuslistalle.";
const LINES = [
  "Ylensin sut Krossin perustajajäseneksi. Kiitos, että liityit!",
  "Saat Krossin käyttöösi ilmaiseksi, kun odotuslista on täynnä.",
  "Palataan asiaan!",
  "Hyviä pelejä, ja parempia pelejä tiedossa ;)",
];
const SIGNATURE = "Eelis, Krossi";
const INVITE_LINE = "Mitä useampi kaverisi liittyy, sitä nopeammin lista täyttyy.";
const INVITE_LABEL = "Kutsu kaveri mukaan";
const FOOTER = "Sait tämän viestin, koska tämä osoite liitettiin Krossin odotuslistalle krossi.app-sivulla. Jos et liittynyt itse, voit jättää viestin huomiotta.";

export function renderWelcome(): { subject: string; html: string; text: string } {
  const text = [
    "Ui juma!",
    "",
    ...LINES.flatMap((line) => [line, ""]),
    SIGNATURE,
    "",
    `${INVITE_LINE} ${INVITE_LABEL}: ${INVITE_URL}`,
    "",
    "—",
    FOOTER,
  ].join("\n");

  const p = (line: string, extra = "") =>
    `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#121212${extra}">${escapeHtml(line)}</p>`;

  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(SUBJECT)}</title></head>
<body style="margin:0;background:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;color:#121212">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(PREHEADER)}</div>
  <div style="max-width:520px;margin:0 auto;padding:28px 16px">
    <div style="font-weight:800;font-size:24px;color:#121212;letter-spacing:-0.6px;margin:0 0 18px 4px">Krossi</div>
    <div style="background:#FFFFFF;border-radius:18px;overflow:hidden">
      <img src="${HEADER_IMAGE}" width="520" alt="Krossi perustajajäsen" style="display:block;width:100%;max-width:520px;height:auto;border:0;background:#121212">
      <div style="padding:26px 24px 28px">
        <h1 style="margin:0 0 14px;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-0.6px;color:#121212">Ui juma!</h1>
        ${LINES.map((line) => p(line)).join("")}
        ${p(SIGNATURE, ";font-weight:700;margin-bottom:24px")}
        <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#6A6A6A">${escapeHtml(INVITE_LINE)}</p>
        <a href="${INVITE_URL}" style="display:inline-block;background:#CFE414;color:#121212;text-decoration:none;font-weight:800;font-size:16px;padding:14px 28px;border-radius:999px">${escapeHtml(INVITE_LABEL)}</a>
      </div>
    </div>
    <p style="margin:16px 4px 0;font-size:12px;color:#6A6A6A;line-height:1.5">${escapeHtml(FOOTER)}</p>
  </div>
</body></html>`;

  return { subject: SUBJECT, html, text };
}

async function send(apiKey: string, from: string, to: string): Promise<boolean> {
  const mail = renderWelcome();
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!response.ok) console.error("krossi-waitlist-welcome: send rejected", response.status, await response.text().catch(() => ""));
    return response.ok;
  } catch (error) {
    console.error("krossi-waitlist-welcome: send failed", error);
    return false;
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

Deno.serve(async (request) => {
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
    return json({ test: true, sent: (await send(apiKey, from, to)) ? 1 : 0 });
  }

  if (body.dryRun === true) {
    const { count } = await admin.from("krossi_waitlist").select("id", { count: "exact", head: true }).eq("welcome_status", "pending");
    return json({ dryRun: true, pending: count ?? 0 });
  }

  const { data: claimed, error: claimError } = await admin.rpc("krossi_claim_waitlist_welcomes", { max_rows: 20 });
  if (claimError) {
    console.error("krossi-waitlist-welcome: claim failed", claimError);
    return json({ error: "Claim failed." }, 500);
  }

  let sent = 0, failed = 0, retry = 0;
  for (const [index, row] of ((claimed ?? []) as { id: number; email: string }[]).entries()) {
    if (index > 0) await pause(550); // Resend: a couple of requests per second
    if (await send(apiKey, from, row.email)) {
      await admin.from("krossi_waitlist").update({ welcome_status: "sent", welcome_sent_at: new Date().toISOString() }).eq("id", row.id);
      sent++;
    } else {
      const { data: current } = await admin.from("krossi_waitlist").select("welcome_attempts").eq("id", row.id).maybeSingle();
      const giveUp = (current?.welcome_attempts ?? MAX_TRIES) >= MAX_TRIES;
      await admin.from("krossi_waitlist").update({ welcome_status: giveUp ? "failed" : "pending" }).eq("id", row.id);
      if (giveUp) failed++; else retry++;
    }
  }
  return json({ sent, failed, retry });
});
