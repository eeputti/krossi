// makeups.js — korvaustunnit and the AI helpers for the real backend. Korvaustunnit are in the demo
// only (app/preview.js): until the korvaustunnit migration exists (ARCHITECTURE.md, "Kevyt Koutsi") the snapshot
// says `makeups: { ready: false }` (api/supabase/load.js) and every write answers that it isn't on yet.
import { ApiError } from '../errors.js';
import { AiUnavailable, askAi } from '../ai.js';
import { requireSession } from './client.js';

const notYet = () => { throw new ApiError('Korvaustunnit eivät ole vielä käytössä.', { code: 'not_ready' }); };

export const makeups = {
  async saveSettings() { notYet(); },
  async setPlaces() { notYet(); },
  async grant() { notYet(); },
  async remove() { notYet(); },
  async book() { notYet(); },
  async cancel() { notYet(); },
};

// The AI answers only to a signed-in coach (the function checks the JWT and the coach row).
async function ask(task, input) {
  const session = await requireSession();
  try {
    return { ...(await askAi(task, input, { token: session.access_token })), example: false };
  } catch (err) {
    if (err instanceof AiUnavailable) throw new ApiError(err.message, { code: 'ai_unavailable' });
    throw err;
  }
}

export const ai = {
  async feedbackDrafts(input) { return ask('palaute', input); },
  async weekMirror(input) { return ask('peili', input); },
};
