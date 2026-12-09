// krossi-resend-webhook: Resend tells us when a waitlist mail was opened, clicked, delivered, bounced
// or marked as spam; each one becomes a row in krossi_mail_events and krossi.app/hallinta shows it.
//
// The mails carry Resend tags (krossi-waitlist-welcome): waitlist_id + kind. Mails without them
// (weekly report, owner notice, test mails) are answered 200 and ignored.
//
// Resend signs webhooks with Svix. Signature verification is the auth: deploy with verify_jwt
// disabled (--no-verify-jwt). Secret: RESEND_WEBHOOK_SECRET (the "whsec_..." signing secret of the
// webhook in Resend), added to Supabase by the owner. Nothing here ever logs or returns it.
import { createClient } from "jsr:@supabase/supabase-js@2";

const EVENTS: Record<string, string> = {
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
};
const KINDS = new Set(["welcome", "reminder", "nudge", "xmas", "lastcall", "launch"]);
const TOLERANCE_SECONDS = 5 * 60;

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function bytesToBase64(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Svix: HMAC-SHA256 over "id.timestamp.body" with the base64 key after "whsec_"; header holds "v1,sig v1,sig". */
export async function verifySvix(secret: string, id: string, timestamp: string, signatures: string, body: string, now = Date.now()): Promise<boolean> {
  const ts = Number(timestamp);
  if (!id || !Number.isFinite(ts) || Math.abs(now / 1000 - ts) > TOLERANCE_SECONDS) return false;
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey("raw", base64ToBytes(secret.startsWith("whsec_") ? secret.slice(6) : secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  } catch {
    return false;
  }
  const expected = bytesToBase64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
  return signatures.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    return version === "v1" && !!sig && sameString(sig, expected);
  });
}

/** Resend sends tags as an object {name: value}; accept the [{name, value}] shape too. */
export function tagsOf(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(raw)) {
    for (const t of raw) if (t && typeof t.name === "string" && typeof t.value === "string") out[t.name] = t.value;
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) if (typeof v === "string") out[k] = v;
  }
  return out;
}

if (import.meta.main) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  const serviceKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) throw new Error("Supabase function environment variables are missing.");
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const reply = (status: number, text = "") => new Response(text, { status });

  Deno.serve(async (request) => {
    if (request.method !== "POST") return reply(405);
    const secret = Deno.env.get("RESEND_WEBHOOK_SECRET");
    if (!secret) {
      console.error("krossi-resend-webhook: RESEND_WEBHOOK_SECRET missing");
      return reply(500);
    }
    const body = await request.text();
    const id = request.headers.get("svix-id") ?? "";
    const valid = await verifySvix(secret, id, request.headers.get("svix-timestamp") ?? "", request.headers.get("svix-signature") ?? "", body);
    if (!valid) return reply(401);

    let payload: { type?: string; created_at?: string; data?: Record<string, unknown> };
    try {
      payload = JSON.parse(body);
    } catch {
      return reply(400);
    }
    const event = EVENTS[payload.type ?? ""];
    const data = payload.data ?? {};
    const tags = tagsOf(data.tags);
    const waitlistId = Number(tags.waitlist_id);
    if (!event || !Number.isInteger(waitlistId) || waitlistId <= 0 || !KINDS.has(tags.kind ?? "")) return reply(200, "ignored");

    // A click on the "unsubscribe" link is not interest in the mail.
    const link = (data.click as { link?: unknown } | undefined)?.link;
    if (event === "clicked" && typeof link === "string" && link.includes("pois=")) return reply(200, "ignored");

    const at = Date.parse(payload.created_at ?? "");
    const { error } = await admin.from("krossi_mail_events").upsert({
      svix_id: id,
      waitlist_id: waitlistId,
      kind: tags.kind,
      event,
      at: new Date(Number.isFinite(at) ? at : Date.now()).toISOString(),
      resend_email_id: typeof data.email_id === "string" ? data.email_id : null,
    }, { onConflict: "svix_id", ignoreDuplicates: true });
    if (error && error.code === "23503") return reply(200, "ignored"); // the waitlist row is gone
    if (error) {
      console.error("krossi-resend-webhook: write failed", error.message);
      return reply(500); // Resend retries
    }
    return reply(200, "ok");
  });
}
