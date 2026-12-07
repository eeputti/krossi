// invites.js — personal invite links (krossi.app/pelaa/kutsu/<code>).
//
// The RPCs come from a new migration. resolve and claim run on public / onboarding paths,
// so a not-yet-deployed RPC must never break them: they degrade to "no invite".

import { db, requireUid, isMissingFunction } from './client.js';
import { ApiError, toApiError } from '../errors.js';

export async function myCode() {
  await requireUid();
  const { data, error } = await db().rpc('krossi_my_invite_code');
  if (error && isMissingFunction(error)) {
    throw new ApiError('Kutsulinkit eivät ole vielä käytössä. Kokeile myöhemmin uudelleen.', { cause: error, code: 'unavailable' });
  }
  if (error) throw toApiError(error, 'Kutsulinkkiä ei voitu luoda.');
  return String(data);
}

/** Works without a session (the invite page is public). */
export async function resolve(code) {
  const trimmed = String(code || '').trim();
  if (!trimmed) return null;
  const { data, error } = await db().rpc('krossi_resolve_invite', { code_input: trimmed });
  if (error && isMissingFunction(error)) {
    console.warn('krossi_resolve_invite puuttuu vielä tietokannasta', error);
    return null;
  }
  if (error) throw toApiError(error, 'Kutsua ei voitu tarkistaa.');
  return data ? { inviterName: data.inviter_name || 'Pelaaja' } : null;
}

/** The RPC itself silently ignores invalid, own and already-claimed codes. */
export async function claim(code) {
  const trimmed = String(code || '').trim();
  if (!trimmed) return;
  await requireUid();
  const { error } = await db().rpc('krossi_claim_invite', { code_input: trimmed });
  if (error && isMissingFunction(error)) {
    console.warn('krossi_claim_invite puuttuu vielä tietokannasta', error);
    return;
  }
  if (error) throw toApiError(error, 'Kutsun kirjaus epäonnistui.');
}

/** The launch queue (WaitlistScreen): krossi_waitlist_status counts Krossi players, no names. */
export async function waitlist() {
  await requireUid();
  const { data, error } = await db().rpc('krossi_waitlist_status');
  if (error) throw toApiError(error, 'Jonon tilannetta ei saatu ladattua.');
  const row = Array.isArray(data) ? data[0] : data;
  return {
    total: Number(row?.total || 0),
    inCity: Number(row?.in_city || 0),
    city: row?.city || '',
    myNumber: row?.my_number == null ? null : Number(row.my_number),
  };
}

/**
 * krossi.app arvonta: my finished profile = my lot. Called after onboarding and on the queue screen.
 * ref = the ?ref the visitor came to krossi.app with; adult / face = the pallomeri ticks (null keeps).
 */
export async function claimWaitlist({ ref = null, adult = null, face = null } = {}) {
  await requireUid();
  const { data, error } = await db().rpc('krossi_waitlist_claim', { ref_input: ref || null, adult_input: adult, face_input: face });
  if (error) throw toApiError(error, 'Arvonnan tietoja ei saatu tallennettua.');
  return {
    code: data?.code || null,
    lots: Number(data?.lots || 0),
    adult: Boolean(data?.adult),
    face: Boolean(data?.face),
  };
}

/** My arvonta lots, read only (Koti card after the opening; claimWaitlist would create a row). Never throws. */
export async function myLots() {
  try {
    await requireUid();
    const { data, error } = await db().rpc('krossi_waitlist_my_lots');
    if (error || data == null) return null;
    const n = Number(Array.isArray(data) ? data[0] : data);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** The "Viimeistele profiilisi" mail link (/pelaa/liity?t=<token>) → the address it was sent to. */
export async function emailForToken(token) {
  const t = String(token || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(t)) return null;
  const { data, error } = await db().rpc('krossi_waitlist_email_for_token', { token_input: t });
  if (error) return null;
  return typeof data === 'string' && data ? data : null;
}
