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
