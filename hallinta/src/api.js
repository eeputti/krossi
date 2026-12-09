// api.js — the hallinta page's only connection to Supabase.
//
// The page lives on krossi.app (/hallinta), the same origin as the Krossi app (/pelaa), and uses
// the same project and the same default storage key, so a session made in the Krossi app is
// already a session here. Who may see anything is decided in the database: every function the
// page calls checks krossi_is_admin() itself.

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.HALLINTA_SUPABASE_URL || 'https://hhybjpgrvlbazbqiaaao.supabase.co';
const SUPABASE_ANON_KEY = process.env.HALLINTA_SUPABASE_ANON_KEY || 'sb_publishable_IKLRGbstMLfxKeXwBTavSA_UVYyMgTL';

export const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

export async function currentSession() {
  const { data } = await db.auth.getSession();
  return data.session || null;
}

export async function signIn(email, password) {
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error('Kirjautuminen ei onnistunut. Tarkista sähköposti ja salasana.');
}

/** Signs out on this device only: the Krossi app in the same browser shares the session. */
export async function signOutHere() {
  await db.auth.signOut({ scope: 'local' });
}

export async function isAdmin() {
  const { data, error } = await db.rpc('krossi_is_admin');
  if (error) return false;
  return data === true;
}

export async function krossiData() {
  const { data, error } = await db.rpc('krossi_hallinta_data');
  if (error) throw new Error('Tietoja ei voitu ladata. Yritä hetken päästä uudelleen.');
  return data;
}

export async function koutsiData() {
  const { data, error } = await db.rpc('koutsi_hallinta_data');
  if (error) throw new Error('Koutsin tietoja ei voitu ladata. Yritä hetken päästä uudelleen.');
  return data;
}

// ── Työkalut: the actions that used to live inside the apps' own Ylläpito pages ─────────────────
// Every function behind these re-checks the admin role in the database.

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) {
    const known = DRAW_ERRORS[String(error.message || '').trim()];
    throw new Error(known || 'Toiminto ei onnistunut. Yritä hetken päästä uudelleen.');
  }
  return data;
}

const DRAW_ERRORS = {
  too_early: 'Arvonnan voi tallentaa vasta 7.1.2027. Kokeilla voi jo nyt.',
  already_drawn: 'Arvonta on jo tehty. Tulokset ovat alla.',
  already_replaced: 'Tälle voittajalle on jo arvottu uusi tilalle.',
  nobody_left: 'Arvonnassa ei ole enää ketään, joka ei olisi jo voittanut.',
  not_found: 'Voittajaa ei löytynyt. Päivitä sivu.',
};

async function callFn(name, body) {
  const session = await currentSession();
  if (!session) throw new Error('Kirjaudu uudelleen sisään.');
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload.error || 'Toiminto epäonnistui. Yritä hetken päästä uudelleen.');
  }
}

export const tools = {
  drawOverview: async () => (await rpc('krossi_draw_overview')) || {},
  drawRun: (save) => rpc('krossi_draw_run', { save_input: Boolean(save) }),
  drawReplace: async (id) => (await rpc('krossi_draw_replace', { result_id_input: id })) || [],
  krossiUsers: async () => (await rpc('krossi_admin_users')) || [],
  deleteKrossiUser: (id) => callFn('krossi-admin-delete-user', { user_id: id }),
  koutsiUsers: async () => (await rpc('koutsi_admin_users')) || [],
  deleteKoutsiUser: (id) => callFn('koutsi-admin-delete-user', { user_id: id }),
  feedback: async () => (await rpc('koutsi_admin_feedback')) || [],
  deleteFeedback: (id) => rpc('koutsi_admin_delete_feedback', { feedback_id_input: id }),
  keys: async () => (await rpc('koutsi_admin_trial_codes')) || [],
  createKey: ({ months, maxUses, expiresAt, note, code }) =>
    rpc('koutsi_admin_create_trial_code', { p_months: months, p_max_uses: maxUses, p_expires_at: expiresAt, p_note: note || null, p_code: code || null }),
  revokeKey: (code) => rpc('koutsi_admin_revoke_trial_code', { p_code: code }),
};
