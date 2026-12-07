// admin.js (demo) — Ylläpito is for admins only and the demo player is not one: every call
// fails the same way the admin RPCs / krossi-admin-delete-user do for a regular player.

import { run } from './runtime.js';
import { dbError } from './actions.js';

export async function stats() {
  return run(() => {
    throw dbError('not allowed', 'Tilastoja ei voitu ladata.');
  });
}

export async function users() {
  return run(() => {
    throw dbError('not allowed', 'Käyttäjiä ei voitu ladata.');
  });
}

export async function deleteUser() {
  return run(() => {
    throw dbError('not allowed', 'Tilin poisto epäonnistui.');
  });
}

export async function setCityAdmin() {
  return run(() => {
    throw dbError('not allowed', 'Oikeuksien tallennus epäonnistui.');
  });
}

export async function drawOverview() {
  return run(() => {
    throw dbError('not allowed', 'Arvonnan tietoja ei voitu ladata.');
  });
}

export async function drawRun() {
  return run(() => {
    throw dbError('not allowed', 'Arvonta epäonnistui.');
  });
}

export async function drawReplace() {
  return run(() => {
    throw dbError('not allowed', 'Uuden voittajan arvonta epäonnistui.');
  });
}

export async function weeklyReport() {
  return run(() => {
    throw dbError('not allowed', 'Viikkoraporttia ei voitu ladata.');
  });
}

export async function setAdSpend() {
  return run(() => {
    throw dbError('not allowed', 'Mainoskulujen tallennus epäonnistui.');
  });
}
