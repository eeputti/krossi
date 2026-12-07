// admin.js — Ylläpito: stats, user list, deleting users, city admins.
// Visible to accounts in koutsi_admins (the admin role is shared with Krossi Koutsi);
// every RPC checks the role itself.

import { db, requireUid, rpc, SUPABASE_URL, SUPABASE_ANON_KEY } from './client.js';
import { ApiError, toApiError } from '../errors.js';

export async function stats() {
  await requireUid();
  return (await rpc('krossi_admin_stats', undefined, 'Tilastoja ei voitu ladata.')) || {};
}

/**
 * @typedef {Object} AdminUser
 * @property {string} id
 * @property {string|null} name
 * @property {string|null} email
 * @property {string|null} joinedAt
 * @property {string|null} lastSignInAt
 * @property {number} appOpenCount
 * @property {string|null} lastAppOpenAt
 * @property {boolean} isAdmin
 * @property {string|null} area
 * @property {boolean} hiddenFromFeed
 * @property {string|null} paidAt
 * @property {number} challengesCreated
 * @property {number} matchesRecorded
 * @property {string[]} adminCities
 */
export async function users() {
  await requireUid();
  const rows = (await rpc('krossi_admin_users', undefined, 'Käyttäjiä ei voitu ladata.')) || [];
  return rows.map((r) => ({
    id: r.user_id,
    name: r.display_name ?? null,
    email: r.email ?? null,
    joinedAt: r.joined_at ?? null,
    lastSignInAt: r.last_sign_in_at ?? null,
    appOpenCount: r.app_open_count || 0,
    lastAppOpenAt: r.last_app_open_at ?? null,
    isAdmin: Boolean(r.is_admin),
    area: r.area ?? null,
    hiddenFromFeed: Boolean(r.hidden_from_feed),
    paidAt: r.paid_at ?? null,
    challengesCreated: r.challenges_created || 0,
    matchesRecorded: r.matches_recorded || 0,
    adminCities: r.admin_cities || [],
  }));
}

// Called with fetch like the legacy app: the function's own Finnish error text is in the
// JSON body, which functions.invoke would hide behind a generic status error.
export async function deleteUser(userId) {
  await requireUid();
  const { data } = await db().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError('Kirjaudu uudelleen sisään.', { code: 'auth_required' });
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/krossi-admin-delete-user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY },
      body: JSON.stringify({ user_id: userId }),
    });
  } catch (err) {
    throw toApiError(err, 'Tilin poisto epäonnistui.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw toApiError(new Error(body.error || `HTTP ${res.status}`), 'Tilin poisto epäonnistui.');
}

export async function setCityAdmin(userId, cities) {
  await requireUid();
  await rpc('krossi_admin_set_city_admin', { target_user_id_input: userId, cities_input: cities || [] }, 'Oikeuksien tallennus epäonnistui.');
}

// ── Arvonta (krossi.app/arvonta, drawn 7.1.2027) ────────────────────────────────

/**
 * @typedef {Object} DrawWinner
 * @property {number} [id]           saved result id (missing in a dry run)
 * @property {'kymppikortti'|'pallotuubi'} prize
 * @property {number} place
 * @property {string|null} name
 * @property {string} email
 * @property {number} lots
 * @property {number} totalLots      all lots in the draw when this one was picked
 * @property {number} participants   people in the draw when this one was picked
 * @property {string} [drawnAt]
 * @property {number|null} [replaces]
 * @property {string|null} [replacedAt]
 *
 * @typedef {Object} DrawOverview
 * @property {string} cutoff         ISO time; lots and the Helsinki count are frozen here
 * @property {boolean} open          the real draw can be saved
 * @property {number} helsinki       the krossi.app meter as at the cutoff
 * @property {boolean} mainPrize     kymppikortti is drawn (helsinki >= 100)
 * @property {{ name: string|null, email: string, lots: number }[]} participants   most lots first
 * @property {DrawWinner[]} results  saved results, replaced ones included
 */
const DRAW_ERRORS = {
  too_early: 'Arvonnan voi tallentaa vasta 7.1.2027. Kokeilla voi jo nyt.',
  already_drawn: 'Arvonta on jo tehty. Tulokset ovat alla.',
  already_replaced: 'Tälle voittajalle on jo arvottu uusi tilalle.',
  nobody_left: 'Arvonnassa ei ole enää ketään, joka ei olisi jo voittanut.',
  not_found: 'Voittajaa ei löytynyt. Päivitä sivu.',
};

async function drawRpc(name, args, fallback) {
  await requireUid();
  const { data, error } = await db().rpc(name, args);
  if (error) {
    const known = DRAW_ERRORS[String(error.message || '').trim()];
    throw known ? new ApiError(known, { cause: error, code: 'invalid' }) : toApiError(error, fallback);
  }
  return data;
}

export async function drawOverview() {
  return (await drawRpc('krossi_draw_overview', undefined, 'Arvonnan tietoja ei voitu ladata.')) || {};
}

export async function drawRun(save) {
  return drawRpc('krossi_draw_run', { save_input: Boolean(save) }, 'Arvonta epäonnistui.');
}

export async function drawReplace(resultId) {
  return (await drawRpc('krossi_draw_replace', { result_id_input: resultId }, 'Uuden voittajan arvonta epäonnistui.')) || [];
}

// ── Viikkoraportti (Monday mail to the owner, migration krossi_weekly_report) ──────────

/**
 * @typedef {Object} WeeklyReport
 * @property {string} weekStart   Monday, yyyy-mm-dd (Helsinki)
 * @property {string} weekEnd     Sunday
 * @property {number} joined      new rows on the odotuslista that week (own test accounts and admins left out)
 * @property {number} profiles    of those, finished a profile
 * @property {number} adJoined    of those, came from a Meta ad (?ref=meta-…)
 * @property {number} spend       ad spend typed in for that week, €
 * @property {number} total
 * @property {number} helsinki    the krossi.app X/100 counter
 * @property {{ source: string, joined: number, profiles: number, eur: number|null }[]} sources
 */
export async function weeklyReport(weekStart) {
  await requireUid();
  return (await rpc('krossi_weekly_report', { week_start_input: weekStart || null }, 'Viikkoraporttia ei voitu ladata.')) || {};
}

export async function setAdSpend(weekStart, ad, eur) {
  await requireUid();
  await rpc('krossi_ad_spend_set', { week_start_input: weekStart, ad_input: ad, eur_input: eur ?? null }, 'Mainoskulujen tallennus epäonnistui.');
}
