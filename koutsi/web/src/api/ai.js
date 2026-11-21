// ai.js — the one door to the AI helpers: POST {task, input} to the edge function koutsi-ai
// (supabase/functions/koutsi-ai, Claude). Both backends use it; the demo calls it without a user
// (`token` null) and falls back to domain/aiLocal.js when it isn't there yet (not deployed, no key).
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/constants.js';

export class AiUnavailable extends Error {
  constructor(code, message = 'Tekoäly ei ole juuri nyt käytettävissä.') {
    super(message);
    this.name = 'AiUnavailable';
    this.code = code; // 'no_key' | 'offline' | 'bad_answer' | 'too_long' | 'busy'
  }
}

// Off until koutsi-ai is deployed with its ANTHROPIC_API_KEY secret (the owner adds the key); until then
// nothing is sent anywhere and the demo shows the plain-rule example at once.
export const AI_LIVE = false;

/** task: 'palaute' | 'peili'. Resolves to the function's JSON answer; throws AiUnavailable. */
export async function askAi(task, input, { token = null, timeoutMs = 60_000 } = {}) {
  if (!AI_LIVE) throw new AiUnavailable('no_function');
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/koutsi-ai`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ task, input }),
      signal: ctrl?.signal,
    });
  } catch {
    throw new AiUnavailable('offline');
  } finally {
    if (timer) clearTimeout(timer);
  }
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload) throw new AiUnavailable(payload?.code || (res.status === 404 ? 'no_function' : 'offline'), payload?.error);
  return payload;
}
