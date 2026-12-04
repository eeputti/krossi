// index.js — the backend registry. main.jsx installs the Supabase backend, demo.jsx the
// in-memory one; screens import `api` and never know which is behind it.

import { API_CONTRACT } from './contract.js';
import { BOOKING_ON } from '../lib/constants.js';

export const api = {};
export let isDemo = false;
// The launch demo (demo.krossi.app): the app as it opens to players — finding tennis company in
// Helsinki, no court booking anywhere. krossi.app/demo keeps the full demo with booking.
export let isLaunchDemo = false;

export function installBackend(impl, { demo = false, launch = false } = {}) {
  for (const domain of Object.keys(API_CONTRACT)) {
    if (!impl[domain]) throw new Error(`Backend is missing domain "${domain}"`);
    api[domain] = impl[domain];
  }
  isDemo = demo;
  isLaunchDemo = demo && launch;
}

/** Whether court booking shows at all: switched on, an admin, or the full demo (not the launch demo). */
export function bookingShown(isAdmin) {
  return BOOKING_ON || Boolean(isAdmin) || (isDemo && !isLaunchDemo);
}

export { ApiError, loginError } from './errors.js';
